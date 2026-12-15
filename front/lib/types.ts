export const GENRES = ["CONCERT", "THEATRE", "DANSE", "HUMOUR", "OPERA", "JEUNE_PUBLIC"] as const;
export type Genre = (typeof GENRES)[number];

export type EvenementResume = {
  id: string;
  slug: string;
  titre: string;
  artiste: string;
  accroche: string;
  genre: Genre;
  prochaineSeance: string;
  nombreSeances: number;
  villes: string[];
  prixMinCentimes: number | null;
};

export type Tarif = { id: string; libelle: string; prixCentimes: number };

export type Seance = {
  id: string;
  debut: string;
  lieu: { id: string; nom: string; adresse: string; codePostal: string; ville: string; capacite: number };
  tarifs: Tarif[];
};

export type EvenementDetail = {
  id: string;
  slug: string;
  titre: string;
  artiste: string;
  accroche: string;
  description: string;
  genre: Genre;
  statut: "PUBLIE" | "ANNULE";
  dureeMinutes: number;
  seances: Seance[];
};

export type Page<T> = { contenu: T[]; page: number; taille: number; total: number; pages: number };
