import type { Genre } from "./types";

export const NOIR = "#000000";
export const BLANC = "#ffffff";
export const ROUGE = "#e0101b";
const ROUGE_OMBRE = "#8a060d";

export const NOMS: Record<Genre, string> = {
  CONCERT: "Concert",
  THEATRE: "Théâtre",
  DANSE: "Danse",
  HUMOUR: "Humour",
  OPERA: "Opéra",
  JEUNE_PUBLIC: "Jeune public",
};

type Palette = { fond: string; texte: string; formes: [string, string, string] };
const surNoir: Palette = { fond: NOIR, texte: BLANC, formes: [ROUGE, BLANC, ROUGE_OMBRE] };
const surRouge: Palette = { fond: ROUGE, texte: BLANC, formes: [NOIR, BLANC, ROUGE_OMBRE] };
const surBlanc: Palette = { fond: BLANC, texte: NOIR, formes: [ROUGE, NOIR, "#d4d4d4"] };

/** Trois couleurs pour six genres : le fond et les formes suffisent à les distinguer. */
export const PALETTES: Record<Genre, Palette> = {
  CONCERT: surNoir,
  THEATRE: surRouge,
  DANSE: surBlanc,
  HUMOUR: surRouge,
  OPERA: surNoir,
  JEUNE_PUBLIC: surBlanc,
};

/** Générateur pseudo-aléatoire : le même slug donne toujours la même composition. */
function alea(graine: string) {
  let h = 1779033703;
  for (const c of graine) h = Math.imul(h ^ c.charCodeAt(0), 3432918353);
  return (min: number, max: number) => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}

export type Forme = { d: string; rotation: number };

const cercle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/**
 * Trois formes dans un cadre de 300 × 400, pour les affiches et les billets.
 * La forme dépend du genre, les positions du slug.
 */
export function composition(genre: Genre, slug: string): Forme[] {
  const a = alea(slug);
  const formes: Record<Genre, () => { d: string; rotation?: number }[]> = {
    // Membranes de haut-parleurs
    CONCERT: () => {
      const rotation = a(0, 360);
      const x = a(90, 210);
      const y = a(120, 190);
      return [
        { d: cercle(x, y, 150) + cercle(x, y, a(40, 90)), rotation },
        { d: cercle(x + a(50, 100), y + a(30, 90), a(90, 125)), rotation },
        { d: cercle(x - a(50, 110), y + a(50, 130), 100) + cercle(x - 60, y + 80, a(20, 50)), rotation },
      ];
    },
    // Pans de rideau
    THEATRE: () => {
      const pan = (x: number, l: number, v: number) =>
        `M${x} -40C${x + v} 110 ${x - v} 250 ${x + v / 2} 440L${x + l} 440C${x + l - v} 260 ${x + l + v} 120 ${x + l} -40Z`;
      return [
        { d: pan(a(-50, -10), a(150, 190), a(30, 60)) },
        { d: pan(a(150, 190), a(150, 190), a(-60, -30)) },
        { d: pan(a(80, 110), a(90, 130), a(25, 50)) },
      ];
    },
    // Un même mouvement, pris à trois instants
    DANSE: () => {
      const depart = a(-80, 80);
      const d = `M150 -30C${a(230, 270)} 90 ${a(230, 260)} 300 150 430C${a(60, 100)} 300 ${a(70, 110)} 110 150 -30Z`;
      return [
        { d, rotation: depart },
        { d, rotation: depart + a(34, 48) },
        { d, rotation: depart + a(72, 100) },
      ];
    },
    // Éclats de rire
    HUMOUR: () => {
      const rire = (x: number, y: number, r: number) => `M${x - r} ${y}A${r} ${r} 0 0 0 ${x + r} ${y}Z`;
      return [
        { d: rire(150, a(70, 110), 165), rotation: a(-14, 14) },
        { d: rire(a(80, 130), a(40, 80), 105), rotation: a(-40, -10) },
        { d: rire(a(190, 230), a(150, 200), 95), rotation: a(10, 50) },
      ];
    },
    // Cadres de scène
    OPERA: () => {
      const arche = (x: number, y: number, l: number) =>
        `M${x - l} 440L${x - l} ${y}A${l} ${l} 0 0 1 ${x + l} ${y}L${x + l} 440Z`;
      const x = a(70, 230);
      const cote = x > 150 ? -1 : 1;
      return [
        { d: arche(x, a(130, 190), a(115, 160)) },
        { d: arche(x + cote * a(60, 130), a(90, 230), a(60, 115)) },
        { d: arche(x + cote * a(10, 60), a(200, 260), a(45, 85)) },
      ];
    },
    // Jeu de cubes
    JEUNE_PUBLIC: () => {
      const x = a(60, 90);
      const y = a(50, 80);
      return [
        { d: `M${x} ${y}h170a24 24 0 0 1 24 24v170a24 24 0 0 1 -24 24h-170a24 24 0 0 1 -24 -24v-170a24 24 0 0 1 24 -24Z`, rotation: a(-16, 16) },
        { d: cercle(a(190, 230), a(90, 130), 88) },
        { d: `M${a(60, 90)} 60L230 290L10 300Z`, rotation: a(-12, 12) },
      ];
    },
  };
  return formes[genre]().map((f) => ({ d: f.d, rotation: f.rotation ?? 0 }));
}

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
