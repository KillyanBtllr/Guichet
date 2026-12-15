"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import * as reservation from "./reservation";

export type Resultat = { code: string } | { erreur: string };

const EN_PANNE = "La réservation ne répond pas. Réessayez dans quelques instants.";

export async function reserver(demande: reservation.Demande): Promise<Resultat> {
  let resultat;
  try {
    resultat = await reservation.reserver(demande);
  } catch (e) {
    console.error(e);
    refresh();
    return { erreur: "La réservation n'a pas répondu à temps. Vérifiez sur le plan que vos places sont encore libres, puis réessayez." };
  }
  if ("ok" in resultat) return { code: resultat.ok.code };
  // Le plan affiché n'est peut-être plus à jour : on relit les places prises.
  refresh();
  const { champs, detail } = resultat.refus;
  if (champs?.some((c) => c.champ === "email")) return { erreur: "Cette adresse email n'est pas valide." };
  if (champs?.some((c) => c.champ === "nom")) return { erreur: "Indiquez votre nom, en 120 caractères au maximum." };
  return { erreur: detail ?? EN_PANNE };
}

export async function annuler(code: string, _: string | null, formulaire: FormData): Promise<string | null> {
  try {
    const resultat = await reservation.annuler(code, String(formulaire.get("email") ?? ""));
    if ("refus" in resultat) return resultat.refus.detail ?? EN_PANNE;
  } catch (e) {
    console.error(e);
    return EN_PANNE;
  }
  refresh();
  return null;
}

export async function retrouver(_: string | null, formulaire: FormData): Promise<string | null> {
  const code = String(formulaire.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (code.length !== 10) return "Un code de réservation compte 10 caractères.";
  let trouve;
  try {
    trouve = await reservation.billet(code);
  } catch (e) {
    console.error(e);
    return EN_PANNE;
  }
  if (!trouve) return "Aucune réservation ne porte ce code. Vérifiez chaque caractère.";
  redirect(`/reservations/${code}`);
}
