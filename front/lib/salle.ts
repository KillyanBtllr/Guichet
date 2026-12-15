import type { SeanceComplete, Tarif } from "./types";

/** Le rang 1 est le plus près de la scène. Il s'affiche « A ». */
export type Position = { rang: number; numero: number };

export const PLACES_MAX = 6;

export const cle = ({ rang, numero }: Position) => `${rang}-${numero}`;
export const lettre = (rang: number) => String.fromCharCode(64 + rang);
export const nomPlace = ({ rang, numero }: Position) => `${lettre(rang)}${numero}`;

export function tarifsDuRang(tarifs: Tarif[], rang: number) {
  return tarifs.filter((t) => (t.rangDebut ?? 1) <= rang && rang <= (t.rangFin ?? Infinity));
}

export type Zone = { debut: number; fin: number; tarifs: Tarif[] };

/** Regroupe les rangs voisins qui ont les mêmes tarifs. */
export function zones({ lieu, tarifs }: Pick<SeanceComplete, "lieu" | "tarifs">): Zone[] {
  const resultat: Zone[] = [];
  for (let rang = 1; rang <= lieu.rangs; rang++) {
    const duRang = tarifsDuRang(tarifs, rang);
    const derniere = resultat.at(-1);
    if (derniere && derniere.tarifs.length === duRang.length && derniere.tarifs.every((t, i) => t === duRang[i])) {
      derniere.fin = rang;
    } else {
      resultat.push({ debut: rang, fin: rang, tarifs: duRang });
    }
  }
  return resultat;
}
