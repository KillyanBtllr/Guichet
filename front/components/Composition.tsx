import { composition, PALETTES } from "@/lib/affiche";
import type { Genre } from "@/lib/types";
import s from "./Composition.module.css";

/** Trois feuilles découpées, empilées en relief. `--relief` est l'écart entre deux feuilles. */
export function Composition({ genre, slug, className }: { genre: Genre; slug: string; className?: string }) {
  const { formes } = PALETTES[genre];
  return (
    <div className={`${s.composition} ${className ?? ""}`} aria-hidden="true">
      {composition(genre, slug).map(({ d, rotation }, i) => (
        <svg
          key={i}
          viewBox="0 0 300 300"
          preserveAspectRatio="xMidYMid slice"
          className={s.feuille}
          style={{ "--rang": i + 1 } as React.CSSProperties}
        >
          <path d={d} fill={formes[i]} fillRule="evenodd" transform={`rotate(${rotation} 150 200)`} />
        </svg>
      ))}
    </div>
  );
}
