"use client";

import { motion, useMotionTemplate, useTransform } from "motion/react";
import Link from "next/link";
import { dateEnParts, prix, villesEnTexte } from "@/lib/format";
import { GELATINES, lettrage } from "@/lib/gelatines";
import { useInclinaison } from "@/lib/inclinaison";
import type { EvenementResume } from "@/lib/types";
import { Gelatines } from "./Gelatines";
import s from "./Affiche.module.css";

export function Affiche({ evenement: e }: { evenement: EvenementResume }) {
  const { x, y, rotateX, rotateY, gestes } = useInclinaison(9);
  const refletX = useTransform(x, (v) => (v + 0.5) * 100);
  const refletY = useTransform(y, (v) => (v + 0.5) * 100);
  const reflet = useMotionTemplate`radial-gradient(circle at ${refletX}% ${refletY}%, rgb(255 255 255 / .55), transparent 45%)`;
  const date = dateEnParts(e.prochaineSeance);

  return (
    <Link href={`/evenements/${e.slug}`} className={s.lien} {...gestes}>
      <motion.article className={s.affiche} style={{ rotateX, rotateY }}>
        <Gelatines genre={e.genre} slug={e.slug} x={x} y={y} className={s.gelatines} />
        <motion.div className={s.reflet} style={{ background: reflet }} />
        <p className={s.genre}>{GELATINES[e.genre].nom}</p>
        <div className={s.verre}>
          <h3 className={s.titre} style={lettrage(e.titre)}>{e.titre}</h3>
          <p className={s.artiste}>{e.artiste}</p>
          <dl className={s.infos}>
            <div>
              <dt className="sr-only">Prochaine date</dt>
              <dd>
                <time dateTime={e.prochaineSeance}>{date.numero} {date.moisCourt}</time>
                {e.nombreSeances > 1 && <span className={s.discret}> et {e.nombreSeances - 1} autre{e.nombreSeances > 2 && "s"}</span>}
              </dd>
            </div>
            <div>
              <dt className="sr-only">Ville</dt>
              <dd>{villesEnTexte(e.villes)}</dd>
            </div>
            {e.prixMinCentimes !== null && (
              <div className={s.prix}>
                <dt className={s.discret}>dès</dt>
                <dd>{prix(e.prixMinCentimes)}</dd>
              </div>
            )}
          </dl>
        </div>
      </motion.article>
    </Link>
  );
}
