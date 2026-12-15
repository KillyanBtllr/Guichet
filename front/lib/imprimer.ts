import { BLANC, composition, NOIR, PALETTES, ROUGE } from "./affiche";
import type { Genre } from "./types";

/** Ce qui est imprimé sur le billet géant posé sur la scène. */
export type Imprime = {
  slug: string;
  genre: Genre;
  titre: string;
  artiste: string;
  jour: string;
  numero: string;
  mois: string;
  heure: string;
  lieu: string;
  prix: string | null;
};

export type Format = {
  largeur: number;
  hauteur: number;
  /** Où commence le talon, en pixels depuis la gauche (paysage) ou le haut (portrait). */
  pliure: number;
  portrait: boolean;
};

export const PAYSAGE: Format = { largeur: 2048, hauteur: 800, pliure: 1620, portrait: false };
export const PORTRAIT: Format = { largeur: 1080, hauteur: 1500, pliure: 1150, portrait: true };

const AFFICHE = "'Anybody Variable'";
const TEXTE = "'Schibsted Grotesk Variable'";
const CHASSES = ["condensed", "normal", "expanded", "extra-expanded"];
const INTERLIGNE = 0.9;

/** Remplit le cadre au mieux, en jouant sur la coupe des lignes et la largeur des lettres. */
function composer(ctx: CanvasRenderingContext2D, titre: string, largeur: number, hauteur: number) {
  const mots = titre.replace(/ ([?!:;])/g, " $1").split(" ");
  let mieux = { surface: 0, lignes: [titre], taille: 10, chasse: "normal" };
  for (let limite = Math.max(...mots.map((m) => m.length)); limite <= titre.length; limite++) {
    const lignes: string[] = [];
    for (const mot of mots) {
      const suite = lignes.length > 0 ? `${lignes.at(-1)} ${mot}` : "";
      if (suite && suite.length <= limite) lignes[lignes.length - 1] = suite;
      else lignes.push(mot);
    }
    for (const chasse of CHASSES) {
      ctx.font = `900 ${chasse} 100px ${AFFICHE}`;
      const large = Math.max(...lignes.map((l) => ctx.measureText(l).width)) / 100;
      const haut = lignes.length * INTERLIGNE + 0.1;
      const taille = Math.min(largeur / large, hauteur / haut);
      const surface = large * haut * taille * taille;
      if (surface > mieux.surface) mieux = { surface, lignes, taille, chasse };
    }
  }
  return mieux;
}

export async function imprimer(b: Imprime, format: Format) {
  await Promise.all([
    document.fonts.load(`900 100px ${AFFICHE}`, b.titre),
    document.fonts.load(`700 40px ${TEXTE}`, b.artiste),
  ]);
  const { largeur, hauteur, pliure, portrait } = format;
  const toile = document.createElement("canvas");
  toile.width = largeur;
  toile.height = hauteur;
  const ctx = toile.getContext("2d")!;
  const marge = 64;

  ctx.fillStyle = BLANC;
  ctx.fillRect(0, 0, largeur, hauteur);

  // L'affiche du spectacle, dans une marge blanche
  const { fond, formes } = PALETTES[b.genre];
  const bord = 30;
  const [imageL, imageH] = portrait ? [largeur - 2 * bord, 520] : [570, hauteur - 2 * bord];
  ctx.save();
  ctx.translate(bord, bord);
  ctx.beginPath();
  ctx.rect(0, 0, imageL, imageH);
  ctx.clip();
  ctx.fillStyle = fond;
  ctx.fillRect(0, 0, imageL, imageH);
  const echelle = Math.max(imageL / 300, imageH / 400);
  ctx.translate((imageL - 300 * echelle) / 2, (imageH - 400 * echelle) / 2);
  ctx.scale(echelle, echelle);
  composition(b.genre, b.slug).forEach(({ d, rotation }, i) => {
    ctx.save();
    ctx.translate(150, 200);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.translate(-150, -200);
    ctx.fillStyle = formes[i];
    ctx.fill(new Path2D(d), "evenodd");
    ctx.restore();
  });
  ctx.restore();

  // Le titre, aussi grand que possible
  ctx.fillStyle = NOIR;
  const x = portrait ? marge : bord + imageL + marge;
  const y = portrait ? bord + imageH + 40 : marge;
  const l = (portrait ? largeur : pliure) - x - marge;
  const basTexte = (portrait ? pliure : hauteur) - marge + 16;
  const titre = composer(ctx, b.titre, l, basTexte - y - 190);
  ctx.font = `900 ${titre.chasse} ${titre.taille}px ${AFFICHE}`;
  titre.lignes.forEach((ligne, i) => ctx.fillText(ligne, x, y + titre.taille * (0.82 + i * INTERLIGNE)));
  ctx.font = `700 46px ${TEXTE}`;
  ctx.fillText(b.artiste, x, basTexte - 68, l);
  ctx.font = `400 46px ${TEXTE}`;
  ctx.fillText(b.lieu, x, basTexte - 8, l);

  // Le talon
  ctx.fillStyle = ROUGE;
  if (portrait) ctx.fillRect(0, pliure, largeur, hauteur - pliure);
  else ctx.fillRect(pliure, 0, largeur - pliure, hauteur);
  ctx.strokeStyle = BLANC;
  ctx.lineWidth = 6;
  ctx.setLineDash([18, 16]);
  ctx.beginPath();
  ctx.moveTo(portrait ? 40 : pliure, portrait ? pliure : 40);
  ctx.lineTo(portrait ? largeur - 40 : pliure, portrait ? pliure : hauteur - 40);
  ctx.stroke();

  ctx.fillStyle = BLANC;
  const tx = portrait ? marge : pliure + 56;
  const ty = portrait ? pliure + 10 : 20;
  ctx.font = `900 normal 250px ${AFFICHE}`;
  ctx.fillText(b.numero, tx - 10, ty + 226);
  ctx.font = `700 46px ${TEXTE}`;
  // En portrait, le mois et l'heure passent à droite du grand chiffre.
  const [dx, dy] = portrait ? [tx + 360, ty + 98] : [tx, ty + 304];
  ctx.fillText(`${b.jour.charAt(0).toUpperCase()}${b.jour.slice(1)}`, dx, dy);
  ctx.fillText(b.mois, dx, dy + 58);
  ctx.fillText(b.heure, dx, dy + 116);
  if (b.prix) {
    ctx.font = `900 expanded 92px ${AFFICHE}`;
    if (portrait) ctx.textAlign = "right";
    ctx.fillText(b.prix, portrait ? largeur - marge : tx, hauteur - 64, 330);
    ctx.textAlign = "left";
    ctx.font = `400 40px ${TEXTE}`;
    ctx.fillText("À partir de", portrait ? tx + 360 : tx, hauteur - (portrait ? 64 : 160));
  }
  return toile;
}
