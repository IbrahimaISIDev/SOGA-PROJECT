/**
 * Règles du formulaire de candidature, partagées entre le wizard (client)
 * et la route /api/candidature (serveur) pour qu'ils valident la même chose.
 */

export const DIPLOMES = [
  { value: "bac", label: "Baccalauréat" },
  { value: "bts", label: "BTS / DTS" },
  { value: "licence", label: "Licence" },
  { value: "master", label: "Master" },
  { value: "autre", label: "Autre" },
];

export const RYTHMES = [
  { value: "temps-plein", label: "Temps plein" },
  { value: "alternance", label: "Alternance" },
];

export const DOCUMENTS = [
  { key: "releve", label: "Relevé de notes du dernier diplôme", required: true },
  { key: "diplome", label: "Diplôme ou attestation de réussite", required: true },
  { key: "identite", label: "Pièce d'identité (CNI ou passeport)", required: true },
  { key: "cv", label: "CV (si applicable)", required: false },
] as const;

export type DocumentKey = (typeof DOCUMENTS)[number]["key"];

/** Nom du champ multipart d'une pièce : préfixé pour ne pas entrer en
 *  collision avec les champs texte (ex. « diplome » existe dans les deux). */
export function pieceField(key: DocumentKey): string {
  return `piece_${key}`;
}

export const ACCEPTED_EXTENSIONS = ["pdf", "jpg", "jpeg", "png"] as const;

/**
 * Vercel refuse les corps de requête de plus de 4,5 Mo sur les fonctions
 * serverless : on plafonne le total des pièces à 4 Mo pour garder de la
 * marge pour les champs texte et l'encodage multipart.
 */
export const MAX_TOTAL_FILES_BYTES = 4 * 1024 * 1024;

export function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

export function isAcceptedFileName(name: string): boolean {
  return (ACCEPTED_EXTENSIONS as readonly string[]).includes(fileExtension(name));
}

export function formatSize(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`;
}

export function labelOf(list: { value: string; label: string }[], value: string): string {
  return list.find((o) => o.value === value)?.label ?? value;
}
