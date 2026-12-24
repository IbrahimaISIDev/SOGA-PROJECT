// Liste fermée des pôles de formation, partagée par le site public et l'admin.
// Doit rester alignée sur la validation de l'API (backend/src/routes/formations.ts).
export const POLES = ["technique", "managerial", "courte"] as const;

export type Pole = (typeof POLES)[number];

export const POLE_LABELS: Record<Pole, string> = {
  technique: "Pôle Technique",
  managerial: "Pôle Managérial",
  courte: "Formations courtes",
};

export function isPole(value: string): value is Pole {
  return (POLES as readonly string[]).includes(value);
}
