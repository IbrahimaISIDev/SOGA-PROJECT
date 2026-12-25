// Listes fermées des formations, partagées par le site public et l'admin.
// À garder alignées sur la validation de l'API (backend/src/routes/formations.ts).

export const POLES = ["technique", "managerial", "courte"] as const;
export type Pole = (typeof POLES)[number];

export const POLE_LABELS: Record<Pole, string> = {
  technique: "Pôle Technique",
  managerial: "Pôle Managérial",
  courte: "Formations courtes",
};

// Le niveau et le rythme sont stockés sous leur libellé, affiché tel quel par le site.
export const NIVEAUX = ["Technicien Spécialisé", "BTS", "Licence", "Master"] as const;
export type Niveau = (typeof NIVEAUX)[number];

export const RYTHMES = ["Temps plein", "Alternance"] as const;
export type Mode = (typeof RYTHMES)[number];

export function isOneOf<T extends string>(list: readonly T[], value: string): value is T {
  return (list as readonly string[]).includes(value);
}

export function isPole(value: string): value is Pole {
  return isOneOf(POLES, value);
}
