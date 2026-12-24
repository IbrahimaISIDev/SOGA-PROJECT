import { guardForm, FORM_LIMITS } from "@/lib/antispam";
import { HONEYPOT_FIELD } from "@/lib/forms";
import { sendNotificationEmail, escapeHtml, type MailAttachment } from "@/lib/mailer";
import { isNonEmptyString, isValidEmail } from "@/lib/validators";
import { getFormations } from "@/lib/api/formations";
import {
  DIPLOMES,
  DOCUMENTS,
  RYTHMES,
  MAX_TOTAL_FILES_BYTES,
  fileExtension,
  isAcceptedFileName,
  labelOf,
  pieceField,
} from "@/lib/candidature";

const MAX_FIELD_LENGTH = 200;

const CONTENT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
};

/** Vérifie la signature binaire : l'extension seule se falsifie trivialement. */
function hasExpectedSignature(ext: string, bytes: Buffer): boolean {
  if (ext === "pdf") return bytes.subarray(0, 4).toString("latin1") === "%PDF";
  if (ext === "png") return bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (ext === "jpg" || ext === "jpeg") return bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  return false;
}

function text(form: FormData, key: string): string {
  const v = form.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function slugifyName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);
}

function bad(error: string, status = 400) {
  return Response.json({ ok: false, error }, { status });
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad("Requête invalide. Le total des pièces jointes dépasse peut-être 4 Mo.");
  }

  const blocked = guardForm(request, text(form, HONEYPOT_FIELD), FORM_LIMITS.candidature);
  if (blocked) return blocked;

  const f = {
    prenom: text(form, "prenom"),
    nom: text(form, "nom"),
    naissance: text(form, "naissance"),
    nationalite: text(form, "nationalite"),
    email: text(form, "email"),
    tel: text(form, "tel"),
    diplome: text(form, "diplome"),
    annee: text(form, "annee"),
    etablissement: text(form, "etablissement"),
    mention: text(form, "mention"),
    formation: text(form, "formation"),
    rythme: text(form, "rythme"),
    voeu2: text(form, "voeu2"),
    attestation: text(form, "attestation"),
  };

  const currentYear = new Date().getFullYear();
  const annee = Number(f.annee);
  const naissance = new Date(f.naissance);

  if (
    !isNonEmptyString(f.prenom) ||
    !isNonEmptyString(f.nom) ||
    !isNonEmptyString(f.nationalite) ||
    !isValidEmail(f.email) ||
    !/^[+\d][\d\s().-]{5,24}$/.test(f.tel) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(f.naissance) ||
    Number.isNaN(naissance.getTime()) ||
    naissance.getTime() > Date.now() ||
    !DIPLOMES.some((d) => d.value === f.diplome) ||
    !Number.isInteger(annee) ||
    annee < 1950 ||
    annee > currentYear + 1 ||
    !RYTHMES.some((r) => r.value === f.rythme) ||
    f.attestation !== "on" ||
    Object.values(f).some((v) => v.length > MAX_FIELD_LENGTH)
  ) {
    return bad("Champs manquants ou invalides.");
  }

  const formations = await getFormations();
  const formation = formations.find((x) => x.slug === f.formation);
  const voeu2 = f.voeu2 ? formations.find((x) => x.slug === f.voeu2) : null;
  if (!formation || (f.voeu2 && !voeu2)) {
    return bad("Filière inconnue.");
  }

  const attachments: MailAttachment[] = [];
  const baseName = slugifyName(`${f.nom}-${f.prenom}`) || "candidat";
  let total = 0;

  for (const doc of DOCUMENTS) {
    const file = form.get(pieceField(doc.key));
    const present = file instanceof File && file.size > 0;
    if (!present) {
      if (doc.required) return bad(`Pièce manquante : ${doc.label}.`);
      continue;
    }
    if (!isAcceptedFileName(file.name)) {
      return bad(`Format non accepté pour « ${doc.label} » (PDF, JPG ou PNG).`);
    }
    total += file.size;
    if (total > MAX_TOTAL_FILES_BYTES) {
      return bad("Le total des pièces jointes dépasse 4 Mo.", 413);
    }
    const ext = fileExtension(file.name);
    const content = Buffer.from(await file.arrayBuffer());
    if (!hasExpectedSignature(ext, content)) {
      return bad(`Le fichier « ${doc.label} » est illisible ou ne correspond pas à son extension.`);
    }
    attachments.push({
      filename: `${doc.key}-${baseName}.${ext === "jpeg" ? "jpg" : ext}`,
      content,
      contentType: CONTENT_TYPES[ext],
    });
  }

  const row = (label: string, value: string) =>
    `<tr><td style="padding:4px 12px 4px 0;color:#666;vertical-align:top">${label}</td><td style="padding:4px 0"><strong>${escapeHtml(value || "—")}</strong></td></tr>`;

  const fullName = `${f.prenom} ${f.nom}`;
  const subjectName = fullName.replace(/[\r\n]+/g, " ");

  const result = await sendNotificationEmail({
    subject: `Candidature — ${formation.titre} — ${subjectName}`,
    replyTo: f.email,
    attachments,
    html: `
      <h2 style="margin:0 0 12px">Nouvelle candidature en ligne</h2>
      <table style="border-collapse:collapse;font-size:14px">
        ${row("Prénom", f.prenom)}
        ${row("Nom", f.nom)}
        ${row("Date de naissance", naissance.toLocaleDateString("fr-FR", { timeZone: "UTC" }))}
        ${row("Nationalité", f.nationalite)}
        ${row("Email", f.email)}
        ${row("Téléphone", f.tel)}
        ${row("Dernier diplôme", labelOf(DIPLOMES, f.diplome))}
        ${row("Année d'obtention", f.annee)}
        ${row("Établissement", f.etablissement)}
        ${row("Mention / moyenne", f.mention)}
        ${row("Filière souhaitée", `${formation.titre} (${formation.niveau})`)}
        ${row("Rythme", labelOf(RYTHMES, f.rythme))}
        ${row("Vœu secondaire", voeu2 ? voeu2.titre : "")}
      </table>
      <p style="font-size:13px;color:#666">Pièces jointes : ${attachments.length} fichier(s). Répondre à cet email écrit directement au candidat.</p>
    `,
  });

  if (!result.ok) {
    return bad("Échec de l'envoi de votre dossier. Réessayez plus tard.", 502);
  }

  // Accusé de réception au candidat : utile mais non bloquant (il peut échouer,
  // par exemple tant que le domaine d'envoi n'est pas vérifié dans Resend).
  const ack = await sendNotificationEmail({
    to: f.email,
    subject: "SOGA — Nous avons bien reçu votre candidature",
    html: `
      <p>Bonjour ${escapeHtml(f.prenom)},</p>
      <p>Nous avons bien reçu votre candidature pour la formation
      <strong>${escapeHtml(formation.titre)}</strong> à la Senegal Oil and Gas Academy.</p>
      <p>Notre comité d'admission étudie votre dossier et vous répondra sous 10 jours ouvrés.</p>
      <p>Cordialement,<br />Le service des admissions — SOGA</p>
    `,
  }).catch((err) => {
    console.error("[candidature] Accusé de réception non envoyé :", err);
    return { ok: false as const, simulated: false as const };
  });

  return Response.json({ ok: true, confirmationSent: ack.ok && !ack.simulated });
}
