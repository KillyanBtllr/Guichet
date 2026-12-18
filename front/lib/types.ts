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

/** Sans borne de rang, le tarif vaut pour toute la salle. */
export type Tarif = {
  id: string;
  libelle: string;
  prixCentimes: number;
  rangDebut: number | null;
  rangFin: number | null;
};

export type Lieu = {
  id: string;
  nom: string;
  adresse: string;
  codePostal: string;
  ville: string;
  rangs: number;
  placesParRang: number;
};

export type Seance = { id: string; debut: string; lieu: Lieu; tarifs: Tarif[] };

export type SeanceComplete = Seance & {
  evenement: { slug: string; titre: string; artiste: string; genre: Genre; statut: "PUBLIE" | "ANNULE" };
};

export type Billet = {
  code: string;
  statut: "EN_ATTENTE" | "CONFIRMEE" | "ANNULEE";
  payee: boolean;
  /** Faux si la réservation se règle sur place. */
  paiementEnLigne: boolean;
  /** Tant que le paiement est attendu : de quoi ouvrir le formulaire intégré, ou la page de Stripe, et l'heure limite. */
  paiementSecret: string | null;
  clePublique: string | null;
  paiementUrl: string | null;
  expireLe: string | null;
  seanceId: string;
  nom: string;
  titre: string;
  artiste: string;
  lieu: string;
  adresse: string;
  debut: string;
  totalCentimes: number;
  places: { rang: number; numero: number; tarif: string; prixCentimes: number }[];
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
