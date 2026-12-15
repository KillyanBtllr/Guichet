const PARIS = { timeZone: "Europe/Paris" } as const;

const jourSemaine = new Intl.DateTimeFormat("fr-FR", { ...PARIS, weekday: "long" });
const numero = new Intl.DateTimeFormat("fr-FR", { ...PARIS, day: "numeric" });
const mois = new Intl.DateTimeFormat("fr-FR", { ...PARIS, month: "long" });
const moisCourt = new Intl.DateTimeFormat("fr-FR", { ...PARIS, month: "short" });
const heure = new Intl.DateTimeFormat("fr-FR", { ...PARIS, hour: "2-digit", minute: "2-digit" });

export function dateEnParts(iso: string) {
  const d = new Date(iso);
  return {
    jour: jourSemaine.format(d),
    numero: numero.format(d),
    mois: mois.format(d),
    moisCourt: moisCourt.format(d),
    heure: heure.format(d).replace(":", " h "),
  };
}

/** « samedi 14 mars, 20 h 30 » */
export function dateLongue(iso: string) {
  const d = dateEnParts(iso);
  return `${d.jour} ${d.numero} ${d.mois}, ${d.heure}`;
}

export function prix(centimes: number) {
  if (centimes === 0) return "Gratuit";
  const euros = centimes / 100;
  return `${euros.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(euros) ? 0 : 2 })} €`;
}

export function duree(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function villesEnTexte(villes: string[]) {
  return villes.length <= 2 ? villes.join(" et ") : `${villes[0]} et ${villes.length - 1} autres villes`;
}
