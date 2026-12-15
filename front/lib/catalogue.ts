import "server-only";
import type { EvenementDetail, EvenementResume, Genre, Page, SeanceComplete } from "./types";

const BASE = process.env.CATALOGUE_URL ?? "http://localhost:8080";

async function lire<T>(chemin: string): Promise<T | null> {
  const reponse = await fetch(`${BASE}/api/v1${chemin}`, { signal: AbortSignal.timeout(5000) });
  if (reponse.status === 404) return null;
  if (!reponse.ok) throw new Error(`Catalogue : ${reponse.status} sur ${chemin}`);
  return reponse.json();
}

export type Filtres = { genre?: Genre; ville?: string; q?: string; page?: number };

export async function chercherEvenements({ genre, ville, q, page = 0 }: Filtres) {
  const requete = new URLSearchParams({ taille: "12", page: String(page) });
  if (genre) requete.set("genre", genre);
  if (ville) requete.set("ville", ville);
  if (q) requete.set("q", q);
  return (await lire<Page<EvenementResume>>(`/evenements?${requete}`))!;
}

export async function evenementsALaUne() {
  return (await lire<Page<EvenementResume>>("/evenements?aLaUne=true&taille=4"))!.contenu;
}

export function evenement(slug: string) {
  return lire<EvenementDetail>(`/evenements/${encodeURIComponent(slug)}`);
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function seance(id: string) {
  return UUID.test(id) ? lire<SeanceComplete>(`/seances/${id}`) : null;
}

export async function villes() {
  return (await lire<string[]>("/villes"))!;
}
