"use client";

import { motion } from "motion/react";
import { useInclinaison } from "@/lib/inclinaison";
import type { Genre } from "@/lib/types";
import { Gelatines } from "./Gelatines";
import s from "./Visuel.module.css";

/** La composition de l'affiche, en grand, sur la page d'un événement. */
export function Visuel({ genre, slug }: { genre: Genre; slug: string }) {
  const { x, y, rotateX, rotateY, gestes } = useInclinaison(10);
  return (
    <div className={s.cadre} {...gestes}>
      <motion.div className={s.plaque} style={{ rotateX, rotateY }}>
        <Gelatines genre={genre} slug={slug} x={x} y={y} className={s.gelatines} />
      </motion.div>
    </div>
  );
}
