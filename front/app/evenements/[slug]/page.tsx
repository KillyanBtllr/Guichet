import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Relief } from "@/components/Relief";
import { lettrage, NOMS, PALETTES } from "@/lib/affiche";
import { evenement } from "@/lib/catalogue";
import { dateEnParts, duree, prix } from "@/lib/format";
import type { Seance } from "@/lib/types";
import s from "./page.module.css";

type Props = PageProps<"/evenements/[slug]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const e = await evenement((await params).slug);
  return e ? { title: `${e.titre}, ${e.artiste}`, description: e.accroche } : { title: "Introuvable" };
}

export default function PageEvenement({ params }: Props) {
  return (
    <Suspense fallback={<div className={s.vide} />}>
      <Fiche params={params} />
    </Suspense>
  );
}

async function Fiche({ params }: Pick<Props, "params">) {
  const e = await evenement((await params).slug);
  if (!e) notFound();
  const { fond, texte } = PALETTES[e.genre];

  return (
    <article className="surBlanc">
      <header className={s.entete} style={{ background: fond, color: texte }}>
        <div className={s.presentation}>
          <h1 className={s.titre} style={lettrage(e.titre)}>{e.titre}</h1>
          <p className={s.artiste}>{e.artiste}</p>
          <p className={s.accroche}>{e.accroche}</p>
        </div>
        <Relief genre={e.genre} slug={e.slug} />
      </header>

      <div className={s.corps}>
        <section className={s.dates}>
          <h2>{e.statut === "ANNULE" ? "Ce spectacle est annulé" : "Choisir une date"}</h2>
          {e.statut === "PUBLIE" &&
            (e.seances.length > 0 ? (
              <ul>{e.seances.map((seance) => <Ligne key={seance.id} seance={seance} />)}</ul>
            ) : (
              <p>Aucune date à venir pour le moment.</p>
            ))}
        </section>
        <section className={s.propos}>
          <h2>Le spectacle</h2>
          <p>{e.description}</p>
          <p className={s.genre}>{NOMS[e.genre]}, {duree(e.dureeMinutes)}</p>
        </section>
      </div>
    </article>
  );
}

function Ligne({ seance }: { seance: Seance }) {
  const date = dateEnParts(seance.debut);
  const { nom, ville } = seance.lieu;
  const tarifs = seance.tarifs.map((t) => t.prixCentimes);
  const [min, max] = [Math.min(...tarifs), Math.max(...tarifs)];
  return (
    <li className={s.ligne}>
      <time dateTime={seance.debut} className={s.date}>
        <strong>{date.numero}</strong>
        <span>{date.mois}</span>
      </time>
      <p className={s.lieu}>
        <strong>{nom}, {ville}</strong>
        <span className={s.heure}>{date.jour}, {date.heure}</span>
        {tarifs.length > 0 && <span>{min === max ? prix(min) : `De ${prix(min)} à ${prix(max)}`}</span>}
      </p>
      {tarifs.length > 0 && (
        <Link href={`/reserver/${seance.id}`} className="bouton">
          Choisir mes places<span className="sr-only"> le {date.numero} {date.mois} à {ville}</span>
        </Link>
      )}
    </li>
  );
}
