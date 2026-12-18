// Tableau de bord Guichet. Aucune dépendance : SVG et HTML dessinés à la main.

const COULEURS_FIXES = {
  front: "#e8c872",
  catalogue: "#7aa7ff",
  reservation: "#ff9f6b",
  notification: "#3ddc97",
  master1: "#7aa7ff",
  worker1: "#ff9f6b",
  worker2: "#3ddc97",
  CONFIRMEE: "#3ddc97",
  EN_ATTENTE: "#e8c872",
  ANNULEE: "#6b7280",
  envoye: "#7aa7ff",
  echec: "#ff5d5d",
  error: "#ff5d5d",
  fatal: "#ff5d5d",
  critical: "#c792ea",
  warn: "#e8c872",
  info: "#7aa7ff",
  debug: "#6b7280",
  unknown: "#4b5058",
};
const PALETTE = ["#7aa7ff", "#ff9f6b", "#3ddc97", "#e8c872", "#c792ea", "#ff7eb6", "#5fd4e0", "#c9a06f", "#9bc47a", "#c79bc4"];

const VUES = ["disponibilite", "trafic", "infrastructure", "logs"];
const PLAGES = ["1h", "3h", "6h", "24h", "7d"];

const lireStockage = (cle, defaut) => {
  try {
    return localStorage.getItem(cle) ?? defaut;
  } catch {
    return defaut;
  }
};
const ecrireStockage = (cle, valeur) => {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    /* stockage indisponible : sans importance */
  }
};

const etat = {
  plage: PLAGES.includes(lireStockage("guichet-plage", "1h")) ? lireStockage("guichet-plage", "1h") : "1h",
  vue: "disponibilite",
  donnees: null,
  logs: null,
  filtresLogs: { application: "", niveau: "tous", recherche: "" },
  recherchePods: "",
  enCours: new Set(),
};

// ---------- Formatage ----------

const esc = (valeur) =>
  String(valeur ?? "").replace(/[&<>"']/g, (caractere) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[caractere]);

const nombreFr = (valeur, decimales = 0) =>
  Number(valeur).toLocaleString("fr-FR", { minimumFractionDigits: decimales, maximumFractionDigits: decimales });

function fmtSli(valeur) {
  if (typeof valeur !== "number" || !Number.isFinite(valeur)) return "—";
  return `${nombreFr(valeur * 100, 3)} %`;
}

function fmtMinutes(minutes) {
  if (typeof minutes !== "number" || !Number.isFinite(minutes)) return "—";
  const total = Math.max(0, Math.round(minutes * 60));
  const heures = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (heures > 0) return `${heures} h ${String(mins).padStart(2, "0")} min`;
  if (mins > 0) return `${mins} min ${String(secs).padStart(2, "0")} s`;
  return `${secs} s`;
}

function fmtJours(jours) {
  if (typeof jours !== "number" || !Number.isFinite(jours)) return "—";
  if (jours < 1 / 24) return "< 1 h";
  if (jours < 1) return `${Math.round(jours * 24)} h`;
  return `${nombreFr(jours, 1)} j`;
}

function fmtOctets(octets) {
  if (typeof octets !== "number" || !Number.isFinite(octets)) return "—";
  if (octets >= 1024 ** 3) return `${nombreFr(octets / 1024 ** 3, 2)} Go`;
  if (octets >= 1024 ** 2) return `${nombreFr(octets / 1024 ** 2, octets >= 100 * 1024 ** 2 ? 0 : 1)} Mo`;
  if (octets >= 1024) return `${nombreFr(octets / 1024, 0)} Ko`;
  return `${nombreFr(octets, 0)} o`;
}

function fmtAge(iso) {
  if (!iso) return "—";
  const date = new Date(iso).getTime();
  if (!Number.isFinite(date)) return "—";
  const secondes = Math.max(0, Math.floor((Date.now() - date) / 1000));
  if (secondes < 60) return `${secondes} s`;
  const minutes = Math.floor(secondes / 60);
  if (minutes < 60) return `${minutes} min`;
  const heures = Math.floor(minutes / 60);
  if (heures < 24) return `${heures} h ${minutes % 60} min`;
  const jours = Math.floor(heures / 24);
  return `${jours} j ${heures % 24} h`;
}

const pad2 = (n) => String(n).padStart(2, "0");

function fmtHeure(ms, avecSecondes = false) {
  const d = new Date(ms);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}${avecSecondes ? `:${pad2(d.getSeconds())}` : ""}`;
}

function fmtAxeTemps(ms, span) {
  const d = new Date(ms);
  if (span > 36 * 3600 * 1000) return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}h`;
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function fmtDateHeure(ms, span) {
  const d = new Date(ms);
  if (span > 36 * 3600 * 1000) return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} à ${fmtHeure(ms, true)}`;
  return fmtHeure(ms, true);
}

function fmtValeur(valeur, unite) {
  switch (unite) {
    case "pourcent":
      return `${nombreFr(valeur, valeur < 10 ? 1 : 0)} %`;
    case "secondes":
      if (valeur === 0) return "0 s";
      if (valeur < 1) return `${nombreFr(valeur * 1000, valeur < 0.01 ? 1 : 0)} ms`;
      return `${nombreFr(valeur, 2)} s`;
    case "parMinute":
      return `${nombreFr(valeur, valeur < 10 ? 1 : 0)} /min`;
    case "coeurs":
      return `${nombreFr(valeur, 3)} c`;
    case "mio":
      return `${nombreFr(valeur, 0)} Mo`;
    default:
      return nombreFr(valeur, Math.abs(valeur) < 10 && valeur % 1 !== 0 ? 1 : 0);
  }
}

function fmtAxe(valeur, unite) {
  switch (unite) {
    case "pourcent":
      return `${nombreFr(valeur, valeur < 10 && valeur % 1 !== 0 ? 1 : 0)} %`;
    case "secondes":
      if (valeur === 0) return "0";
      return valeur < 1 ? `${nombreFr(valeur * 1000, 0)} ms` : `${nombreFr(valeur, 1)} s`;
    case "coeurs":
      return nombreFr(valeur, valeur < 1 ? 2 : 1);
    case "mio":
      return nombreFr(valeur, 0);
    default:
      return nombreFr(valeur, valeur < 10 && valeur % 1 !== 0 ? 1 : 0);
  }
}

// ---------- Graphiques SVG ----------

function echelleMax(max) {
  if (!Number.isFinite(max) || max <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const normalise = max / magnitude;
  const facteur = normalise <= 1 ? 1 : normalise <= 2 ? 2 : normalise <= 2.5 ? 2.5 : normalise <= 5 ? 5 : 10;
  return facteur * magnitude * 1.06;
}

function dessinerGraphique(hote, graphique, domaine) {
  if (!hote) return;
  const series = (graphique?.series ?? []).filter((serie) => Array.isArray(serie.points) && serie.points.length);
  if (!series.length) {
    hote.innerHTML = `<div class="vide">${esc(graphique?.message ?? "Aucune donnée sur la période.")}</div>`;
    return;
  }

  const type = graphique.type === "barres" ? "barres" : "ligne";
  const unite = graphique.unite ?? "nombre";
  const L = 620;
  const H = 250;
  const marge = { haut: 16, droite: 16, bas: 30, gauche: 58 };
  const larg = L - marge.gauche - marge.droite;
  const haut = H - marge.haut - marge.bas;
  const xMin = domaine?.debut ?? Math.min(...series.flatMap((s) => s.points.map((p) => p[0])));
  let xMax = domaine?.fin ?? Math.max(...series.flatMap((s) => s.points.map((p) => p[0])));
  if (!(xMax > xMin)) xMax = xMin + 1000;
  const x = (temps) => marge.gauche + ((temps - xMin) / (xMax - xMin)) * larg;
  const couleurs = series.map((serie, index) => couleurSerie(serie.nom, index));
  let contenu = "";
  let tempsReference = [];
  let barres = [];

  const dessinerAxes = (yMax) => {
    let trace = "";
    for (let i = 0; i <= 4; i++) {
      const valeur = (yMax * i) / 4;
      const yy = marge.haut + haut - (valeur / yMax) * haut;
      trace += `<line x1="${marge.gauche}" y1="${yy.toFixed(2)}" x2="${L - marge.droite}" y2="${yy.toFixed(2)}" class="grille"/>`;
      trace += `<text x="${marge.gauche - 8}" y="${(yy + 4).toFixed(2)}" text-anchor="end" class="axe">${esc(fmtAxe(valeur, unite))}</text>`;
    }
    for (let i = 0; i <= 4; i++) {
      const temps = xMin + ((xMax - xMin) * i) / 4;
      const xx = x(temps);
      const ancre = i === 0 ? "start" : i === 4 ? "end" : "middle";
      trace += `<text x="${xx.toFixed(2)}" y="${H - 8}" text-anchor="${ancre}" class="axe">${esc(fmtAxeTemps(temps, xMax - xMin))}</text>`;
    }
    return trace;
  };

  if (type === "ligne") {
    let max = 0;
    for (const serie of series) for (const [, valeur] of serie.points) if (valeur > max) max = valeur;
    const yMax = echelleMax(max);
    const y = (valeur) => marge.haut + haut - (Math.max(0, Math.min(valeur, yMax)) / yMax) * haut;
    contenu += dessinerAxes(yMax);
    series.forEach((serie, index) => {
      const points = [...serie.points].sort((a, b) => a[0] - b[0]);
      if (points.length === 1) {
        contenu += `<circle cx="${x(points[0][0]).toFixed(2)}" cy="${y(points[0][1]).toFixed(2)}" r="3.5" fill="${couleurs[index]}"/>`;
      } else {
        const chemin = points.map(([temps, valeur], i) => `${i === 0 ? "M" : "L"}${x(temps).toFixed(2)},${y(valeur).toFixed(2)}`).join(" ");
        contenu += `<path d="${chemin}" fill="none" stroke="${couleurs[index]}" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>`;
      }
    });
    tempsReference = [...new Set(series.flatMap((serie) => serie.points.map((p) => p[0])))].sort((a, b) => a - b);
  } else {
    const dict = new Map();
    for (const serie of series) {
      for (const [temps, valeur] of serie.points) {
        if (!(valeur > 0)) continue;
        const cle = Math.round(temps / 1000);
        if (!dict.has(cle)) dict.set(cle, new Map());
        const valeurs = dict.get(cle);
        valeurs.set(serie.nom, (valeurs.get(serie.nom) ?? 0) + valeur);
      }
    }
    const temps = [...dict.keys()].sort((a, b) => a - b).map((cle) => cle * 1000);
    if (!temps.length) {
      hote.innerHTML = '<div class="vide">Aucune donnée sur la période.</div>';
      return;
    }
    barres = temps.filter((t) => t >= xMin && t <= xMax).map((t) => ({ temps: t, valeurs: dict.get(Math.round(t / 1000)) ?? new Map() }));
    if (!barres.length) {
      hote.innerHTML = '<div class="vide">Aucune donnée sur la période.</div>';
      return;
    }
    const pas = barres.length > 1 ? Math.abs(barres[1].temps - barres[0].temps) : Math.max(1, (xMax - xMin) / 12);
    let max = 0;
    for (const barre of barres) {
      let total = 0;
      for (const valeur of barre.valeurs.values()) total += valeur;
      if (total > max) max = total;
    }
    const yMax = echelleMax(max);
    const y = (valeur) => marge.haut + haut - (Math.max(0, Math.min(valeur, yMax)) / yMax) * haut;
    contenu += dessinerAxes(yMax);
    const largeurBarre = Math.max(1.4, (larg / barres.length) * 0.62);
    const pasTemps = (xMax - xMin) / Math.max(barres.length, 1);
    for (const barre of barres) {
      const centre = Math.min(L - marge.droite - largeurBarre / 2, Math.max(marge.gauche + largeurBarre / 2, x(barre.temps + pasTemps / 2)));
      barre.centre = centre;
      let cumul = 0;
      series.forEach((serie, index) => {
        const valeur = barre.valeurs.get(serie.nom) ?? 0;
        if (!(valeur > 0)) return;
        const yBas = y(cumul);
        cumul += valeur;
        const yHaut = y(cumul);
        contenu += `<rect x="${(centre - largeurBarre / 2).toFixed(2)}" y="${yHaut.toFixed(2)}" width="${largeurBarre.toFixed(2)}" height="${Math.max(0.6, yBas - yHaut).toFixed(2)}" fill="${couleurs[index]}" rx="1.5"/>`;
      });
    }
    tempsReference = barres.map((barre) => barre.temps + pasTemps / 2);
  }

  const legende = series
    .map((serie, index) => `<span class="legende-item"><i style="background:${couleurs[index]}"></i>${esc(serie.nom)}</span>`)
    .join("");
  hote.innerHTML = `
    <div class="graphique-boite">
      <svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${esc(graphique.titre ?? "Graphique")}">
        <line class="guide" x1="0" y1="${marge.haut}" x2="0" y2="${marge.haut + haut}" hidden/>
        ${contenu}
      </svg>
      <div class="infobulle" hidden></div>
    </div>
    <div class="legende">${legende}</div>`;

  const boite = hote.querySelector(".graphique-boite");
  const svg = boite.querySelector("svg");
  const bulle = boite.querySelector(".infobulle");
  const guide = svg.querySelector(".guide");

  const cacher = () => {
    bulle.hidden = true;
    guide.setAttribute("hidden", "");
  };

  svg.addEventListener("pointermove", (evenement) => {
    const rect = svg.getBoundingClientRect();
    if (!rect.width) return;
    const sx = ((evenement.clientX - rect.left) / rect.width) * L;
    const sy = ((evenement.clientY - rect.top) / rect.height) * H;
    if (sx < marge.gauche || sx > L - marge.droite || sy < marge.haut || sy > marge.haut + haut + 8) {
      cacher();
      return;
    }
    const tempsCible = xMin + ((sx - marge.gauche) / larg) * (xMax - xMin);
    let plusProche = tempsReference[0];
    let indiceBarre = 0;
    let distanceMin = Infinity;
    tempsReference.forEach((temps, index) => {
      const distance = Math.abs(temps - tempsCible);
      if (distance < distanceMin) {
        distanceMin = distance;
        plusProche = temps;
        indiceBarre = index;
      }
    });
    if (distanceMin > (xMax - xMin) * 0.08) {
      cacher();
      return;
    }

    const lignes = [];
    if (type === "ligne") {
      series.forEach((serie, index) => {
        let meilleure = null;
        let dMin = Infinity;
        for (const [temps, valeur] of serie.points) {
          const d = Math.abs(temps - plusProche);
          if (d < dMin) {
            dMin = d;
            meilleure = valeur;
          }
        }
        if (meilleure !== null && dMin <= (xMax - xMin) * 0.06 + 1000) {
          lignes.push({ couleur: couleurs[index], nom: serie.nom, valeur: fmtValeur(meilleure, unite) });
        }
      });
    } else {
      const barre = barres[indiceBarre];
      if (barre) {
        series.forEach((serie, index) => {
          const valeur = barre.valeurs.get(serie.nom);
          if (valeur) lignes.push({ couleur: couleurs[index], nom: serie.nom, valeur: fmtValeur(valeur, unite) });
        });
      }
    }
    if (!lignes.length) {
      cacher();
      return;
    }
    const positionGuide = type === "ligne" ? x(plusProche) : barres[indiceBarre]?.centre ?? x(plusProche);
    guide.setAttribute("x1", positionGuide.toFixed(2));
    guide.setAttribute("x2", positionGuide.toFixed(2));
    guide.removeAttribute("hidden");

    bulle.innerHTML =
      `<div class="bulle-temps">${esc(fmtDateHeure(plusProche, xMax - xMin))}</div>` +
      lignes
        .map((ligne) => `<div class="bulle-ligne"><i style="background:${ligne.couleur}"></i><span>${esc(ligne.nom)}</span><b>${esc(ligne.valeur)}</b></div>`)
        .join("");
    bulle.hidden = false;
    const rectBoite = boite.getBoundingClientRect();
    const positionX = evenement.clientX - rectBoite.left;
    let gauche = positionX + 16;
    if (gauche + bulle.offsetWidth > boite.clientWidth - 4) gauche = positionX - bulle.offsetWidth - 16;
    bulle.style.left = `${Math.max(4, gauche)}px`;
    bulle.style.top = `${Math.max(4, evenement.clientY - rectBoite.top - 10)}px`;
  });
  svg.addEventListener("pointerleave", cacher);
}

// ---------- Petits composants ----------

function couleurSerie(nom, index) {
  return COULEURS_FIXES[nom] ?? PALETTE[index % PALETTE.length];
}

const ETATS_CONNUS = {
  Running: "ok",
  Healthy: "ok",
  Ready: "ok",
  Pending: "attente",
  ContainerCreating: "attente",
  Terminating: "attente",
  PodInitializing: "attente",
  Succeeded: "neutre",
  Created: "neutre",
  Inconnu: "neutre",
};

function puce(etatBrut) {
  const texte = String(etatBrut ?? "Inconnu");
  const classe = ETATS_CONNUS[texte] ?? (/running|healthy|ready/i.test(texte) ? "ok" : /exit|fail|error|kill|backoff|evicted|unhealthy|dead|notready/i.test(texte) ? "erreur" : "neutre");
  return `<span class="puce ${classe}"><i></i>${esc(texte)}</span>`;
}

function jauge(pourcent) {
  if (typeof pourcent !== "number" || !Number.isFinite(pourcent)) return '<span class="attenue">—</span>';
  const classe = pourcent >= 90 ? "erreur" : pourcent >= 75 ? "attention" : "ok";
  return `<span class="jauge ${classe}"><span class="jauge-piste"><span style="width:${Math.min(100, Math.max(0, pourcent)).toFixed(1)}%"></span></span><span class="jauge-val">${nombreFr(pourcent, 0)} %</span></span>`;
}

const classeBurn = (valeur) => (valeur == null ? "neutre" : valeur < 1 ? "ok" : valeur <= 6 ? "attention" : "erreur");

function burn(libelle, valeur) {
  const texte = typeof valeur === "number" && Number.isFinite(valeur) ? `${nombreFr(valeur, valeur < 10 ? 1 : 0)}×` : "—";
  return `<span class="burn ${classeBurn(valeur)}"><span>${esc(libelle)}</span><b>${texte}</b></span>`;
}

function chiffreSli(valeur) {
  if (typeof valeur !== "number" || !Number.isFinite(valeur)) return "—";
  const [entier, decimales] = nombreFr(valeur * 100, 3).split(",");
  return `${entier}<span class="decimales">,${decimales}</span><span class="unite">%</span>`;
}

// Ruban : une case par pas de temps, verte si le service a répondu toute la case, rouge sinon.
function ruban(points, periode, pas, libelle) {
  const debut = periode.debut;
  const nombre = Math.max(1, Math.min(241, Math.floor((periode.fin - debut) / pas) + 1));
  const cases = new Array(nombre).fill(null);
  for (const [temps, valeur] of points ?? []) {
    const indice = Math.round((temps - debut) / pas);
    if (indice >= 0 && indice < nombre) cases[indice] = cases[indice] === 0 ? 0 : valeur;
  }
  const largeur = 100 / nombre;
  const rects = cases
    .map((valeur, i) => {
      const classe = valeur == null ? "r-vide" : valeur >= 1 ? "r-ok" : "r-ko";
      const heure = fmtDateHeure(debut + i * pas, periode.fin - debut);
      const titre = valeur == null ? "pas de mesure" : valeur >= 1 ? "en marche" : "coupure";
      return `<rect class="${classe}" x="${(i * largeur).toFixed(3)}" y="0" width="${Math.max(0.1, largeur - 0.25).toFixed(3)}" height="10" rx="0.4"><title>${esc(heure)} · ${titre}</title></rect>`;
    })
    .join("");
  return `<svg class="ruban" viewBox="0 0 100 10" preserveAspectRatio="none" role="img" aria-label="${esc(libelle)}">${rects}</svg>`;
}

// ---------- Vue Disponibilité ----------

function etatService(id, d) {
  const statut = d.slo?.services?.[id]?.statut;
  const controle = d.controles?.services?.[id] ?? {};
  if (etat.enCours.has(id)) return { classe: "attente", texte: "…" };
  if (controle.coupe && statut === 1) return { classe: "attente", texte: "Arrêt en cours" };
  if (controle.coupe) return { classe: "erreur", texte: "Coupé" };
  if (statut === 0 && controle.voulus > 0) return { classe: "attente", texte: "Démarrage" };
  if (statut === 0) return { classe: "erreur", texte: "Ne répond pas" };
  if (statut === 1) return { classe: "ok", texte: "En marche" };
  return { classe: "neutre", texte: "Inconnu" };
}

function phraseEtat(d) {
  const enPanne = d.servicesConnus.filter((service) => d.slo?.services?.[service.id]?.statut === 0);
  if (!enPanne.length) return { classe: "ok", texte: "Tous les services répondent." };
  const noms = enPanne.map((service) => service.nom);
  const liste = noms.length === 1 ? noms[0] : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
  return {
    classe: "erreur",
    texte: `${liste} ${noms.length > 1 ? "ne répondent" : "ne répond"} plus : la plateforme est indisponible et consomme son budget d'erreur.`,
  };
}

function traitsBudget(budget, budgetMinutes) {
  const total = Math.ceil(budgetMinutes);
  const consomme = budget?.consommeMinutes ?? 0;
  let traits = "";
  for (let i = 0; i < total; i++) {
    const classe = consomme >= i + 1 ? "t-use" : consomme > i ? "t-partiel" : "";
    traits += `<i class="${classe}"></i>`;
  }
  return `<div class="traits${budget?.depassementMinutes > 0 ? " depasse" : ""}" aria-hidden="true">${traits}</div>`;
}

function rendreDisponibilite(d) {
  const hote = document.getElementById("contenu-slo");
  const slo = d.slo;
  if (!slo) {
    const message = d.avertissements?.find((texte) => texte.startsWith("SLO")) ?? "Mesures SLO indisponibles.";
    hote.innerHTML = `<p class="vide">${esc(message)}</p>`;
    return;
  }

  const g = slo.global;
  const sli30 = g?.sli?.["30d"];
  const budget = g?.budget;
  const phrase = phraseEtat(d);
  const classeChiffre = sli30 == null ? "neutre" : g.sloRespecte ? "ok" : "erreur";
  const periode = d.periode;
  const pas = d.ruban?.pas ?? 30000;

  const budgetTexte = !budget
    ? "en attente des premières mesures"
    : budget.depassementMinutes > 0
      ? `<b class="texte-erreur">dépassé de ${esc(fmtMinutes(budget.depassementMinutes))}</b>`
      : `<b>${esc(fmtMinutes(budget.restantMinutes))}</b> restantes sur ${esc(fmtMinutes(slo.budgetMinutes))}`;

  const lignesServices = d.servicesConnus
    .map((service) => {
      const entree = slo.services?.[service.id] ?? {};
      const controle = d.controles?.services?.[service.id] ?? {};
      const etatSrv = etatService(service.id, d);
      const enMarche = !controle.coupe;
      const pct = entree.budget ? Math.min(100, entree.budget.pourcentageUtilise) : 0;
      const bloque = etat.enCours.has(service.id) || Boolean(controle.erreur);
      return `<div class="service ${etatSrv.classe}">
        <div class="srv-nom">
          <span class="point ${etatSrv.classe}" aria-hidden="true"></span>
          <div><strong>${esc(service.nom)}</strong><small>${esc(etatSrv.texte)} · ${esc(service.role)}</small></div>
        </div>
        <div class="srv-ruban">${ruban(d.ruban?.services?.[service.id], periode, pas, `Disponibilité de ${service.nom}`)}</div>
        <div class="srv-chiffre"><strong>${esc(fmtSli(entree.sli?.["30d"]))}</strong><small>SLI 30 j</small></div>
        <div class="srv-budget" title="Budget d'erreur consommé">
          <span class="mini-barre ${pct >= 100 ? "erreur" : pct >= 75 ? "attention" : "ok"}"><span style="width:${pct.toFixed(1)}%"></span></span>
          <small>${entree.budget ? `${esc(fmtMinutes(entree.budget.consommeMinutes))} utilisées` : "—"}</small>
        </div>
        <button type="button" class="interrupteur" role="switch" aria-checked="${enMarche}" data-service="${esc(service.id)}"
          ${bloque ? "disabled" : ""} title="${esc(controle.erreur ? `Commande indisponible : ${controle.erreur}` : enMarche ? `Couper ${service.nom}` : `Rétablir ${service.nom}`)}">
          <span class="piste"><span class="curseur"></span></span>
          <span class="sr-only">${enMarche ? "Couper" : "Rétablir"} ${esc(service.nom)}</span>
        </button>
      </div>`;
    })
    .join("");

  const journal = d.controles?.journal ?? [];
  const nomService = (id) => d.servicesConnus.find((service) => service.id === id)?.nom ?? id;
  const journalHtml = journal.length
    ? `<ol class="journal">${journal
        .slice(0, 6)
        .map(
          (entree) => `<li><time>${esc(fmtHeure(entree.temps, true))}</time><span>${entree.action === "couper" ? "Coupure" : "Remise en service"} · ${esc(nomService(entree.service))}</span>${
            entree.resultat === "ok" ? "" : `<em class="texte-erreur">${esc(entree.resultat)}</em>`
          }</li>`,
        )
        .join("")}</ol>`
    : '<p class="attenue petit">Aucune coupure depuis le démarrage du tableau de bord.</p>';

  hote.innerHTML = `
    <div class="etat ${phrase.classe}"><i></i>${esc(phrase.texte)}</div>

    <div class="hero">
      <div class="hero-sli">
        <span class="etiquette">Disponibilité de la plateforme · 30 jours glissants</span>
        <span class="chiffre ${classeChiffre}">${chiffreSli(sli30)}</span>
        <span class="sous">${g.couvertureJours != null && g.couvertureJours < 30 ? `Mesuré sur ${esc(fmtJours(g.couvertureJours))}` : "Sur 30 jours"} · objectif ${esc(nombreFr(slo.objectif * 100, 1))} %
          · SLO ${sli30 == null ? "en attente" : g.sloRespecte ? "atteint" : "manqué"}
          · SLA ${sli30 == null ? "en attente" : g.slaRespecte ? "respecté" : "non respecté"}</span>
      </div>
      <div class="hero-budget">
        <span class="etiquette">Budget d'erreur · ${budgetTexte}</span>
        ${traitsBudget(budget, slo.budgetMinutes)}
        <span class="sous">Un trait = une minute de coupure autorisée sur 30 jours.</span>
      </div>
      <div class="hero-burn">
        <span class="etiquette">Burn rate</span>
        <div class="burns">${burn("1 h", g.burn?.["1h"])}${burn("6 h", g.burn?.["6h"])}${burn("24 h", g.burn?.["24h"])}</div>
        <span class="sous">1× épuise le budget en 30 j.</span>
      </div>
    </div>

    <div class="bloc-ruban">
      ${ruban(d.ruban?.plateforme, periode, pas, "Disponibilité de la plateforme")}
      <div class="ruban-axe"><span>${esc(fmtAxeTemps(periode.debut, periode.fin - periode.debut))}</span><span>maintenant</span></div>
    </div>

    <div class="titre-bloc"><h2>Services</h2><span class="attenue petit">L'interrupteur coupe ou rétablit le service pour tester le SLO.</span></div>
    <div class="services">${lignesServices}</div>

    <div class="pied-dispo">
      <div>
        <h3>Journal</h3>
        ${journalHtml}
      </div>
      <details class="explication">
        <summary>SLI, SLO, SLA : comment c'est calculé</summary>
        <dl>
          <dt>SLI</dt><dd>La mesure. Toutes les 30 s, Prometheus note 1 si le service répond, 0 sinon. Le SLI est la moyenne sur la fenêtre.</dd>
          <dt>SLO</dt><dd>L'objectif interne : 99,9 % sur 30 jours glissants, par service et pour la plateforme (tous les services en même temps).</dd>
          <dt>SLA</dt><dd>L'engagement envers les clients, ici le même seuil : respecté tant que les coupures cumulées sur 30 jours restent dans le budget.</dd>
          <dt>Budget</dt><dd>Les 0,1 % restants : ${esc(fmtMinutes(slo.budgetMinutes))} de coupure autorisée sur 30 jours. Tant que l'historique est plus court que 30 jours, le SLI baisse vite (4 min sur 5 h = 98,7 %) : c'est le budget qui dit si l'objectif tient.</dd>
          <dt>Burn rate</dt><dd>La vitesse à laquelle le budget fond. Pendant une coupure, il monte très haut.</dd>
        </dl>
        <p class="attenue petit">Valeurs brutes : <code>/api/slo</code>. Une période où le cluster est éteint n'est pas comptée.</p>
      </details>
    </div>`;
}

// ---------- Vue Trafic ----------

function rendreTrafic(d) {
  const hote = document.getElementById("contenu-services");
  const services = d.services ?? {};
  if (services.erreur) {
    hote.innerHTML = `<p class="vide">${esc(services.erreur)}</p>`;
    return;
  }
  const k = services.kpis ?? {};
  const valeur = (v) => (v == null ? "—" : nombreFr(v, 0));
  const kpis = [
    { label: "Requêtes servies", valeur: valeur(k.requetesPeriode) },
    { label: "Réservations confirmées", valeur: valeur(k.reservationsConfirmees) },
    { label: "En attente de paiement", valeur: valeur(k.reservationsAttente) },
    { label: "Pages en erreur", valeur: valeur(k.pagesErreur), alerte: k.pagesErreur > 0 },
    { label: "Emails en échec", valeur: valeur(k.emailsEchec), alerte: k.emailsEchec > 0 },
  ];
  hote.innerHTML = `
    <div class="kpis">${kpis
      .map((kpi) => `<div class="kpi${kpi.alerte ? " alerte" : ""}"><strong>${esc(kpi.valeur)}</strong><span>${esc(kpi.label)}</span></div>`)
      .join("")}</div>
    <div class="grille-graphiques">
      <article class="carte"><h3>Requêtes par minute</h3><div class="graphique" data-graph="requetes"></div></article>
      <article class="carte"><h3>Temps de réponse p95</h3><div class="graphique" data-graph="reponses"></div></article>
      <article class="carte"><h3>Réservations par statut</h3><div class="graphique" data-graph="reservations"></div></article>
      <article class="carte"><h3>Emails par minute</h3><div class="graphique" data-graph="emails"></div></article>
    </div>`;
  for (const [cle, graphique] of Object.entries(services.graphiques ?? {})) {
    const cible = hote.querySelector(`[data-graph="${cle}"]`);
    if (cible) dessinerGraphique(cible, graphique, d.periode);
  }
}

// ---------- Vue Infrastructure ----------

function rendreServeurs(d) {
  const hote = document.getElementById("contenu-serveurs");
  const noeuds = d.noeuds ?? {};
  if (d.mode !== "kubernetes") {
    hote.innerHTML = '<p class="vide">Mode Docker local : pas de nœuds de cluster. Les conteneurs sont listés plus bas.</p>';
    return;
  }
  if (noeuds.erreur || !noeuds.noeuds?.length) {
    hote.innerHTML = `<p class="vide">${esc(noeuds.erreur ?? "Aucun nœud trouvé.")}</p>`;
    return;
  }
  hote.innerHTML = `
    <div class="titre-bloc"><h2>Serveurs</h2></div>
    <div class="noeuds">${noeuds.noeuds
      .map(
        (n) => `<article class="carte noeud">
          <header><strong>${esc(n.nom)}</strong>${puce(n.statut)}</header>
          <p class="attenue petit">${esc(n.role)} · <code>${esc(n.ip)}</code> · ${n.coeurs == null ? "—" : nombreFr(n.coeurs, 0)} cœurs · ${esc(fmtOctets(n.memoireTotale))}</p>
          <dl class="mesures">
            <dt>CPU</dt><dd>${jauge(n.cpuPourcent)}</dd>
            <dt>Mémoire</dt><dd>${jauge(n.memoirePourcent)}</dd>
            <dt>Disque</dt><dd>${jauge(n.disquePourcent)}</dd>
          </dl>
        </article>`,
      )
      .join("")}</div>
    <div class="grille-graphiques trois">
      <article class="carte"><h3>CPU</h3><div class="graphique" data-graph="cpu"></div></article>
      <article class="carte"><h3>Mémoire</h3><div class="graphique" data-graph="memoire"></div></article>
      <article class="carte"><h3>Disque</h3><div class="graphique" data-graph="disque"></div></article>
    </div>`;
  for (const cle of ["cpu", "memoire", "disque"]) {
    const cible = hote.querySelector(`[data-graph="${cle}"]`);
    if (cible && noeuds.graphiques?.[cle]) dessinerGraphique(cible, noeuds.graphiques[cle], d.periode);
  }
}

function rendrePods(d) {
  const hote = document.getElementById("contenu-pods");
  const pods = d.pods ?? {};
  const modeDocker = pods.mode === "docker";
  document.getElementById("titre-pods").textContent = modeDocker ? "Conteneurs" : "Pods";
  if (pods.erreur && !(pods.pods ?? []).length) {
    hote.innerHTML = `<p class="vide">${esc(pods.erreur)}</p>`;
    return;
  }
  hote.innerHTML = `<div id="zone-tableau-pods"></div>${
    modeDocker
      ? ""
      : `<div class="grille-graphiques">
          <article class="carte"><h3>CPU par pod</h3><div class="graphique" data-graph="cpu"></div></article>
          <article class="carte"><h3>Mémoire par pod</h3><div class="graphique" data-graph="memoire"></div></article>
        </div>`
  }`;
  rendreTableauPods();
  if (!modeDocker) {
    for (const cle of ["cpu", "memoire"]) {
      const cible = hote.querySelector(`[data-graph="${cle}"]`);
      if (cible && pods.graphiques?.[cle]) dessinerGraphique(cible, pods.graphiques[cle], d.periode);
    }
  }
}

function rendreTableauPods() {
  const zone = document.getElementById("zone-tableau-pods");
  const pods = etat.donnees?.pods;
  if (!zone || !pods) return;
  const terme = etat.recherchePods.trim().toLowerCase();
  const liste = (pods.pods ?? []).filter(
    (pod) => !terme || `${pod.namespace} ${pod.nom} ${pod.etat} ${pod.noeud} ${(pod.images ?? []).join(" ")}`.toLowerCase().includes(terme),
  );
  if (!liste.length) {
    zone.innerHTML = `<p class="vide">${terme ? "Aucun pod ne correspond au filtre." : "Aucun pod trouvé."}</p>`;
    return;
  }
  const lignes = liste
    .map(
      (pod) => `<tr>
        <td><strong title="${esc((pod.images ?? []).join(", "))}">${esc(pod.nom)}</strong><small>${esc(pod.namespace)}</small></td>
        <td>${puce(pod.etat)}</td>
        <td class="nombre${pod.redemarrages > 0 ? " texte-erreur" : ""}">${pod.redemarrages}</td>
        <td>${esc(pod.noeud)}</td>
        <td>${pod.cree ? esc(fmtAge(pod.cree)) : "—"}</td>
        <td class="nombre">${pod.cpu == null ? "—" : `${nombreFr(pod.cpu, 3)}`}</td>
        <td class="nombre">${esc(fmtOctets(pod.memoire))}</td>
        <td>${jauge(pod.partLimite == null ? null : pod.partLimite * 100)}</td>
      </tr>`,
    )
    .join("");
  zone.innerHTML = `
    <div class="carte defilant">
      <table class="tableau">
        <thead><tr><th>${pods.mode === "docker" ? "Conteneur" : "Pod"}</th><th>État</th><th class="nombre">Redém.</th><th>Nœud</th><th>Âge</th><th class="nombre">CPU (cœurs)</th><th class="nombre">Mémoire</th><th>% limite</th></tr></thead>
        <tbody>${lignes}</tbody>
      </table>
    </div>
    <p class="attenue petit">${liste.length} sur ${(pods.pods ?? []).length}</p>`;
}

// ---------- Vue Logs ----------

function majOptionsApplications(applications) {
  const select = document.getElementById("filtre-app");
  const signature = applications.join("|");
  if (select.dataset.signature !== signature) {
    select.innerHTML =
      '<option value="">Toutes les applications</option>' + applications.map((app) => `<option value="${esc(app)}">${esc(app)}</option>`).join("");
    select.dataset.signature = signature;
  }
  if (etat.filtresLogs.application && !applications.includes(etat.filtresLogs.application)) etat.filtresLogs.application = "";
  select.value = etat.filtresLogs.application;
}

function ligneLog(ligne) {
  const niveau = ["error", "critical", "fatal", "warn", "info", "debug"].includes(ligne.niveau) ? ligne.niveau : "info";
  const date = new Date(ligne.temps);
  const prefixe = etat.plage === "7d" ? `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)} ` : "";
  return `<div class="ligne-log ${niveau}">
    <time>${esc(prefixe + date.toLocaleTimeString("fr-FR", { hour12: false }))}</time>
    <span class="app" style="--c:${COULEURS_FIXES[ligne.application] ?? "#8a8f98"}">${esc(ligne.application)}</span>
    <span class="message">${esc(ligne.message)}</span>
  </div>`;
}

function rendreLogs() {
  const hote = document.getElementById("contenu-logs");
  const logs = etat.logs;
  if (!logs) {
    hote.innerHTML = '<p class="vide">Chargement…</p>';
    return;
  }
  if (logs.erreur) {
    hote.innerHTML = `<p class="vide">${esc(logs.erreur)}</p>`;
    return;
  }
  majOptionsApplications(logs.applications ?? []);
  const lignes = logs.lignes ?? [];
  hote.innerHTML = `
    <article class="carte"><div class="graphique" data-graph="logs"></div></article>
    <div class="carte liste-logs">${lignes.length ? lignes.map(ligneLog).join("") : '<p class="vide">Aucune ligne pour ces filtres.</p>'}</div>
    <p class="attenue petit">${lignes.length} ligne${lignes.length > 1 ? "s" : ""}${lignes.length >= 200 ? " (limite de 200)" : ""}</p>`;
  const cible = hote.querySelector('[data-graph="logs"]');
  if (cible) dessinerGraphique(cible, logs.graphique, { debut: logs.periode?.debut, fin: logs.periode?.fin });
}

// ---------- Chargement ----------

let numeroChargement = 0;
let minuterie = null;
let dernierChargement = 0;

async function chargerLogsJson() {
  const parametres = new URLSearchParams({ plage: etat.plage, ...etat.filtresLogs });
  const reponse = await fetch(`/api/logs?${parametres}`);
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  return reponse.json();
}

const logsEnErreur = (erreur) => ({
  erreur: `Loki indisponible (${erreur.message})`,
  applications: [],
  lignes: [],
  graphique: { series: [], unite: "nombre", type: "barres" },
  periode: { debut: 0, fin: 0 },
});

function rendreAlertes(d) {
  const zone = document.getElementById("alertes");
  const messages = [...(d.avertissements ?? []), ...(etat.logs?.erreur ? [`Logs : ${etat.logs.erreur}`] : [])];
  zone.hidden = !messages.length;
  zone.innerHTML = messages.map((message) => `<div>${esc(message)}</div>`).join("");
}

function rendreTout() {
  const d = etat.donnees;
  if (!d) return;
  const statut = d.slo?.global?.statut;
  document.getElementById("point-global").className = `marque-point ${statut === 1 ? "ok" : statut === 0 ? "erreur" : "neutre"}`;
  rendreDisponibilite(d);
  rendreTrafic(d);
  rendreServeurs(d);
  rendrePods(d);
  rendreLogs();
  rendreAlertes(d);
}

// Rafraîchit plus vite pendant un test de coupure, pour voir le SLI bouger.
function delaiSuivant() {
  const d = etat.donnees;
  const agite =
    etat.enCours.size > 0 ||
    Object.values(d?.controles?.services ?? {}).some((controle) => controle.coupe) ||
    d?.slo?.global?.statut === 0;
  return agite ? 10000 : 30000;
}

function planifier() {
  clearTimeout(minuterie);
  minuterie = setTimeout(() => (document.hidden ? planifier() : charger()), delaiSuivant());
}

async function charger() {
  const monNumero = ++numeroChargement;
  try {
    const [donnees, logs] = await Promise.all([
      fetch(`/api/donnees?plage=${encodeURIComponent(etat.plage)}`).then((reponse) => {
        if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
        return reponse.json();
      }),
      chargerLogsJson().catch(logsEnErreur),
    ]);
    if (monNumero !== numeroChargement) return;
    etat.donnees = donnees;
    etat.logs = logs;
    dernierChargement = Date.now();
    rendreTout();
    majHorloge();
  } catch (erreur) {
    if (monNumero !== numeroChargement) return;
    const zone = document.getElementById("alertes");
    zone.hidden = false;
    zone.innerHTML = `<div>Tableau de bord injoignable : ${esc(erreur.message)}</div>`;
  } finally {
    if (monNumero === numeroChargement) planifier();
  }
}

function majHorloge() {
  const texte = document.getElementById("maj");
  if (!dernierChargement) return;
  const secondes = Math.round((Date.now() - dernierChargement) / 1000);
  texte.textContent = secondes < 5 ? "à l'instant" : `il y a ${secondes} s`;
}

async function rafraichirLogs() {
  etat.logs = await chargerLogsJson().catch(logsEnErreur);
  rendreLogs();
  if (etat.donnees) rendreAlertes(etat.donnees);
}

function toast(message, classe = "") {
  const zone = document.getElementById("toast");
  zone.className = `toast ${classe}`;
  zone.textContent = message;
  zone.hidden = false;
  clearTimeout(toast.minuterie);
  toast.minuterie = setTimeout(() => (zone.hidden = true), 6000);
}

async function basculer(id) {
  const d = etat.donnees;
  const service = d?.servicesConnus.find((s) => s.id === id);
  if (!service || etat.enCours.has(id)) return;
  const action = d.controles?.services?.[id]?.coupe ? "retablir" : "couper";
  etat.enCours.add(id);
  rendreDisponibilite(d);
  try {
    const reponse = await fetch(`/api/services/${id}/${action}`, { method: "POST", headers: { "X-Guichet": "1" } });
    const corps = await reponse.json().catch(() => ({}));
    if (!reponse.ok) throw new Error(corps.erreur ?? `HTTP ${reponse.status}`);
    toast(
      action === "couper"
        ? `Service ${service.nom} coupé. Prometheus le verra au prochain relevé (30 s au plus).`
        : `Service ${service.nom} relancé. Il compte à nouveau dès qu'il répond.`,
      action === "couper" ? "erreur" : "ok",
    );
  } catch (erreur) {
    toast(`${service.nom} : ${erreur.message}`, "erreur");
  } finally {
    etat.enCours.delete(id);
    charger();
  }
}

// ---------- Navigation ----------

function afficherVue() {
  const demandee = location.hash.replace("#", "");
  etat.vue = VUES.includes(demandee) ? demandee : "disponibilite";
  document.querySelectorAll(".vue").forEach((section) => (section.hidden = section.dataset.vue !== etat.vue));
  document.querySelectorAll(".onglets a").forEach((lien) => lien.setAttribute("aria-current", lien.dataset.vue === etat.vue ? "page" : "false"));
}

function majBoutonsPlage() {
  document.querySelectorAll("#plages button").forEach((bouton) => bouton.setAttribute("aria-pressed", String(bouton.dataset.plage === etat.plage)));
}

function brancherEvenements() {
  window.addEventListener("hashchange", afficherVue);

  document.querySelectorAll("#plages button").forEach((bouton) =>
    bouton.addEventListener("click", () => {
      if (etat.plage === bouton.dataset.plage) return;
      etat.plage = bouton.dataset.plage;
      ecrireStockage("guichet-plage", etat.plage);
      majBoutonsPlage();
      charger();
    }),
  );

  document.getElementById("rafraichir").addEventListener("click", () => charger());

  document.getElementById("contenu-slo").addEventListener("click", (evenement) => {
    const bouton = evenement.target.closest(".interrupteur");
    if (bouton && !bouton.disabled) basculer(bouton.dataset.service);
  });

  document.getElementById("recherche-pods").addEventListener("input", (evenement) => {
    etat.recherchePods = evenement.target.value;
    rendreTableauPods();
  });

  document.getElementById("filtre-app").addEventListener("change", (evenement) => {
    etat.filtresLogs.application = evenement.target.value;
    rafraichirLogs();
  });
  document.getElementById("filtre-niveau").addEventListener("change", (evenement) => {
    etat.filtresLogs.niveau = evenement.target.value;
    rafraichirLogs();
  });

  let minuterieRecherche;
  document.getElementById("recherche-logs").addEventListener("input", (evenement) => {
    etat.filtresLogs.recherche = evenement.target.value;
    clearTimeout(minuterieRecherche);
    minuterieRecherche = setTimeout(rafraichirLogs, 350);
  });
}

brancherEvenements();
afficherVue();
majBoutonsPlage();
charger();
setInterval(majHorloge, 1000);
