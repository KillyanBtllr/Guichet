"use client";

import { AnimatePresence, motion, useTransform, type MotionValue } from "motion/react";
import Link from "next/link";
import { useState } from "react";
import { dateEnParts, prix, villesEnTexte } from "@/lib/format";
import { alea, GELATINES, lettrage } from "@/lib/gelatines";
import { useInclinaison } from "@/lib/inclinaison";
import type { EvenementResume } from "@/lib/types";
import s from "./Scene.module.css";

const PROJECTEURS = [180, 620, 1010, 1430];

/** La scène : quatre projecteurs croisent leurs faisceaux derrière un grand billet de verre. */
export function Scene({ evenements }: { evenements: EvenementResume[] }) {
  const [choix, setChoix] = useState(0);
  const { x, rotateX, rotateY, gestes } = useInclinaison(4);
  const e = evenements[choix];

  return (
    <section className={s.scene} aria-label="À l'affiche" {...gestes}>
      <Faisceaux evenement={e} x={x} />

      <div className={s.plateau}>
        <motion.div style={{ rotateX, rotateY }}>
          <AnimatePresence mode="wait" initial={false}>
            {/* Pas de fondu : une opacité sur ce parent couperait le flou du verre. */}
            <motion.div
              key={e.id}
              initial={{ rotateX: -90 }}
              animate={{ rotateX: 0, transition: { type: "spring", stiffness: 120, damping: 15 } }}
              exit={{ rotateX: 90, transition: { duration: 0.18, ease: "easeIn" } }}
            >
              <Billet evenement={e} />
            </motion.div>
          </AnimatePresence>
        </motion.div>
      </div>

      {evenements.length > 1 && (
        <div className={s.choix}>
          {evenements.map((autre, i) => (
            <button key={autre.id} type="button" aria-pressed={i === choix} onClick={() => setChoix(i)}>
              {i === choix && <motion.span layoutId="choix" className={s.actif} />}
              <span className={s.pastille} style={{ background: GELATINES[autre.genre].couleurs[0] }} />
              <span className={s.nom}>{autre.titre}</span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}

function Billet({ evenement: e }: { evenement: EvenementResume }) {
  const date = dateEnParts(e.prochaineSeance);
  return (
    <article className={s.billet}>
      <div className={s.corps}>
        <p className={s.genre}>{GELATINES[e.genre].nom}</p>
        <div className={s.cadreTitre}>
          <h2 className={s.titre} style={lettrage(e.titre)}>{e.titre}</h2>
        </div>
        <p className={s.artiste}>{e.artiste}</p>
        <p className={s.accroche}>{e.accroche}</p>
      </div>
      <div className={s.talon}>
        <time dateTime={e.prochaineSeance} className={s.date}>
          <span>{date.jour}</span>
          <strong>{date.numero}</strong>
          <span>{date.mois}, {date.heure}</span>
        </time>
        <p>{villesEnTexte(e.villes)}</p>
        {e.prixMinCentimes !== null && <p>À partir de {prix(e.prixMinCentimes)}</p>}
        <Link href={`/evenements/${e.slug}`} className={s.action}>Voir les dates</Link>
      </div>
    </article>
  );
}

function Faisceaux({ evenement, x }: { evenement: EvenementResume; x: MotionValue<number> }) {
  const a = alea(evenement.slug);
  const { couleurs } = GELATINES[evenement.genre];
  return (
    // Étiré sans garder les proportions : sur téléphone, les quatre faisceaux restent visibles.
    <svg className={s.faisceaux} viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
      {PROJECTEURS.map((px, i) => {
        // Chaque projecteur vise le centre, avec un écart propre à l'événement.
        const angle = (px - 800) / 22 + a(-9, 9);
        return (
          <Faisceau key={px} px={px} angle={angle} couleur={couleurs[i % 3]} sens={i % 2 ? -1 : 1} x={x} />
        );
      })}
    </svg>
  );
}

function Faisceau({ px, angle, couleur, sens, x }: {
  px: number; angle: number; couleur: string; sens: number; x: MotionValue<number>;
}) {
  const suivi = useTransform(x, (v) => v * 14 * sens);
  return (
    <g transform={`translate(${px} -30)`} style={{ mixBlendMode: "multiply" }}>
      <motion.g
        style={{ originX: 0.5, originY: 0 }}
        initial={{ rotate: angle * 2.6 }}
        animate={{ rotate: angle }}
        transition={{ type: "spring", stiffness: 38, damping: 11 }}
      >
        <motion.path
          style={{ rotate: suivi, originX: 0.5, originY: 0 }}
          d="M-26 0L26 0L250 1250L-250 1250Z"
          animate={{ fill: couleur }}
          initial={false}
          transition={{ duration: 0.5 }}
        />
      </motion.g>
    </g>
  );
}
