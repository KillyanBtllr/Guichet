import type { Genre } from "./types";

export const NOIR = "#000000";
export const BLANC = "#ffffff";
export const ROUGE = "#e0101b";

export const NOMS: Record<Genre, string> = {
  CONCERT: "Concert",
  THEATRE: "Théâtre",
  DANSE: "Danse",
  HUMOUR: "Humour",
  OPERA: "Opéra",
  JEUNE_PUBLIC: "Jeune public",
};

/**
 * Règle la largeur de la lettre sur la longueur du titre, comme sur une affiche composée au plomb :
 * « Gravité » s'étale, « Le Banquet des menteurs » se serre. Renvoie des variables CSS.
 */
export function lettrage(titre: string) {
  const chasse = titre.length <= 8 ? 140 : titre.length <= 13 ? 118 : titre.length <= 19 ? 98 : 82;
  const motLePlusLong = Math.max(...titre.split(/\s+/).map((m) => m.length), 4);
  const largeurLettre = 0.0073 * chasse;
  return {
    "--chasse": `${chasse}%`,
    "--corps": `${(98 / (motLePlusLong * largeurLettre)).toFixed(1)}cqi`,
  } as React.CSSProperties;
}
