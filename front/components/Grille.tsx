"use client";

import { AnimatePresence, motion } from "motion/react";
import type { EvenementResume } from "@/lib/types";
import { Affiche } from "./Affiche";
import s from "./Grille.module.css";

/** Quand un filtre change, les affiches qui restent glissent vers leur nouvelle place. */
export function Grille({ evenements }: { evenements: EvenementResume[] }) {
  return (
    <ul className={s.grille}>
      <AnimatePresence mode="popLayout" initial={false}>
        {evenements.map((e) => (
          <motion.li
            key={e.id}
            layout="position"
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 28 }}
          >
            <Affiche evenement={e} />
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  );
}
