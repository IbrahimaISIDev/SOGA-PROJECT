// Formes des réponses de l'API backend (modèles Prisma sérialisés en JSON : dates en chaînes ISO).
import type { Formation } from "@/data/formations";
import type { InstitutionDoc } from "@/data/institution";

export interface ApiFormation {
  id: string;
  titre: string;
  slug: string;
  codeFiliere: string;
  pole: string;
  niveau: string;
  rythme: string;
  duree: string;
  description: string | null;
  image: string | null;
  rentree: string | null;
  placesLimitees: boolean;
  capacite: number | null;
  brochureUrl: string | null;
  objectifs: string | null;
  conditionsAdmission: string | null;
  publicConcerne: string | null;
  debouches: string[];
  semestres: Formation["semestres"] | null;
}

export interface ApiArticle {
  id: string;
  titre: string;
  slug: string;
  resume: string | null;
  contenu: string;
  categorie: string | null;
  image: string | null;
  date: string;
}

export interface ApiEvenement {
  id: string;
  titre: string;
  slug: string;
  description: string | null;
  date: string;
  heure: string | null;
  lieu: string | null;
  type: string | null;
  inscriptionOuverte: boolean;
  placesLimitees: boolean;
  image: string | null;
}

export interface ApiPartenaire {
  id: string;
  nom: string;
  categorie: string | null;
  logo: string | null;
  description: string | null;
}

export interface ApiTemoignage {
  id: string;
  nom: string;
  role: string | null;
  promotion: string | null;
  contenu: string;
  image: string | null;
}

export interface ApiEquipe {
  id: string;
  nom: string;
  prenom: string;
  slug: string | null;
  role: string | null;
  direction: string | null;
  specialite: string | null;
  bio: string | null;
  filieres: string[];
  image: string | null;
}

export interface ApiExpert {
  id: string;
  nom: string;
  prenom: string;
  titre: string | null;
  institution: string | null;
  specialite: string | null;
  image: string | null;
}

export interface ApiPublication {
  id: string;
  titre: string;
  slug: string;
  type: string | null;
  auteurs: string[];
  thematique: string | null;
  description: string | null;
  image: string | null;
  telechargeable: boolean;
  date: string;
}

export interface ApiThematique {
  id: string;
  nom: string;
  description: string | null;
}

export interface ApiInstitution {
  nom: string;
  sigle: string | null;
  tagline: string | null;
  presentation: string | null;
  historique: string | null;
  adresse: string | null;
  email: string | null;
  telephone: string | null;
  horaires: string | null;
  facebook: string | null;
  linkedin: string | null;
  instagram: string | null;
  youtube: string | null;
  twitter: string | null;
  campuses: InstitutionDoc["campuses"] | null;
  mission: string | null;
  vision: string | null;
  valeurs: InstitutionDoc["valeurs"] | null;
  chiffres: InstitutionDoc["chiffres"] | null;
  fondatrice: InstitutionDoc["fondatrice"] | null;
  organigramme: InstitutionDoc["organigramme"] | null;
  campusInfo: InstitutionDoc["campus"] | null;
}
