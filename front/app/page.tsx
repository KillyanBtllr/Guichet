import Link from "next/link";
import { Suspense } from "react";
import { Filtres } from "@/components/Filtres";
import { Grille } from "@/components/Grille";
import { Scene } from "@/components/Scene";
import { chercherEvenements, evenementsALaUne, villes } from "@/lib/catalogue";
import { GENRES, type Genre } from "@/lib/types";
import s from "./page.module.css";

export default function Accueil({ searchParams }: PageProps<"/">) {
  return (
    <>
      <h1 className="sr-only">Guichet, la billetterie du spectacle vivant</h1>
      <Suspense fallback={<div className={s.sceneVide} />}>
        <ALaUne />
      </Suspense>
      <section id="programme" className={`${s.programme} surBlanc`}>
        <h2 className={s.titre}>Le programme</h2>
        <Suspense fallback={<div className={s.programmeVide} />}>
          <Programme searchParams={searchParams} />
        </Suspense>
      </section>
    </>
  );
}

async function ALaUne() {
  const evenements = await evenementsALaUne();
  return evenements.length > 0 ? <Scene evenements={evenements} /> : <div className={s.sansScene} />;
}

async function Programme({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const brut = await searchParams;
  const texte = (cle: string) => {
    const v = brut[cle];
    return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) || undefined;
  };
  const genre = GENRES.find((g) => g === texte("genre")) as Genre | undefined;
  const ville = texte("ville");
  const q = texte("q");
  // L'adresse compte à partir de 1, l'API à partir de 0.
  const page = Math.min(Math.max(Number.parseInt(texte("page") ?? "1", 10) || 1, 1), 1000);

  const [resultat, choixVilles] = await Promise.all([
    chercherEvenements({ genre, ville, q, page: page - 1 }),
    villes(),
  ]);

  const lienPage = (n: number) => {
    const p = new URLSearchParams();
    if (genre) p.set("genre", genre);
    if (ville) p.set("ville", ville);
    if (q) p.set("q", q);
    if (n > 1) p.set("page", String(n));
    return `/${p.size ? `?${p}` : ""}#programme`;
  };

  return (
    <>
      <Filtres villes={choixVilles} genre={genre} ville={ville} q={q} />
      <p className="sr-only" role="status">
        {resultat.total} spectacle{resultat.total > 1 && "s"}
      </p>
      {resultat.contenu.length === 0 ? (
        <div className={s.vide}>
          <p>Aucun spectacle ne correspond à ces critères.</p>
          <Link href="/" scroll={false} className="bouton">Voir tout le programme</Link>
        </div>
      ) : (
        <Grille evenements={resultat.contenu} />
      )}
      {resultat.pages > 1 && (
        <nav className={s.pages} aria-label="Pages du programme">
          {page > 1 && <Link href={lienPage(page - 1)}>Dates plus proches</Link>}
          {page < resultat.pages && <Link href={lienPage(page + 1)}>Dates plus lointaines</Link>}
        </nav>
      )}
    </>
  );
}
