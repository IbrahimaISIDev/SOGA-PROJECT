"use client";

import { useState, useRef } from "react";
import Link from "next/link";
import type { Formation } from "@/data/formations";
import { Input, Select } from "@/components/ui/Input";
import { isValidEmail } from "@/lib/validators";
import { HONEYPOT_FIELD } from "@/lib/forms";
import {
  DIPLOMES,
  DOCUMENTS,
  RYTHMES,
  MAX_TOTAL_FILES_BYTES,
  formatSize,
  isAcceptedFileName,
  labelOf,
  pieceField,
  type DocumentKey,
} from "@/lib/candidature";

const ETAPES = [
  { num: 1, titre: "Identité" },
  { num: 2, titre: "Parcours scolaire" },
  { num: 3, titre: "Choix de formation" },
  { num: 4, titre: "Documents" },
  { num: 5, titre: "Récapitulatif" },
];

type Fields = {
  prenom: string;
  nom: string;
  naissance: string;
  nationalite: string;
  email: string;
  tel: string;
  diplome: string;
  annee: string;
  etablissement: string;
  mention: string;
  rythme: string;
  voeu2: string;
};

const INITIAL_FIELDS: Fields = {
  prenom: "",
  nom: "",
  naissance: "",
  nationalite: "",
  email: "",
  tel: "",
  diplome: "",
  annee: "",
  etablissement: "",
  mention: "",
  rythme: RYTHMES[0].value,
  voeu2: "",
};

export default function CandidatureWizard({ formations }: { formations: Formation[] }) {
  const [etape, setEtape] = useState(1);
  const [formationChoisie, setFormationChoisie] = useState<string | null>(null);
  // Les étapes démontent leurs champs : l'état doit vivre ici pour survivre
  // à la navigation et être envoyé à la fin.
  const [fields, setFields] = useState<Fields>(INITIAL_FIELDS);
  const [files, setFiles] = useState<Partial<Record<DocumentKey, File>>>({});
  const [attestation, setAttestation] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [stepError, setStepError] = useState<string | null>(null);
  const stepRef = useRef<HTMLDivElement>(null);

  const bind = (key: keyof Fields) => ({
    value: fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setFields((prev) => ({ ...prev, [key]: e.target.value })),
  });

  const totalFilesSize = Object.values(files).reduce((sum, file) => sum + (file?.size ?? 0), 0);

  const fail = (message: string, focusId?: string) => {
    setStepError(message);
    if (focusId) document.getElementById(focusId)?.focus();
    return false;
  };

  const validateStep = (now: Date): boolean => {
    const inputs = stepRef.current?.querySelectorAll<HTMLInputElement | HTMLSelectElement>("[required]") ?? [];
    const empty = Array.from(inputs).find((el) => {
      if (el instanceof HTMLInputElement && el.type === "checkbox") return !el.checked;
      return !el.value.trim();
    });
    if (empty) {
      setStepError("Veuillez remplir tous les champs obligatoires avant de continuer.");
      (empty as HTMLElement).focus();
      return false;
    }
    if (etape === 1) {
      if (!isValidEmail(fields.email.trim())) return fail("L'adresse e-mail n'est pas valide.", "email");
      if (!/^[+\d][\d\s().-]{5,24}$/.test(fields.tel.trim())) {
        return fail("Le numéro de téléphone n'est pas valide.", "tel");
      }
      if (new Date(fields.naissance).getTime() > now.getTime()) {
        return fail("La date de naissance n'est pas valide.", "naissance");
      }
    }
    if (etape === 2) {
      const annee = Number(fields.annee);
      if (!Number.isInteger(annee) || annee < 1950 || annee > now.getFullYear() + 1) {
        return fail("L'année d'obtention n'est pas valide.", "annee");
      }
    }
    if (etape === 3 && !formationChoisie) {
      return fail("Veuillez sélectionner une filière avant de continuer.");
    }
    if (etape === 4 && totalFilesSize > MAX_TOTAL_FILES_BYTES) {
      return fail(
        `Vos pièces font ${formatSize(totalFilesSize)} au total : la limite est de 4 Mo. ` +
          "Compressez ou scannez-les en plus basse résolution.",
      );
    }
    return true;
  };

  const handleFile = (key: DocumentKey) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setStepError(null);
    if (!file) return;
    if (!isAcceptedFileName(file.name)) {
      e.target.value = "";
      setStepError("Format non accepté : PDF, JPG ou PNG uniquement.");
      return;
    }
    setFiles((prev) => ({ ...prev, [key]: file }));
  };

  const handleNext = () => {
    setStepError(null);
    if (!validateStep(new Date())) return;
    setEtape((e) => Math.min(ETAPES.length, e + 1));
  };

  const handleSubmitFinal = async () => {
    setStepError(null);
    if (!validateStep(new Date()) || submitting || !formationChoisie) return;

    const body = new FormData();
    for (const [key, value] of Object.entries(fields)) body.append(key, value.trim());
    body.append("formation", formationChoisie);
    body.append("attestation", attestation ? "on" : "");
    body.append(HONEYPOT_FIELD, honeypot);
    for (const doc of DOCUMENTS) {
      const file = files[doc.key];
      if (file) body.append(pieceField(doc.key), file, file.name);
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/candidature", { method: "POST", body });
      const json = (await res.json().catch(() => null)) as
        | { ok: boolean; error?: string; confirmationSent?: boolean }
        | null;
      if (!res.ok || !json?.ok) {
        setStepError(
          json?.error ??
            (res.status === 413
              ? "Vos pièces jointes sont trop volumineuses (4 Mo maximum au total)."
              : "Une erreur est survenue lors de l'envoi. Veuillez réessayer dans quelques instants."),
        );
        return;
      }
      setConfirmationSent(Boolean(json.confirmationSent));
      setSubmitted(true);
    } catch {
      setStepError("Impossible de joindre le serveur. Vérifiez votre connexion et réessayez.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePrev = () => {
    setStepError(null);
    setEtape((e) => Math.max(1, e - 1));
  };

  if (submitted) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center bg-soga-sand px-6"
        style={{ fontFamily: "var(--font-inter)" }}
      >
        <div className="max-w-md text-center">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6"
            style={{ backgroundColor: "rgba(201,150,44,0.12)" }}
            aria-hidden="true"
          >
            <span className="text-soga-gold text-2xl">✓</span>
          </div>
          <h1 className="font-display font-semibold text-[28px] text-soga-ink mb-3">
            Candidature soumise !
          </h1>
          <p className="text-body text-soga-muted mb-8">
            Votre dossier a bien été transmis à notre service des admissions.
            {confirmationSent && ` Un e-mail de confirmation vous a été envoyé à ${fields.email.trim()}.`}{" "}
            Notre comité vous répondra sous 10 jours ouvrés.
          </p>
          <Link
            href="/admissions"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-[15px] font-semibold text-soga-ink hover:opacity-80 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2 min-h-[44px]"
            style={{ backgroundColor: "#C9962C" }}
          >
            Retour aux admissions
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col bg-soga-sand"
      style={{ fontFamily: "var(--font-inter)" }}
    >
      {/* Minimal header */}
      <header
        className="sticky top-0 z-40 flex items-center justify-between px-6 md:px-16 h-14 bg-soga-black"
        style={{ borderBottom: "1px solid rgba(255,255,255,0.08)" }}
      >
        <Link
          href="/"
          className="text-white font-bold tracking-wide text-[15px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2"
        >
          SOGA
        </Link>
        <span className="text-eyebrow text-white/50 text-[11px] hidden sm:block">
          CANDIDATURE EN COURS
        </span>
        <Link
          href="/admissions"
          className="text-[14px] text-white/60 hover:text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2"
        >
          Quitter
        </Link>
      </header>

      <main id="main-content" className="flex-1 max-w-3xl w-full mx-auto px-5 md:px-8 py-10">
        {/* Progress bars */}
        <div
          className="flex gap-1.5 mb-8"
          role="progressbar"
          aria-valuenow={etape}
          aria-valuemin={1}
          aria-valuemax={ETAPES.length}
          aria-label={`Étape ${etape} sur ${ETAPES.length}`}
        >
          {ETAPES.map((e) => (
            <div
              key={e.num}
              className="flex-1 rounded-sm transition-colors duration-300"
              style={{
                height: "6px",
                backgroundColor: e.num <= etape ? "#C9962C" : "var(--soga-line)",
              }}
              aria-hidden="true"
            />
          ))}
        </div>

        {/* Step label */}
        <p className="text-eyebrow text-soga-gold-deep mb-2">
          ÉTAPE {etape} / {ETAPES.length}
        </p>
        <h1 className="font-display font-semibold text-[clamp(24px,4vw,34px)] text-soga-ink mb-10">
          {ETAPES[etape - 1].titre}
        </h1>

        {/* ── Step panels ─────────────────────────────────── */}
        <div ref={stepRef}>

        {etape === 1 && (
          <fieldset className="border-0 p-0 m-0">
            <legend className="sr-only">Identité</legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-5">
              <Input label="Prénom" id="prenom" {...bind("prenom")} required autoComplete="given-name" placeholder="Ex : Aminata" />
              <Input label="Nom" id="nom" {...bind("nom")} required autoComplete="family-name" placeholder="Ex : Diallo" />
              <Input label="Date de naissance" id="naissance" {...bind("naissance")} type="date" required />
              <Input
                label="Nationalité"
                id="nationalite" {...bind("nationalite")}
                required
                placeholder="Ex : Sénégalaise"
              />
              <div className="sm:col-span-2">
                <Input
                  label="Adresse e-mail"
                  id="email" {...bind("email")}
                  type="email"
                  required
                  placeholder="vous@exemple.com"
                />
              </div>
              <div className="sm:col-span-2">
                <Input
                  label="Téléphone"
                  id="tel" {...bind("tel")}
                  type="tel"
                  required
                  placeholder="+221 7X XXX XX XX"
                />
              </div>
            </div>
          </fieldset>
        )}

        {etape === 2 && (
          <fieldset className="border-0 p-0 m-0">
            <legend className="sr-only">Parcours scolaire</legend>
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <Select
                  label="Dernier diplôme obtenu"
                  id="diplome" {...bind("diplome")}
                  required
                  placeholder="Sélectionnez"
                  options={DIPLOMES}
                />
                <Input
                  label="Année d'obtention"
                  id="annee" {...bind("annee")}
                  type="number"
                  required
                  placeholder="2024"
                />
              </div>
              <Input
                label="Établissement"
                id="etablissement" {...bind("etablissement")}
                placeholder="Nom de l'établissement"
              />
              <Input
                label="Mention / moyenne"
                id="mention" {...bind("mention")}
                placeholder="Ex. Assez bien — 13,5/20"
                hint="Optionnel — renforce votre dossier"
              />
            </div>
          </fieldset>
        )}

        {etape === 3 && (
          <fieldset className="border-0 p-0 m-0">
            <legend className="sr-only">Choix de formation</legend>
            <div className="space-y-8">
              {/* Visual card grid */}
              <div>
                <p className="text-small font-medium text-soga-ink mb-3">
                  Filière souhaitée <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {formations.map((f) => (
                    <button
                      key={f.slug}
                      type="button"
                      onClick={() => {
                        setFormationChoisie(f.slug);
                        if (fields.voeu2 === f.slug) setFields((prev) => ({ ...prev, voeu2: "" }));
                      }}
                      aria-pressed={formationChoisie === f.slug}
                      className="text-left rounded-md p-4 border-2 transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2"
                      style={{
                        borderColor:
                          formationChoisie === f.slug ? "#C9962C" : "var(--soga-line)",
                        backgroundColor:
                          formationChoisie === f.slug
                            ? "rgba(201,150,44,0.06)"
                            : "#fff",
                      }}
                    >
                      <span
                        className="text-eyebrow text-[10px] px-1.5 py-0.5 font-semibold mb-2 inline-block"
                        style={{ backgroundColor: "#0D2B3E", color: "#fff" }}
                      >
                        {f.niveau}
                      </span>
                      <p className="font-display font-semibold text-[14px] text-soga-ink leading-snug mt-2">
                        {f.titre}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Rythme */}
              <div className="max-w-xs">
                <Select label="Rythme souhaité" id="rythme" {...bind("rythme")} options={RYTHMES} />
              </div>

              {/* Vœu secondaire */}
              <div className="max-w-xs">
                <Select
                  label="Vœu secondaire (optionnel)"
                  id="voeu2" {...bind("voeu2")}
                  options={[
                    { value: "", label: "— Aucun —" },
                    ...formations
                      .filter((f) => f.slug !== formationChoisie)
                      .map((f) => ({ value: f.slug, label: f.titre })),
                  ]}
                />
              </div>
            </div>
          </fieldset>
        )}

        {etape === 4 && (
          <fieldset className="border-0 p-0 m-0">
            <legend className="sr-only">Pièces justificatives</legend>
            <div className="space-y-5">
              {DOCUMENTS.map((doc) => {
                const selected = files[doc.key];
                return (
                  <div key={doc.key}>
                    <label
                      htmlFor={`doc-${doc.key}`}
                      className="text-small font-medium text-soga-ink block mb-1.5"
                    >
                      {doc.label}
                      {doc.required && (
                        <span className="text-red-500 ml-0.5">*</span>
                      )}
                    </label>
                    <input
                      id={`doc-${doc.key}`}
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      // Un champ fichier se vide quand l'étape est démontée :
                      // on ne l'exige plus si le fichier est déjà en mémoire.
                      required={doc.required && !selected}
                      onChange={handleFile(doc.key)}
                      className="block w-full text-small text-soga-muted file:mr-4 file:py-2.5 file:px-4 file:border file:border-soga-line file:text-soga-ink file:bg-soga-sand file:text-[13px] file:cursor-pointer hover:file:border-soga-gold transition-colors"
                    />
                    {selected ? (
                      <p className="text-[12px] text-soga-ink mt-1.5 flex items-center gap-2">
                        <span className="text-soga-gold" aria-hidden="true">✓</span>
                        <span className="truncate">{selected.name}</span>
                        <span className="text-soga-muted shrink-0">({formatSize(selected.size)})</span>
                        <button
                          type="button"
                          onClick={() =>
                            setFiles((prev) => {
                              const next = { ...prev };
                              delete next[doc.key];
                              return next;
                            })
                          }
                          className="ml-auto shrink-0 underline text-soga-muted hover:text-soga-ink"
                        >
                          Retirer
                        </button>
                      </p>
                    ) : (
                      <p className="text-eyebrow text-soga-muted mt-1 text-[10px]">
                        PDF, JPG ou PNG
                      </p>
                    )}
                  </div>
                );
              })}
              <p
                className={`text-small ${
                  totalFilesSize > MAX_TOTAL_FILES_BYTES ? "text-red-600" : "text-soga-muted"
                }`}
                aria-live="polite"
              >
                Total : {formatSize(totalFilesSize)} sur 4 Mo maximum pour l&apos;ensemble des pièces.
              </p>
            </div>
          </fieldset>
        )}

        {etape === 5 && (
          <div>
            <div
              className="rounded-md border border-soga-line p-5 mb-8"
              style={{ backgroundColor: "rgba(201,150,44,0.04)" }}
            >
              <p className="text-eyebrow text-soga-muted mb-3">RÉCAPITULATIF</p>
              <p className="text-small text-soga-muted">
                Vérifiez vos informations avant de soumettre votre candidature.
                Revenez aux étapes précédentes pour les corriger.
              </p>
              <dl className="grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-6 gap-y-2 mt-4 text-small">
                {[
                  ["Candidat", `${fields.prenom} ${fields.nom}`],
                  ["Contact", `${fields.email} · ${fields.tel}`],
                  ["Dernier diplôme", `${labelOf(DIPLOMES, fields.diplome)} (${fields.annee})`],
                  ["Formation", formations.find((f) => f.slug === formationChoisie)?.titre ?? "—"],
                  ["Rythme", labelOf(RYTHMES, fields.rythme)],
                  ...(fields.voeu2
                    ? [["Vœu secondaire", formations.find((f) => f.slug === fields.voeu2)?.titre ?? "—"]]
                    : []),
                  [
                    "Pièces jointes",
                    `${Object.keys(files).length} fichier(s) · ${formatSize(totalFilesSize)}`,
                  ],
                ].map(([label, value]) => (
                  <div key={label} className="contents">
                    <dt className="text-soga-muted">{label}</dt>
                    <dd className="text-soga-ink font-medium m-0">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
            {/* Honeypot anti-spam : invisible et ignoré par les humains. */}
            <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
              <label>
                Ne pas remplir ce champ
                <input
                  name={HONEYPOT_FIELD}
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </label>
            </div>
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                required
                checked={attestation}
                onChange={(e) => setAttestation(e.target.checked)}
                className="mt-1 w-4 h-4"
              />
              <span className="text-small text-soga-ink leading-relaxed">
                J&apos;atteste que les informations fournies sont exactes et
                j&apos;accepte les conditions d&apos;utilisation de SOGA.
              </span>
            </label>
          </div>
        )}

        </div>{/* end stepRef */}

        {/* Step error */}
        {stepError && (
          <div
            role="alert"
            className="flex items-start gap-3 px-4 py-3 mt-6 border border-red-200 bg-red-50 text-[13px] text-red-700"
          >
            <span aria-hidden="true" className="shrink-0 mt-0.5">⚠</span>
            {stepError}
          </div>
        )}

        {/* Navigation */}
        <div className="flex justify-between items-center pt-10 mt-10 border-t border-soga-line">
          <button
            type="button"
            onClick={handlePrev}
            disabled={etape === 1 || submitting}
            className="px-6 py-3 text-[14px] font-semibold border border-soga-ink text-soga-ink disabled:opacity-30 disabled:cursor-not-allowed hover:bg-soga-ink/5 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2 min-h-[44px]"
          >
            ← Précédent
          </button>

          {etape < ETAPES.length ? (
            <button
              type="button"
              onClick={handleNext}
              className="px-6 py-3 text-[14px] font-semibold text-soga-ink transition-opacity hover:opacity-80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2 min-h-[44px]"
              style={{ backgroundColor: "#C9962C" }}
            >
              Continuer →
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmitFinal}
              disabled={submitting}
              aria-busy={submitting}
              className="px-6 py-3 text-[14px] font-semibold text-soga-ink transition-opacity hover:opacity-80 disabled:opacity-60 disabled:cursor-wait focus-visible:outline focus-visible:outline-2 focus-visible:outline-soga-gold focus-visible:outline-offset-2 min-h-[44px]"
              style={{ backgroundColor: "#C9962C" }}
            >
              {submitting ? "Envoi en cours…" : "Soumettre ma candidature"}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
