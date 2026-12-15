"use client";

import { motion, useTransform, type MotionValue } from "motion/react";
import { composition, type Plaque } from "@/lib/gelatines";
import type { Genre } from "@/lib/types";

/** Décalage de chaque plaque : des profondeurs différentes font varier les mélanges de couleurs. */
const PROFONDEURS = [26, -38, 62];

type Props = { genre: Genre; slug: string; x: MotionValue<number>; y: MotionValue<number>; className?: string };

export function Gelatines({ genre, slug, x, y, className }: Props) {
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
      {composition(genre, slug).map((plaque, i) => (
        <PlaqueMobile key={i} plaque={plaque} profondeur={PROFONDEURS[i]} x={x} y={y} />
      ))}
    </svg>
  );
}

function PlaqueMobile({ plaque, profondeur, x, y }: {
  plaque: Plaque; profondeur: number; x: MotionValue<number>; y: MotionValue<number>;
}) {
  const dx = useTransform(x, (v) => v * profondeur);
  const dy = useTransform(y, (v) => v * profondeur);
  return (
    <motion.g style={{ x: dx, y: dy, mixBlendMode: "multiply" }}>
      <path d={plaque.d} fill={plaque.couleur} fillRule="evenodd" transform={`rotate(${plaque.rotation} 150 200)`} />
    </motion.g>
  );
}
