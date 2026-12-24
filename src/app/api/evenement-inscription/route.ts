import { guardForm, jsonHoneypot, tooLong, MAX_LEN, FORM_LIMITS } from "@/lib/antispam";
import { sendNotificationEmail, escapeHtml } from "@/lib/mailer";
import { isNonEmptyString, isValidEmail } from "@/lib/validators";
import { getEvenementBySlug } from "@/lib/api/actualites";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "Corps de requête invalide." }, { status: 400 });
  }

  const blocked = guardForm(request, jsonHoneypot(body), FORM_LIMITS.evenement);
  if (blocked) return blocked;

  const { nom, email, slug } = (body ?? {}) as Record<string, unknown>;

  if (tooLong(nom, MAX_LEN.name) || tooLong(email, MAX_LEN.email) || tooLong(slug, MAX_LEN.short)) {
    return Response.json({ ok: false, error: "Un des champs est trop long." }, { status: 400 });
  }

  if (!isNonEmptyString(nom) || !isValidEmail(email) || !isNonEmptyString(slug)) {
    return Response.json({ ok: false, error: "Champs manquants ou invalides." }, { status: 400 });
  }

  // Le titre vient de nos données, jamais du navigateur : sinon n'importe
  // quel texte pouvait finir dans l'objet des emails envoyés à la direction.
  const evenement = await getEvenementBySlug(slug);
  if (!evenement) {
    return Response.json({ ok: false, error: "Événement introuvable." }, { status: 400 });
  }
  if (!evenement.inscriptionOuverte) {
    return Response.json({ ok: false, error: "Les inscriptions à cet événement sont closes." }, { status: 400 });
  }

  const result = await sendNotificationEmail({
    subject: `Inscription événement — ${evenement.titre}`,
    replyTo: email,
    html: `
      <p><strong>Événement :</strong> ${escapeHtml(evenement.titre)}</p>
      <p><strong>Nom :</strong> ${escapeHtml(nom)}</p>
      <p><strong>Email :</strong> ${escapeHtml(email)}</p>
    `,
  });

  if (!result.ok) {
    return Response.json({ ok: false, error: "Échec de l'envoi. Réessayez plus tard." }, { status: 502 });
  }

  return Response.json({ ok: true });
}
