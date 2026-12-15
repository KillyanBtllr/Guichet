"use client";

import { useActionState } from "react";
import { retrouver } from "@/lib/actions";
import s from "./Retrouver.module.css";

export function Retrouver() {
  const [erreur, envoyer, enCours] = useActionState(retrouver, null);
  return (
    <form action={envoyer} className={s.retrouver}>
      <h1>Ma réservation</h1>
      <label htmlFor="code">Entrez le code à 10 caractères imprimé sur votre billet.</label>
      <div className={s.saisie}>
        <input
          id="code"
          name="code"
          required
          maxLength={14}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-describedby={erreur ? "erreur-code" : undefined}
        />
        <button type="submit" className="bouton" disabled={enCours}>Voir mon billet</button>
      </div>
      {erreur && <p id="erreur-code" role="alert">{erreur}</p>}
    </form>
  );
}
