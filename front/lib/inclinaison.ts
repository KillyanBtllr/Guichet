"use client";

import { useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import type { PointerEvent } from "react";

const RESSORT = { stiffness: 140, damping: 18, mass: 0.6 };

/**
 * Suit la souris sur un élément. `x` et `y` vont de -0,5 à 0,5, amortis par un ressort.
 * Les gestes se posent sur un parent immobile, sinon l'élément fuit sous le pointeur.
 */
export function useInclinaison(degres: number) {
  const fixe = useReducedMotion();
  const cibleX = useMotionValue(0);
  const cibleY = useMotionValue(0);
  const x = useSpring(cibleX, RESSORT);
  const y = useSpring(cibleY, RESSORT);

  return {
    x,
    y,
    rotateX: useTransform(y, (v) => -v * 2 * degres),
    rotateY: useTransform(x, (v) => v * 2 * degres),
    gestes: {
      onPointerMove(e: PointerEvent<HTMLElement>) {
        if (fixe || e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        cibleX.set((e.clientX - r.left) / r.width - 0.5);
        cibleY.set((e.clientY - r.top) / r.height - 0.5);
      },
      onPointerLeave() {
        cibleX.set(0);
        cibleY.set(0);
      },
    },
  };
}
