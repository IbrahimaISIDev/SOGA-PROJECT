import { readCollection } from "@/lib/content";

export type Niveau = "Technicien Spécialisé" | "BTS" | "Licence" | "Master";
export type Mode = "Temps plein" | "Alternance";
import type { Pole } from "@/lib/poles";

export type { Pole };

export interface Formation {
  id: string;
  slug: string;
  code: string;
  titre: string;
  pole: Pole;
  niveau: Niveau;
  mode: Mode;
  duree: string;
  rentree: string;
  placesLimitees: boolean;
  capacite?: number;
  /** Chemin public vers la brochure PDF (ex. "/brochures/genie-petrolier.pdf"), ou null si aucune n'est disponible. */
  brochureUrl: string | null;
  /** Chemin public vers une photo illustrant la formation, ou null si aucune n'est disponible. */
  image: string | null;
  description: string;
  objectifs: string;
  conditionsAdmission: string;
  publicConcerne: string;
  debouches: string[];
  semestres: {
    numero: number;
    titre: string;
    ues: string[];
  }[];
}

export const formations: Formation[] = readCollection<Formation>("formations");

export interface FormationCourte {
  id: string;
  titre: string;
  duree: string;
  domaine: string;
  description: string;
}

export const formationsCourtes: FormationCourte[] = readCollection<FormationCourte>("formations-courtes");
