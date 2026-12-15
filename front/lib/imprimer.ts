import { BLANC, NOIR, ROUGE } from "./affiche";
import { photo } from "./photos";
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

/** Sans photo, le cadre reste noir : le billet s'imprime quand même. */
async function charger(adresse: string) {
  const image = new Image();
  image.src = adresse;
  return image.decode().then(() => image, () => null);
}

export async function imprimer(b: Imprime, format: Format) {
  const [image] = await Promise.all([
    charger(photo(b.slug, b.genre)),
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

  // La photo du spectacle, dans une marge blanche
  const bord = 30;
  const [imageL, imageH] = portrait ? [largeur - 2 * bord, 520] : [570, hauteur - 2 * bord];
  ctx.fillStyle = NOIR;
  ctx.fillRect(bord, bord, imageL, imageH);
  if (image) {
    const echelle = Math.max(imageL / image.width, imageH / image.height);
    const [l, h] = [imageL / echelle, imageH / echelle];
    ctx.drawImage(image, (image.width - l) / 2, (image.height - h) / 2, l, h, bord, bord, imageL, imageH);
  }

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
