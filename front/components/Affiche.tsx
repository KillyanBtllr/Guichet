import Link from "next/link";
import { lettrage, NOMS } from "@/lib/affiche";
import { dateEnParts, prix, villesEnTexte } from "@/lib/format";
import type { EvenementResume } from "@/lib/types";
import { Photo } from "./Photo";
import s from "./Affiche.module.css";

/** Une photo de nuit, le titre par-dessus. Au survol, la lumière passe au rouge. */
export function Affiche({ evenement: e }: { evenement: EvenementResume }) {
  const date = dateEnParts(e.prochaineSeance);

  return (
    <Link href={`/evenements/${e.slug}`} className={s.affiche}>
      <div className={s.visuel}>
        <div className={s.photo}><Photo slug={e.slug} genre={e.genre} /></div>
        <h3 className={s.titre} style={lettrage(e.titre)}>{e.titre}</h3>
      </div>
      <p className={s.artiste}>{e.artiste}</p>
      <dl className={s.infos}>
        <div>
          <dt className="sr-only">Prochaine date</dt>
          <dd>
            <time dateTime={e.prochaineSeance}>{date.numero} {date.moisCourt}</time>
            {e.nombreSeances > 1 && ` et ${e.nombreSeances - 1} autre${e.nombreSeances > 2 ? "s" : ""}`}
          </dd>
        </div>
        <div className={s.lieu}>
          <dt className="sr-only">Genre et ville</dt>
          <dd>{NOMS[e.genre]}, {villesEnTexte(e.villes)}</dd>
        </div>
        {e.prixMinCentimes !== null && (
          <div className={s.prix}>
            <dt className="sr-only">À partir de</dt>
            <dd>{prix(e.prixMinCentimes)}</dd>
          </div>
        )}
      </dl>
    </Link>
  );
}
