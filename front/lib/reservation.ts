import "server-only";
import type { Position } from "./salle";
import type { Billet } from "./types";

const BASE = process.env.RESERVATION_URL ?? "http://localhost:8081";

/** Le service répond ses refus en « problem+json ». `detail` est écrit pour être montré au public. */
export type Refus = { status: number; detail?: string; champs?: { champ: string }[] };

async function appeler<T>(chemin: string, corps?: unknown): Promise<{ ok: T } | { refus: Refus }> {
  const reponse = await fetch(`${BASE}/api/v1${chemin}`, {
    // Laisse au service le temps de consulter le catalogue puis Stripe.
    signal: AbortSignal.timeout(20_000),
    ...(corps !== undefined && {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    }),
  });
  if (reponse.ok) return { ok: await reponse.json() };
  if (reponse.status >= 500 && reponse.status !== 503) throw new Error(`Réservation : ${reponse.status} sur ${chemin}`);
  return { refus: { ...(await reponse.json()), status: reponse.status } };
}

export type Disponibilite = { placesPrises: Position[]; paiementEnLigne: boolean };

export async function disponibilite(seanceId: string) {
  const r = await appeler<Disponibilite>(`/seances/${seanceId}/disponibilite`);
  if ("refus" in r) throw new Error(`Places indisponibles : ${r.refus.status}`);
  return r.ok;
}

export async function billet(code: string) {
  const r = await appeler<Billet>(`/reservations/${encodeURIComponent(code)}`);
  return "ok" in r ? r.ok : null;
}

export type Demande = {
  seanceId: string;
  nom: string;
  email: string;
  places: { rang: number; numero: number; tarifId: string }[];
};

export const reserver = (demande: Demande) => appeler<Billet>("/reservations", demande);

export const annuler = (code: string, email: string) =>
  appeler<Billet>(`/reservations/${encodeURIComponent(code)}/annulation`, { email });
