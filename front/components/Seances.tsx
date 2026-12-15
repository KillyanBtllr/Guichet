"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { dateEnParts, prix } from "@/lib/format";
import type { Seance } from "@/lib/types";
import s from "./Seances.module.css";

export function Seances({ seances }: { seances: Seance[] }) {
  const [ouverte, setOuverte] = useState<string | null>(seances[0]?.id ?? null);
  return (
    <ul className={s.liste}>
      {seances.map((seance) => {
        const date = dateEnParts(seance.debut);
        const estOuverte = seance.id === ouverte;
        return (
          <li key={seance.id} className={s.seance}>
            <button
              type="button"
              className={s.entete}
              aria-expanded={estOuverte}
              aria-controls={`tarifs-${seance.id}`}
              onClick={() => setOuverte(estOuverte ? null : seance.id)}
            >
              <time dateTime={seance.debut} className={s.date}>
                <strong>{date.numero}</strong>
                <span>{date.moisCourt}</span>
              </time>
              <span className={s.lieu}>
                <strong>{seance.lieu.nom}, {seance.lieu.ville}</strong>
                <span>{date.jour} à {date.heure}</span>
              </span>
              <motion.svg
                viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"
                initial={false} animate={{ rotate: estOuverte ? 180 : 0 }}
              >
                <path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </motion.svg>
            </button>
            <AnimatePresence initial={false}>
              {estOuverte && (
                <motion.div
                  id={`tarifs-${seance.id}`}
                  className={s.pli}
                  initial={{ height: 0 }}
                  animate={{ height: "auto" }}
                  exit={{ height: 0 }}
                  transition={{ type: "spring", stiffness: 300, damping: 34 }}
                >
                  <div className={s.contenu}>
                    <dl>
                      {seance.tarifs.map((t) => (
                        <div key={t.id}>
                          <dt>{t.libelle}</dt>
                          <dd>{prix(t.prixCentimes)}</dd>
                        </div>
                      ))}
                    </dl>
                    <p>{seance.lieu.adresse}, {seance.lieu.codePostal} {seance.lieu.ville}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        );
      })}
    </ul>
  );
}
