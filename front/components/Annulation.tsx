"use client";

import { useActionState, useRef } from "react";
import { annuler } from "@/lib/actions";
import s from "./Annulation.module.css";

type Props = { code: string; ouvrir: string; consequence: string };

export function Annulation({ code, ouvrir, consequence }: Props) {
  const dialogue = useRef<HTMLDialogElement>(null);
  const [erreur, envoyer, enCours] = useActionState(annuler.bind(null, code), null);

  return (
    <>
      <button type="button" className={s.ouvrir} onClick={() => dialogue.current?.showModal()}>
        {ouvrir}
      </button>
      <dialog ref={dialogue} className={`${s.dialogue} surBlanc`} aria-labelledby="titre-annulation">
        <form action={envoyer}>
          <h2 id="titre-annulation">Annuler la réservation</h2>
          <p>{consequence} Cette annulation est définitive.</p>
          <label>
            Email donné à la réservation
            <input type="email" name="email" required autoComplete="email" />
          </label>
          {erreur && <p role="alert" className={s.erreur}>{erreur}</p>}
          <div className={s.actions}>
            <button type="submit" className="bouton" disabled={enCours}>
              {enCours ? "Annulation en cours" : "Annuler la réservation"}
            </button>
            <button type="button" className={s.garder} onClick={() => dialogue.current?.close()}>
              Garder mes places
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
