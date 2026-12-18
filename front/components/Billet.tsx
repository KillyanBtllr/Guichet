"use client";

import { motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { lettrage } from "@/lib/affiche";
import { dateEnParts, prix } from "@/lib/format";
import { useInclinaison } from "@/lib/inclinaison";
import { nomPlace } from "@/lib/salle";
import type { Billet as TBillet } from "@/lib/types";
import s from "./Billet.module.css";

/** Les navigateurs réservent le presse-papiers aux sites en HTTPS : sans lui, on passe par une sélection. */
async function copierTexte(texte: string) {
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(texte).then(() => true, () => false);
  }
  const champ = document.createElement("textarea");
  champ.value = texte;
  champ.style.position = "fixed";
  champ.style.opacity = "0";
  const bouton = document.activeElement as HTMLElement | null;
  document.body.append(champ);
  champ.select();
  const copie = document.execCommand("copy");
  champ.remove();
  bouton?.focus();
  return copie;
}

/** Le billet sort de la fente du guichet, puis s'incline sous la souris. */
export function Billet({ billet: b }: { billet: TBillet }) {
  const annulee = b.statut === "ANNULEE";
  const reglement = annulee
    ? b.payee ? "remboursés par carte" : "non débités"
    : b.payee ? "payés par carte" : b.statut === "EN_ATTENTE" ? "à payer par carte" : "à régler sur place";
  const { rotateX, rotateY, gestes } = useInclinaison(7);
  const [copie, setCopie] = useState(false);
  const date = dateEnParts(b.debut);
  const code = `${b.code.slice(0, 5)} ${b.code.slice(5)}`;

  async function copier() {
    if (!(await copierTexte(b.code))) return;
    setCopie(true);
    setTimeout(() => setCopie(false), 2000);
  }

  return (
    <div className={s.guichet} {...gestes}>
      <div className={s.fente} />
      <div className={s.sortie}>
        <motion.div
          initial={{ y: "-103%" }}
          animate={{ y: 0 }}
          transition={{ type: "spring", stiffness: 46, damping: 13, delay: 0.25 }}
        >
          <motion.article className={s.billet} style={{ rotateX, rotateY }} data-annulee={annulee}>
            <div className={s.corps}>
              <h2 className={s.titre} style={lettrage(b.titre)}>{b.titre}</h2>
              <p className={s.artiste}>{b.artiste}</p>
              <dl className={s.infos}>
                <div>
                  <dt>{date.jour} {date.numero} {date.mois}</dt>
                  <dd>{date.heure}</dd>
                </div>
                <div>
                  <dt>{b.lieu}</dt>
                  <dd>{b.adresse}</dd>
                </div>
              </dl>
              <ul className={s.places}>
                {b.places.map((p) => (
                  <li key={nomPlace(p)}>
                    <strong>{nomPlace(p)}</strong>
                    {p.tarif}, {prix(p.prixCentimes)}
                  </li>
                ))}
              </ul>
            </div>
            <div className={s.talon}>
              <p className={s.code}>
                <span>Code de réservation</span>
                <strong>{code}</strong>
              </p>
              <button type="button" onClick={copier}>{copie ? "Code copié" : "Copier le code"}</button>
              {b.statut === "CONFIRMEE" && (
                <QRCodeSVG className={s.qr} value={b.code} level="M" marginSize={4} title={`QR code du billet ${code}`} />
              )}
              <p className={s.nom}>
                {b.nom}
                <strong>{prix(b.totalCentimes)}</strong>
                {b.totalCentimes > 0 && reglement}
              </p>
            </div>
            {annulee && (
              <motion.p
                className={s.tampon}
                initial={{ scale: 2.4, opacity: 0, rotate: -12 }}
                animate={{ scale: 1, opacity: 1, rotate: -12 }}
                transition={{ type: "spring", stiffness: 320, damping: 20 }}
              >
                Annulé
              </motion.p>
            )}
          </motion.article>
        </motion.div>
      </div>
    </div>
  );
}
