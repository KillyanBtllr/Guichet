"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { lettrage } from "@/lib/affiche";
import { dateEnParts, dateLongue, prix, villesEnTexte } from "@/lib/format";
import type { EvenementResume } from "@/lib/types";
import { SansWebGL } from "./theatre/SansWebGL";
import s from "./Scene.module.css";

const SceneRideau = dynamic(() => import("./theatre/SceneRideau"), { ssr: false });

/** Le rideau se ferme, le billet change derrière, le rideau se rouvre sur l'autre spectacle. */
export function Scene({ evenements }: { evenements: EvenementResume[] }) {
  const router = useRouter();
  const fixe = useReducedMotion() ?? false;
  const [choix, setChoix] = useState(0);
  const [enScene, setEnScene] = useState(0);
  const [prete, setPrete] = useState(false);
  const e = evenements[enScene];
  const billet = useMemo(
    () => ({
      ...dateEnParts(e.prochaineSeance),
      slug: e.slug,
      genre: e.genre,
      titre: e.titre,
      artiste: e.artiste,
      lieu: villesEnTexte(e.villes),
      prix: e.prixMinCentimes === null ? null : prix(e.prixMinCentimes),
    }),
    [e],
  );

  function choisir(i: number) {
    setChoix(i);
    // Sans 3D, aucun rideau à attendre.
    if (!prete) setEnScene(i);
  }

  return (
    <section className={s.scene} aria-label="À l'affiche">
      <div className={s.cadre}>
        <div className={s.rideau} aria-hidden="true" />
        <SansWebGL>
          <SceneRideau
            billet={billet}
            ouvert={prete && choix === enScene}
            fixe={fixe}
            pret={() => setPrete(true)}
            ferme={() => setEnScene(choix)}
            ouvrir={() => router.push(`/evenements/${e.slug}`)}
          />
        </SansWebGL>
      </div>

      <div className={s.texte}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={e.id}
            className={s.spectacle}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.15 } }}
          >
            {/* Le billet géant porte déjà le titre : celui-ci s'efface dès que la 3D est là. */}
            <h2 className={s.titre} style={lettrage(e.titre)} data-efface={prete}>{e.titre}</h2>
            <div className={s.infos}>
              <p className={s.accroche}><strong>{e.artiste}</strong> {e.accroche}</p>
              <p>
                <time dateTime={e.prochaineSeance} className={s.date}>{dateLongue(e.prochaineSeance)}</time>
                {villesEnTexte(e.villes)}
                {e.prixMinCentimes !== null && <>, à partir de {prix(e.prixMinCentimes)}</>}
              </p>
              <Link href={`/evenements/${e.slug}`} className="bouton">Choisir une date</Link>
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {evenements.length > 1 && (
        <div className={s.choix}>
          {evenements.map((autre, i) => {
            const date = dateEnParts(autre.prochaineSeance);
            return (
              <button key={autre.id} type="button" aria-pressed={i === choix} onClick={() => choisir(i)}>
                {i === choix && <motion.span layoutId="choix" className={s.actif} />}
                <span className={s.nom}>{autre.titre}</span>
                <span className={s.jour}>{date.numero} {date.mois}</span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
