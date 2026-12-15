import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Reservation } from "@/components/Reservation";
import { seance as lireSeance } from "@/lib/catalogue";
import { dateLongue } from "@/lib/format";
import { disponibilite } from "@/lib/reservation";
import message from "../../message.module.css";
import s from "./page.module.css";

type Props = PageProps<"/reserver/[seance]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const seance = await lireSeance((await params).seance);
  return { title: seance ? `Réserver ${seance.evenement.titre}` : "Introuvable" };
}

export default function PageReserver({ params }: Props) {
  return (
    <Suspense fallback={<div className={s.vide} />}>
      <Guichet params={params} />
    </Suspense>
  );
}

async function Guichet({ params }: Pick<Props, "params">) {
  const seance = await lireSeance((await params).seance);
  if (!seance) notFound();
  const { evenement, lieu } = seance;

  if (evenement.statut === "ANNULE" || new Date(seance.debut) <= new Date()) {
    return (
      <div className={message.message}>
        <h1>{evenement.statut === "ANNULE" ? "Ce spectacle est annulé" : "Cette séance a déjà commencé"}</h1>
        <p>Elle ne peut plus être réservée.</p>
        <Link href={`/evenements/${evenement.slug}`} className="bouton">Voir le spectacle</Link>
      </div>
    );
  }

  return (
    <>
      <div className={s.seance}>
        <h1>{evenement.titre}</h1>
        <p>{dateLongue(seance.debut)}, {lieu.nom}, {lieu.ville}</p>
        <Link href={`/evenements/${evenement.slug}`}>Changer de date</Link>
      </div>
      <Reservation seance={seance} {...await disponibilite(seance.id)} />
    </>
  );
}
