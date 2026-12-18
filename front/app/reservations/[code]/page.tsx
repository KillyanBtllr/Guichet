import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Annulation } from "@/components/Annulation";
import { Billet } from "@/components/Billet";
import { Paiement } from "@/components/Paiement";
import { dateEnParts, prix } from "@/lib/format";
import { billet as lireBillet } from "@/lib/reservation";
import type { Billet as TBillet } from "@/lib/types";
import message from "../../message.module.css";
import s from "./page.module.css";

type Props = PageProps<"/reservations/[code]">;

// L'adresse contient le code, qui donne accès au billet : elle ne doit ni être indexée, ni fuiter.
export const metadata: Metadata = { title: "Votre billet", robots: { index: false }, referrer: "no-referrer" };

export default function PageBillet({ params }: Props) {
  return (
    <Suspense fallback={<div className={s.page} />}>
      <MonBillet params={params} />
    </Suspense>
  );
}

async function MonBillet({ params }: Pick<Props, "params">) {
  const billet = await lireBillet((await params).code);
  if (!billet) {
    return (
      <div className={message.message}>
        <h1>Aucune réservation ne porte ce code</h1>
        <p>Vérifiez chaque caractère de l&apos;adresse, ou saisissez le code à nouveau.</p>
        <Link href="/reservations" className="bouton">Saisir un code</Link>
      </div>
    );
  }
  const [titre, conseil] = annonce(billet);
  const total = prix(billet.totalCentimes);
  const enAttente = billet.statut === "EN_ATTENTE";
  const aVenir = new Date(billet.debut) > new Date();

  return (
    <div className={s.page}>
      <h1>{titre}</h1>
      <p className={s.conseil}>{conseil}</p>
      {billet.paiementSecret && billet.clePublique && (
        <Paiement clePublique={billet.clePublique} secret={billet.paiementSecret} expireLe={billet.expireLe!} />
      )}
      {billet.paiementUrl && (
        <a href={billet.paiementUrl} className={`bouton ${s.payer}`}>Payer {total} avec Stripe</a>
      )}
      <Billet billet={billet} />
      <div className={s.suite}>
        {billet.statut !== "ANNULEE" && aVenir && (
          <Annulation
            code={billet.code}
            ouvrir={enAttente ? "Renoncer à ces places" : "Annuler cette réservation"}
            consequence={`Vos places seront remises en vente${billet.payee ? ` et vos ${total} remboursés` : ""}.`}
          />
        )}
        <Link href="/#programme">Voir le programme</Link>
      </div>
    </div>
  );
}

function annonce(b: TBillet): [titre: string, conseil: string] {
  const plusieurs = b.places.length > 1;
  switch (b.statut) {
    case "EN_ATTENTE":
      return [
        "Plus que le paiement",
        `${plusieurs ? "Vos places sont gardées" : "Votre place est gardée"} jusqu'à ${dateEnParts(b.expireLe!).heure}. ${b.paiementSecret ? "Payez par carte ci-dessous : vos données vont directement à Stripe, sans passer par Guichet." : "Le paiement se fait par carte, sur le site sécurisé de Stripe."}`,
      ];
    case "CONFIRMEE":
      return [
        plusieurs ? "Vos places sont réservées" : "Votre place est réservée",
        "Votre billet vous est aussi envoyé par email. À l'entrée, présentez le QR code ou donnez le code de réservation.",
      ];
    case "ANNULEE":
      if (b.payee) {
        return ["Réservation annulée", `Vos ${prix(b.totalCentimes)} sont remboursés sur la carte utilisée, sous 5 à 10 jours ouvrés.`];
      }
      return b.paiementEnLigne
        ? ["Vos places sont libérées", "Le paiement n'a pas été fait : rien n'a été débité."]
        : ["Réservation annulée", "Ce billet n'est plus valable, rien n'est à régler."];
  }
}
