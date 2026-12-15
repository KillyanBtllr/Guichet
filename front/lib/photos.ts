import type { Genre } from "./types";

/**
 * Les photos du catalogue de démonstration, une par spectacle : `public/photos/<slug>.webp`.
 * Elles viennent d'Unsplash, recadrées en 4:5 et passées en noir et blanc. Origine : unsplash.com/photos/<identifiant>.
 */
const ORIGINES: Record<string, string> = {
  "maree-haute": "0vOoWtDiKXY",
  "les-heures-pales": "tqNSTfo8Z04",
  "gravite": "aj_0AGzw6Qo",
  "la-dame-de-sel": "29TzUQFI39o",
  "je-vous-rappelle": "zBF7qkuexmg",
  "loup-y-es-tu": "8YLfK3cs0UQ",
  "minuit-periph": "dPgPoiUIiXk",
  "le-banquet-des-menteurs": "Xee4i8HJxgI",
  "quatuor-borealis": "cJQgdUiRcJw",
  "corps-a-cordes": "-lNdKu2OeP4",
  "tout-va-tres-bien": "kxQbFw5DNd4",
  "la-baleine-au-grenier": "jgCHHFQx39U",
  "orfeo-souterrain": "UmBsls0gkoI",
};

/** Pour un spectacle sans photo à lui. */
const PAR_GENRE: Record<Genre, string> = {
  CONCERT: "quatuor-borealis",
  THEATRE: "les-heures-pales",
  DANSE: "gravite",
  HUMOUR: "tout-va-tres-bien",
  OPERA: "orfeo-souterrain",
  JEUNE_PUBLIC: "loup-y-es-tu",
};

export function photo(slug: string, genre: Genre) {
  return `/photos/${Object.hasOwn(ORIGINES, slug) ? slug : PAR_GENRE[genre]}.webp`;
}
