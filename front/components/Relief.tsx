"use client";

import { motion } from "motion/react";
import { useInclinaison } from "@/lib/inclinaison";
import type { Genre } from "@/lib/types";
import { Composition } from "./Composition";
import s from "./Relief.module.css";

/** L'affiche du spectacle, ouverte en relief et tournée vers le titre. */
export function Relief({ genre, slug }: { genre: Genre; slug: string }) {
  const { rotateX, rotateY, gestes } = useInclinaison(14);
  return (
    <div className={s.zone} {...gestes}>
      <div className={s.pose}>
        <motion.div className={s.relief} style={{ rotateX, rotateY }}>
          <Composition genre={genre} slug={slug} className={s.feuilles} />
        </motion.div>
      </div>
    </div>
  );
}
