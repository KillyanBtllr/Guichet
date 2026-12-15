"use client";

import { motion } from "motion/react";
import Link from "next/link";
import { lettrage, NOMS, PALETTES } from "@/lib/affiche";
import { dateEnParts, prix, villesEnTexte } from "@/lib/format";
import { useInclinaison } from "@/lib/inclinaison";
import type { EvenementResume } from "@/lib/types";
import { Composition } from "./Composition";
import s from "./Affiche.module.css";

export function Affiche({ evenement: e }: { evenement: EvenementResume }) {
  const { rotateX, rotateY, gestes } = useInclinaison(13);
  const { fond, texte } = PALETTES[e.genre];
  const date = dateEnParts(e.prochaineSeance);

  return (
    <Link href={`/evenements/${e.slug}`} className={s.lien} {...gestes}>
      <motion.article className={s.affiche} style={{ rotateX, rotateY, background: fond, color: texte }}>
        <Composition genre={e.genre} slug={e.slug} className={s.image} />
        <div className={s.texte}>
          <h3 className={s.titre} style={lettrage(e.titre)}>{e.titre}</h3>
          <p>{e.artiste}</p>
          <dl className={s.infos}>
            <div>
              <dt className="sr-only">Prochaine date</dt>
              <dd>
                <time dateTime={e.prochaineSeance}>{date.numero} {date.moisCourt}</time>
                {e.nombreSeances > 1 && ` et ${e.nombreSeances - 1} autre${e.nombreSeances > 2 ? "s" : ""}`}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Genre et ville</dt>
              <dd>{NOMS[e.genre]}, {villesEnTexte(e.villes)}</dd>
            </div>
            {e.prixMinCentimes !== null && (
              <div className={s.prix}>
                <dt className="sr-only">À partir de</dt>
                <dd>{prix(e.prixMinCentimes)}</dd>
              </div>
            )}
          </dl>
        </div>
      </motion.article>
    </Link>
  );
}
