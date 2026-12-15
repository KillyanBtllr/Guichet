"use client";

import { motion } from "motion/react";
import Form from "next/form";
import Link from "next/link";
import { GELATINES } from "@/lib/gelatines";
import { GENRES, type Genre } from "@/lib/types";
import s from "./Filtres.module.css";

type Props = { villes: string[]; genre?: Genre; ville?: string; q?: string };

export function Filtres({ villes, genre, ville, q }: Props) {
  function lien(g?: Genre) {
    const p = new URLSearchParams();
    if (g) p.set("genre", g);
    if (ville) p.set("ville", ville);
    if (q) p.set("q", q);
    return p.size ? `/?${p}` : "/";
  }

  return (
    <div className={s.filtres}>
      {/* Choisir un genre, c'est glisser sa gélatine devant la lumière : toute la section se teinte. */}
      <motion.div
        className={s.lumiere}
        initial={false}
        animate={{ backgroundColor: genre ? GELATINES[genre].couleurs[0] : "#ffffff", opacity: genre ? 0.34 : 0 }}
        transition={{ duration: 0.7 }}
      />
      <nav className={s.genres} aria-label="Genres">
        <Link href={lien()} scroll={false} aria-current={!genre ? "true" : undefined}>Tout</Link>
        {GENRES.map((g) => (
          <Link
            key={g}
            href={lien(g)}
            scroll={false}
            aria-current={g === genre ? "true" : undefined}
            style={{ "--gelatine": GELATINES[g].couleurs[0] } as React.CSSProperties}
          >
            {GELATINES[g].nom}
          </Link>
        ))}
      </nav>
      {/* La clé remet les champs à zéro quand l'adresse change sans passer par le formulaire. */}
      <Form action="/" scroll={false} className={s.recherche} key={`${ville}|${q}`}>
        {genre && <input type="hidden" name="genre" value={genre} />}
        <label>
          <span className="sr-only">Ville</span>
          <select name="ville" defaultValue={ville ?? ""} onChange={(e) => e.currentTarget.form?.requestSubmit()}>
            <option value="">Toutes les villes</option>
            {villes.map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <label className={s.texte}>
          <span className="sr-only">Titre ou artiste</span>
          <input type="search" name="q" defaultValue={q} placeholder="Titre ou artiste" maxLength={100} />
        </label>
        <button type="submit">Chercher</button>
      </Form>
    </div>
  );
}
