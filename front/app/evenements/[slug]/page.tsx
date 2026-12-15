import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Seances } from "@/components/Seances";
import { Visuel } from "@/components/Visuel";
import { evenement } from "@/lib/catalogue";
import { duree } from "@/lib/format";
import { GELATINES, lettrage } from "@/lib/gelatines";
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
  const { nom, couleurs } = GELATINES[e.genre];

  return (
    <div
      className={s.fiche}
      style={{ "--g1": couleurs[0], "--g2": couleurs[1], "--g3": couleurs[2] } as React.CSSProperties}
    >
      <div className={s.visuel}>
        <Visuel genre={e.genre} slug={e.slug} />
      </div>
      <div className={s.texte}>
        {e.statut === "ANNULE" && <p className={s.annule}>Ce spectacle est annulé.</p>}
        <p className={s.genre}>{nom}, {duree(e.dureeMinutes)}</p>
        <div className={s.cadreTitre}>
          <h1 className={s.titre} style={lettrage(e.titre)}>{e.titre}</h1>
        </div>
        <p className={s.artiste}>{e.artiste}</p>
        <p className={s.accroche}>{e.accroche}</p>
        <p className={s.description}>{e.description}</p>

        {e.statut === "PUBLIE" && (
          <section className={s.dates}>
            <h2>Dates et tarifs</h2>
            {e.seances.length > 0 ? (
              <>
                <Seances seances={e.seances} />
                <p className={s.note}>La réservation en ligne n&apos;est pas encore ouverte.</p>
              </>
            ) : (
              <p>Aucune date à venir pour le moment.</p>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
