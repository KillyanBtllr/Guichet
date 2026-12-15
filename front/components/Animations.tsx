"use client";

import { MotionConfig } from "motion/react";

/** Respecte le réglage système « réduire les animations ». */
export function Animations({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
