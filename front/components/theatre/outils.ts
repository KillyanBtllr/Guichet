"use client";

import { useEffect, useRef, useState } from "react";
import { MathUtils } from "three";

/** Rapproche une valeur de sa cible, à la même vitesse quel que soit l'écran. Immédiat si `fixe`. */
export function vers(actuel: number, cible: number, vitesse: number, delta: number, fixe: boolean) {
  return fixe ? cible : MathUtils.damp(actuel, cible, vitesse, Math.min(delta, 0.05));
}

/** Vrai quand l'élément est à l'écran : une scène 3D invisible ne doit rien calculer. */
export function useVisible<T extends Element>() {
  const ref = useRef<T>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!ref.current) return;
    const guetteur = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    guetteur.observe(ref.current);
    return () => guetteur.disconnect();
  }, []);
  return [ref, visible] as const;
}
