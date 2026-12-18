"use client";

import type { StripeEmbeddedCheckout } from "@stripe/stripe-js";
// « pure » ne charge Stripe qu'au moment de payer, pas sur un billet déjà réglé.
import { loadStripe } from "@stripe/stripe-js/pure";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import s from "./Paiement.module.css";

type Props = { clePublique: string; secret: string; expireLe: string };

/** Le formulaire de carte est affiché par Stripe dans un cadre : aucun numéro de carte ne passe par Guichet. */
export function Paiement({ clePublique, secret, expireLe }: Props) {
  const router = useRouter();
  const cadre = useRef<HTMLDivElement>(null);
  const precedent = useRef<Promise<void>>(Promise.resolve());
  const [etat, setEtat] = useState<"chargement" | "ouvert" | "paye" | "erreur">("chargement");
  const [essai, setEssai] = useState(0);

  useEffect(() => {
    let quitte = false;
    let formulaire: StripeEmbeddedCheckout | null = null;

    async function ouvrir() {
      const stripe = await loadStripe(clePublique);
      if (quitte || !stripe) return;
      const nouveau = await stripe.createEmbeddedCheckoutPage({
        fetchClientSecret: async () => secret,
        onComplete: () => setEtat("paye"),
      });
      if (quitte) return nouveau.destroy();
      formulaire = nouveau;
      nouveau.mount(cadre.current!);
      setEtat("ouvert");
    }

    // Stripe n'accepte qu'un formulaire à la fois : on attend que le précédent soit fermé.
    precedent.current = precedent.current.then(() => (quitte ? undefined : ouvrir())).catch((e) => {
      console.error(e);
      if (!quitte) setEtat("erreur");
    });
    return () => {
      quitte = true;
      formulaire?.destroy();
    };
  }, [clePublique, secret, essai]);

  // Relit la réservation une fois payée, jusqu'à ce que le billet remplace ce formulaire.
  useEffect(() => {
    if (etat !== "paye") return;
    router.refresh();
    const relance = setInterval(() => router.refresh(), 3000);
    return () => clearInterval(relance);
  }, [etat, router]);

  // Passé l'heure limite, les places sont libérées : la page doit le dire.
  useEffect(() => {
    const reste = Math.max(0, new Date(expireLe).getTime() - Date.now());
    const echeance = setTimeout(() => router.refresh(), reste + 5000);
    return () => clearTimeout(echeance);
  }, [expireLe, router]);

  return (
    <section className={s.paiement} aria-label="Paiement par carte">
      {etat === "chargement" && <p role="status" className={s.message}>Ouverture du paiement sécurisé</p>}
      {etat === "paye" && <p role="status" className={s.message}>Paiement accepté, votre billet arrive</p>}
      {etat === "erreur" && (
        <div role="alert" className={s.message}>
          <p>Le paiement ne s&apos;est pas ouvert. Vérifiez votre connexion ou votre bloqueur de publicités : rien n&apos;a été débité.</p>
          <button
            type="button"
            className="bouton"
            onClick={() => {
              setEtat("chargement");
              setEssai(essai + 1);
            }}
          >
            Réessayer
          </button>
        </div>
      )}
      <div ref={cadre} hidden={etat === "paye" || etat === "erreur"} />
    </section>
  );
}
