// Interface du tableau de bord Guichet. Aucune dépendance : SVG dessiné à la main.

const COULEURS_FIXES = {
  front: "#d9b45a",
  catalogue: "#6f9ee8",
  reservation: "#d98a5f",
  notification: "#5fbf8a",
  master1: "#6f9ee8",
  worker1: "#d98a5f",
  worker2: "#5fbf8a",
  CONFIRMEE: "#6f9ee8",
  EN_ATTENTE: "#d98a5f",
  ANNULEE: "#5fbf8a",
  envoye: "#6f9ee8",
  echec: "#e06c75",
  error: "#e06c75",
  fatal: "#e06c75",
  critical: "#b48ead",
  warn: "#d9a441",
  info: "#6f9ee8",
  debug: "#7b7f88",
  unknown: "#5f636c",
};
const PALETTE = ["#6f9ee8", "#d98a5f", "#5fbf8a", "#d9b45a", "#b48ead", "#d97f9a", "#5fb8c4", "#c9a06f", "#9bc47a", "#c79bc4"];

const etat = {
  plage: "3h",
  donnees: null,
  logs: null,
  filtresLogs: { application: "", niveau: "tous", recherche: "" },
  recherchePods: "",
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

// ---------- Petits composants HTML ----------

function couleurSerie(nom, index) {
  if (COULEURS_FIXES[nom]) return COULEURS_FIXES[nom];
  return PALETTE[index % PALETTE.length];
}

const ETATS_CONNUS = {
  Running: "ok",
  Healthy: "ok",
  Ready: "ok",
  Pending: "attente",
  ContainerCreating: "attente",
  Terminating: "attente",
  PodInitializing: "attente",
  NotReady: "erreur",
  Failed: "erreur",
  Error: "erreur",
  Evicted: "erreur",
  CrashLoopBackOff: "erreur",
  ImagePullBackOff: "erreur",
  ErrImagePull: "erreur",
  Unhealthy: "erreur",
  Exited: "erreur",
  Dead: "erreur",
  OOMKilled: "erreur",
  Succeeded: "neutre",
  Created: "neutre",
  Inconnu: "neutre",
};

function badgeEtat(etatBrut) {
  const etatTexte = String(etatBrut ?? "Inconnu");
  const classe = ETATS_CONNUS[etatTexte] ?? (/running|healthy|ready/i.test(etatTexte) ? "ok" : /exit|fail|error|kill|backoff/i.test(etatTexte) ? "erreur" : "neutre");
  return `<span class="badge ${classe}">${esc(etatTexte)}</span>`;
}

function badgeSlo(entree) {
  if (!entree || entree.sli?.["30d"] == null) return '<span class="badge neutre">SLO en attente</span>';
  return entree.sloRespecte ? '<span class="badge ok">SLO atteint</span>' : '<span class="badge erreur">SLO manqué</span>';
}

function badgeSla(entree) {
  if (!entree || entree.sli?.["30d"] == null) return '<span class="badge neutre">SLA en attente</span>';
  return entree.slaRespecte ? '<span class="badge ok">SLA respecté</span>' : '<span class="badge erreur">SLA non respecté</span>';
}

function barreBudget(entree) {
  if (!entree?.budget) return "";
  const pct = entree.budget.pourcentageUtilise;
  const classe = pct < 75 ? "ok" : pct < 100 ? "attention" : "erreur";
  const largeur = Math.min(100, Math.max(0, pct));
  return `<div class="barre-budget ${classe}" role="progressbar" aria-valuenow="${Math.round(largeur)}" aria-valuemin="0" aria-valuemax="100" aria-label="Budget d'erreur consommé"><span style="width:${largeur.toFixed(1)}%"></span></div>`;
}

function pastilleBurn(libelle, valeur) {
  if (typeof valeur !== "number" || !Number.isFinite(valeur)) {
    return `<span class="burn neutre"><span>${esc(libelle)}</span><strong>—</strong></span>`;
  }
  const classe = valeur < 1 ? "ok" : valeur <= 6 ? "attention" : "erreur";
  return `<span class="burn ${classe}" title="1× = budget consommé en 30 jours ; au-delà, le budget part trop vite"><span>${esc(libelle)}</span><strong>${nombreFr(valeur, 2)}×</strong></span>`;
}

function celluleJauge(pourcent) {
  if (typeof pourcent !== "number" || !Number.isFinite(pourcent)) return '<span class="attenue">—</span>';
  const classe = pourcent >= 90 ? "erreur" : pourcent >= 75 ? "attention" : "ok";
  const largeur = Math.min(100, Math.max(0, pourcent));
  return `<div class="cellule-jauge"><div class="jauge ${classe}"><span style="width:${largeur.toFixed(1)}%"></span></div><span class="jauge-val">${nombreFr(pourcent, 1)} %</span></div>`;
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

// ---------- Section SLO ----------

function rendreSlo(donnees) {
  const hote = document.getElementById("contenu-slo");
  const slo = donnees.slo;
  if (!slo) {
    const message = donnees.avertissements?.find((avertissement) => avertissement.startsWith("SLO")) ?? "Mesures SLO indisponibles.";
    hote.innerHTML = `<div class="panneau"><div class="vide">${esc(message)}</div></div>`;
    return;
  }

  const global = slo.global;
  const sli30 = global?.sli?.["30d"];
  const enAttente = sli30 == null;
  const budget = global?.budget;

  const globalHtml = `
    <div class="panneau slo-global">
      <div class="slo-global-tete">
        <div>
          <h3>Disponibilité de la plateforme</h3>
          <p class="aide">Tous les services doivent répondre en même temps.</p>
        </div>
        <div class="slo-badges">${badgeSlo(global)}${badgeSla(global)}</div>
      </div>
      ${
        enAttente
          ? '<div class="vide">Les mesures SLO arrivent dès que Prometheus a évalué ses règles d\'enregistrement (quelques secondes).</div>'
          : `
      <div class="slo-global-corps">
        <div class="slo-grand">
          <span class="slo-valeur">${esc(fmtSli(sli30))}</span>
          <span class="slo-legende">SLI sur 30 jours glissants · objectif ${esc(fmtSli(slo.objectif))}</span>
        </div>
        <div class="slo-budget">
          <div class="slo-budget-titre"><span>Budget d'erreur consommé</span><strong>${esc(fmtMinutes(budget.consommeMinutes))} sur ${esc(fmtMinutes(slo.budgetMinutes))}</strong></div>
          ${barreBudget(global)}
          <div class="slo-budget-detail">${
            budget.depassementMinutes > 0
              ? `Budget dépassé de ${esc(fmtMinutes(budget.depassementMinutes))}`
              : `${esc(fmtMinutes(budget.restantMinutes))} restants · ${esc(nombreFr(budget.pourcentageUtilise, 1))} % consommé`
          }</div>
        </div>
        <div class="slo-burn">
          <span class="mini-titre">Burn rate</span>
          <div class="burn-valeurs">${pastilleBurn("1 h", global.burn?.["1h"])}${pastilleBurn("6 h", global.burn?.["6h"])}${pastilleBurn("24 h", global.burn?.["24h"])}</div>
        </div>
      </div>
      <div class="slo-global-pied">
        <span>${global.servicesEnMarche}/${global.totalServices} services en marche</span>
        <span>SLI 24 h : ${esc(fmtSli(global.sli["24h"]))}</span>
        <span>SLI 7 j : ${esc(fmtSli(global.sli["7j"]))}</span>
        <span>Historique mesuré : ${esc(fmtJours(global.couvertureJours))} sur 30 j</span>
      </div>`
      }
    </div>`;

  const lignes = donnees.servicesConnus
    .map((service) => {
      const entree = slo.services[service.id] ?? {};
      const sli = entree.sli?.["30d"];
      const statut =
        entree.statut === 1
          ? '<span class="badge ok">En marche</span>'
          : entree.statut === 0
            ? '<span class="badge erreur">Arrêté</span>'
            : '<span class="badge neutre">Inconnu</span>';
      const budgetCell = entree.budget
        ? `<div class="cellule-budget">${barreBudget(entree)}<span>${esc(fmtMinutes(entree.budget.consommeMinutes))} / ${esc(fmtMinutes(slo.budgetMinutes))}</span></div>`
        : '<span class="attenue">—</span>';
      const burnCell = `<div class="cellule-burn">${pastilleBurn("1 h", entree.burn?.["1h"])}${pastilleBurn("6 h", entree.burn?.["6h"])}${pastilleBurn("24 h", entree.burn?.["24h"])}</div>`;
      return `<tr>
        <td><div class="cellule-nom"><strong>${esc(service.nom)}</strong><small>${esc(service.role)}</small></div></td>
        <td>${statut}</td>
        <td class="valeur-forte">${sli == null ? '<span class="attenue">—</span>' : esc(fmtSli(sli))}</td>
        <td>${esc(fmtSli(entree.sli?.["24h"]))}</td>
        <td>${esc(fmtSli(entree.sli?.["7j"]))}</td>
        <td>${budgetCell}</td>
        <td>${burnCell}</td>
        <td><div class="cellule-statut">${badgeSlo(entree)}${badgeSla(entree)}</div></td>
      </tr>`;
    })
    .join("");

  const tableau = `
    <div class="panneau tableau-defilant">
      <table class="tableau tableau-slo">
        <thead><tr><th>Service</th><th>État</th><th>SLI 30 j</th><th>24 h</th><th>7 j</th><th>Budget d'erreur</th><th>Burn rate</th><th>SLO / SLA</th></tr></thead>
        <tbody>${lignes}</tbody>
      </table>
    </div>`;

  const note = `
    <details class="note-slo">
      <summary>Comment sont calculés le SLI, le SLO, le SLA et le budget ?</summary>
      <div class="note-slo-corps">
        <p><strong>SLI</strong> — Prometheus interroge chaque service toutes les 30 s (1 = en marche, 0 = arrêté). Le SLI est la part de sondes réussies sur la fenêtre.</p>
        <p><strong>SLO</strong> — 99,9 % sur 30 jours glissants, par service et pour la plateforme (tous les services en marche en même temps).</p>
        <p><strong>Budget d'erreur</strong> — 0,1 % de 30 jours = ${esc(fmtMinutes(slo.budgetMinutes))} de coupure autorisée (44 min 38 s sur un mois de 31 jours).</p>
        <p><strong>SLA</strong> — engagement de 99,9 % : respecté tant que le SLI 30 jours reste au-dessus de 99,9 %.</p>
        <p><strong>Burn rate</strong> — vitesse de consommation du budget : 1× l'épuise en 30 jours ; au-delà, il part trop vite.</p>
        <p>Une période sans données (cluster éteint) n'est pas comptée. Valeurs brutes : <code>/api/slo</code>.</p>
      </div>
    </details>`;

  hote.innerHTML = `${globalHtml}${tableau}${note}`;
}

// ---------- Section Services ----------

function rendreServices(donnees) {
  const hote = document.getElementById("contenu-services");
  const services = donnees.services ?? {};
  const kpis = services.kpis ?? {};
  const global = donnees.slo?.global;
  const enMarche = global?.servicesEnMarche;
  const totalServices = global?.totalServices ?? donnees.servicesConnus?.length ?? 4;

  const cartesKpi = [
    { label: "Services en marche", valeur: enMarche == null ? "—" : `${enMarche}/${totalServices}`, classe: enMarche === totalServices ? "ok" : "erreur" },
    { label: "Réservations confirmées", valeur: kpis.reservationsConfirmees == null ? "—" : nombreFr(kpis.reservationsConfirmees, 0) },
    { label: "En attente de paiement", valeur: kpis.reservationsAttente == null ? "—" : nombreFr(kpis.reservationsAttente, 0) },
    { label: "Emails en échec", valeur: kpis.emailsEchec == null ? "—" : nombreFr(kpis.emailsEchec, 0), classe: kpis.emailsEchec > 0 ? "erreur" : "ok" },
    { label: "Pages en erreur", valeur: kpis.pagesErreur == null ? "—" : nombreFr(kpis.pagesErreur, 0), classe: kpis.pagesErreur > 0 ? "erreur" : "ok", sous: `sur ${donnees.plage}` },
    { label: "Requêtes servies", valeur: kpis.requetesPeriode == null ? "—" : nombreFr(kpis.requetesPeriode, 0), sous: `sur ${donnees.plage}` },
  ];

  if (services.erreur) {
    hote.innerHTML = `<div class="panneau"><div class="vide">${esc(services.erreur)}</div></div>`;
    return;
  }

  hote.innerHTML = `
    <div class="grille-kpi">
      ${cartesKpi
        .map(
          (kpi) => `<div class="kpi ${kpi.classe ?? ""}">
            <span class="kpi-label">${esc(kpi.label)}</span>
            <strong class="kpi-valeur">${esc(String(kpi.valeur))}</strong>
            ${kpi.sous ? `<span class="kpi-sous">${esc(kpi.sous)}</span>` : ""}
          </div>`,
        )
        .join("")}
    </div>
    <div class="grille-graphiques">
      <article class="panneau"><h3>Requêtes par minute</h3><p class="aide">Hors fichiers statiques et sondes.</p><div class="graphique" data-graph="requetes"></div></article>
      <article class="panneau"><h3>Temps de réponse (p95)</h3><p class="aide">95 % des réponses sont plus rapides.</p><div class="graphique" data-graph="reponses"></div></article>
      <article class="panneau"><h3>Réservations par statut</h3><p class="aide">Enregistrées dans la base.</p><div class="graphique" data-graph="reservations"></div></article>
      <article class="panneau"><h3>Emails par minute</h3><p class="aide">Confirmations, rappels et annulations.</p><div class="graphique" data-graph="emails"></div></article>
    </div>`;

  const graphiques = services.graphiques ?? {};
  for (const [cle, graphique] of Object.entries(graphiques)) {
    const cible = hote.querySelector(`[data-graph="${cle}"]`);
    if (cible) dessinerGraphique(cible, graphique, donnees.periode);
  }
}

// ---------- Section Serveurs ----------

function rendreServeurs(donnees) {
  const hote = document.getElementById("contenu-serveurs");
  const noeuds = donnees.noeuds ?? {};

  if (donnees.mode !== "kubernetes") {
    hote.innerHTML = '<div class="panneau"><div class="vide">Mode Docker local : les nœuds du cluster ne sont pas visibles ici. Les conteneurs sont dans la section Pods.</div></div>';
    return;
  }
  if (noeuds.erreur || !noeuds.noeuds?.length) {
    hote.innerHTML = `<div class="panneau"><div class="vide">${esc(noeuds.erreur ?? "Aucun nœud trouvé.")}</div></div>`;
    return;
  }

  const lignes = noeuds.noeuds
    .map(
      (noeud) => `<tr>
        <td><div class="cellule-nom"><strong>${esc(noeud.nom)}</strong><small>${esc(noeud.role)}</small></div></td>
        <td>${badgeEtat(noeud.statut)}</td>
        <td><code>${esc(noeud.ip)}</code></td>
        <td>${esc(noeud.version)}</td>
        <td>${noeud.coeurs == null ? "—" : nombreFr(noeud.coeurs, 0)}</td>
        <td>${esc(fmtOctets(noeud.memoireTotale))}</td>
        <td>${celluleJauge(noeud.cpuPourcent)}</td>
        <td>${celluleJauge(noeud.memoirePourcent)}</td>
        <td>${celluleJauge(noeud.disquePourcent)}</td>
      </tr>`,
    )
    .join("");

  hote.innerHTML = `
    <div class="panneau tableau-defilant">
      <table class="tableau">
        <thead><tr><th>Nœud</th><th>État</th><th>IP</th><th>Version</th><th>Cœurs</th><th>RAM</th><th>CPU</th><th>Mémoire</th><th>Disque</th></tr></thead>
        <tbody>${lignes}</tbody>
      </table>
    </div>
    <div class="grille-graphiques trois">
      <article class="panneau"><h3>Processeur par nœud</h3><p class="aide">Part des cœurs utilisés.</p><div class="graphique" data-graph="cpu"></div></article>
      <article class="panneau"><h3>Mémoire par nœud</h3><p class="aide">Mémoire utilisée par rapport à la RAM totale.</p><div class="graphique" data-graph="memoire"></div></article>
      <article class="panneau"><h3>Disque par nœud</h3><p class="aide">Espace utilisé sur le disque.</p><div class="graphique" data-graph="disque"></div></article>
    </div>`;

  for (const cle of ["cpu", "memoire", "disque"]) {
    const cible = hote.querySelector(`[data-graph="${cle}"]`);
    if (cible && noeuds.graphiques?.[cle]) dessinerGraphique(cible, noeuds.graphiques[cle], donnees.periode);
  }
}

// ---------- Section Pods ----------

function rendrePods(donnees) {
  const hote = document.getElementById("contenu-pods");
  const pods = donnees.pods ?? {};
  const modeDocker = pods.mode === "docker";
  document.getElementById("titre-pods").textContent = modeDocker ? "Conteneurs Docker" : "Pods";
  document.getElementById("aide-pods").textContent = modeDocker
    ? "Conteneurs du projet dans Docker Compose."
    : "État, redémarrages et consommation de chaque pod du cluster.";

  if (pods.erreur && !(pods.pods ?? []).length) {
    hote.innerHTML = `<div class="panneau"><div class="vide">${esc(pods.erreur)}</div></div>`;
    return;
  }

  hote.innerHTML = `
    <div id="zone-tableau-pods"></div>
    ${
      modeDocker
        ? ""
        : `<div class="grille-graphiques">
      <article class="panneau"><h3>CPU par pod (Guichet)</h3><p class="aide">Cœurs utilisés par les pods des services Guichet.</p><div class="graphique" data-graph="cpu"></div></article>
      <article class="panneau"><h3>Mémoire par pod (Guichet)</h3><p class="aide">Mémoire de travail des pods des services Guichet.</p><div class="graphique" data-graph="memoire"></div></article>
    </div>`
    }`;

  rendreTableauPods();

  if (!modeDocker) {
    for (const cle of ["cpu", "memoire"]) {
      const cible = hote.querySelector(`[data-graph="${cle}"]`);
      if (cible && pods.graphiques?.[cle]) dessinerGraphique(cible, pods.graphiques[cle], donnees.periode);
    }
  }
}

function rendreTableauPods() {
  const zone = document.getElementById("zone-tableau-pods");
  const donnees = etat.donnees;
  if (!zone || !donnees?.pods) return;
  const pods = donnees.pods;
  const modeDocker = pods.mode === "docker";
  const terme = etat.recherchePods.trim().toLowerCase();
  const liste = (pods.pods ?? []).filter(
    (pod) => !terme || `${pod.namespace} ${pod.nom} ${pod.etat} ${pod.noeud} ${(pod.images ?? []).join(" ")}`.toLowerCase().includes(terme),
  );

  if (!liste.length) {
    zone.innerHTML = `<div class="panneau"><div class="vide">${esc(pods.erreur ?? (terme ? "Aucun pod ne correspond au filtre." : "Aucun pod trouvé."))}</div></div>`;
    return;
  }

  const lignes = modeDocker
    ? liste
        .map(
          (pod) => `<tr>
            <td><div class="cellule-nom"><strong title="${esc((pod.images ?? []).join(", "))}">${esc(pod.nom)}</strong><small>${esc(pod.namespace)}</small></div></td>
            <td>${badgeEtat(pod.etat)}</td>
            <td><code>${esc((pod.images ?? [])[0] ?? "—")}</code></td>
            <td>${pod.cree ? esc(fmtAge(pod.cree)) : "—"}</td>
            <td>${pod.cpu == null ? "—" : `${nombreFr(pod.cpu, 3)} c`}</td>
            <td>${esc(fmtOctets(pod.memoire))}</td>
            <td>${celluleJauge(pod.partLimite == null ? null : pod.partLimite * 100)}</td>
          </tr>`,
        )
        .join("")
    : liste
        .map(
          (pod) => `<tr>
            <td><div class="cellule-nom"><strong title="${esc((pod.images ?? []).join(", "))}">${esc(pod.nom)}</strong><small>${esc(pod.namespace)}</small></div></td>
            <td>${badgeEtat(pod.etat)}</td>
            <td>${esc(pod.pret)}</td>
            <td class="${pod.redemarrages > 0 ? "texte-erreur" : ""}">${pod.redemarrages}</td>
            <td>${esc(pod.noeud)}</td>
            <td><code>${esc(pod.ip)}</code></td>
            <td>${pod.cree ? esc(fmtAge(pod.cree)) : "—"}</td>
            <td>${pod.cpu == null ? "—" : `${nombreFr(pod.cpu, 3)} c`}</td>
            <td>${esc(fmtOctets(pod.memoire))}</td>
            <td>${celluleJauge(pod.partLimite == null ? null : pod.partLimite * 100)}</td>
          </tr>`,
        )
        .join("");

  const entetes = modeDocker
    ? "<th>Conteneur</th><th>État</th><th>Image</th><th>Démarré depuis</th><th>CPU</th><th>Mémoire</th><th>% limite</th>"
    : "<th>Pod</th><th>État</th><th>Prêt</th><th>Redémarrages</th><th>Nœud</th><th>IP</th><th>Âge</th><th>CPU</th><th>Mémoire</th><th>% limite</th>";

  zone.innerHTML = `
    <p class="compteur">${liste.length} ${modeDocker ? "conteneur" : "pod"}${liste.length > 1 ? "s" : ""}${terme ? ` sur ${(pods.pods ?? []).length}` : ""}</p>
    <div class="panneau tableau-defilant">
      <table class="tableau">
        <thead><tr>${entetes}</tr></thead>
        <tbody>${lignes}</tbody>
      </table>
    </div>`;
}

// ---------- Section Logs ----------

function majOptionsApplications(applications) {
  const select = document.getElementById("filtre-app");
  if (!select) return;
  const signature = applications.join("|");
  if (select.dataset.signature !== signature) {
    select.innerHTML = '<option value="">Toutes</option>' + applications.map((app) => `<option value="${esc(app)}">${esc(app)}</option>`).join("");
    select.dataset.signature = signature;
  }
  const actuelle = etat.filtresLogs.application;
  if (actuelle && !applications.includes(actuelle)) etat.filtresLogs.application = "";
  select.value = etat.filtresLogs.application;
}

function ligneLog(ligne) {
  const niveau = ["error", "critical", "fatal", "warn", "info", "debug"].includes(ligne.niveau) ? ligne.niveau : "info";
  const date = new Date(ligne.temps);
  const heure = date.toLocaleTimeString("fr-FR", { hour12: false });
  const prefixe = etat.plage === "7d" ? `${pad2(date.getDate())}/${pad2(date.getMonth() + 1)} ` : "";
  return `<div class="ligne-log">
    <time>${esc(prefixe + heure)}</time>
    <span class="etiquette-app" style="--couleur:${COULEURS_FIXES[ligne.application] ?? "#8a8a94"}">${esc(ligne.application)}</span>
    <span class="badge-niveau ${niveau}">${esc(ligne.niveau)}</span>
    <span class="message-log">${esc(ligne.message)}</span>
  </div>`;
}

function rendreLogs() {
  const hote = document.getElementById("contenu-logs");
  const logs = etat.logs;
  if (!logs) {
    hote.innerHTML = '<div class="panneau"><div class="vide">Chargement des logs…</div></div>';
    return;
  }
  if (logs.erreur) {
    hote.innerHTML = `<div class="panneau"><div class="vide">${esc(logs.erreur)}</div></div>`;
    return;
  }
  majOptionsApplications(logs.applications ?? []);

  const lignes = logs.lignes ?? [];
  hote.innerHTML = `
    <div class="grille-graphiques seul">
      <article class="panneau"><h3>Logs par niveau</h3><p class="aide">Lignes reçues par Loki sur la période.</p><div class="graphique" data-graph="logs"></div></article>
    </div>
    <div class="panneau panneau-logs">
      <div class="entete-liste">
        <h3>Dernières lignes</h3>
        <span class="compteur">${lignes.length} ligne${lignes.length > 1 ? "s" : ""}${lignes.length >= 200 ? " (limite de 200 atteinte)" : ""}</span>
      </div>
      <div class="liste-logs">
        ${lignes.length ? lignes.map(ligneLog).join("") : '<div class="vide">Aucune ligne pour ces filtres.</div>'}
      </div>
    </div>`;

  const cible = hote.querySelector('[data-graph="logs"]');
  if (cible) {
    dessinerGraphique(cible, logs.graphique, { debut: logs.periode?.debut, fin: logs.periode?.fin });
  }
}

// ---------- Chargement ----------

let numeroChargement = 0;

async function chargerLogsJson() {
  const parametres = new URLSearchParams({
    plage: etat.plage,
    application: etat.filtresLogs.application,
    niveau: etat.filtresLogs.niveau,
    recherche: etat.filtresLogs.recherche,
  });
  const reponse = await fetch(`/api/logs?${parametres.toString()}`);
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status}`);
  return reponse.json();
}

function rendreAlertes(donnees) {
  const zone = document.getElementById("alertes");
  const messages = [];
  if (donnees.avertissements?.length) messages.push(...donnees.avertissements);
  if (etat.logs?.erreur) messages.push(`Logs : ${etat.logs.erreur}`);
  if (!messages.length) {
    zone.hidden = true;
    zone.innerHTML = "";
    return;
  }
  zone.hidden = false;
  zone.innerHTML = messages.map((message) => `<div class="alerte">${esc(message)}</div>`).join("");
}

function rendreTout() {
  const donnees = etat.donnees;
  if (!donnees) return;
  rendreSlo(donnees);
  rendreServices(donnees);
  rendreServeurs(donnees);
  rendrePods(donnees);
  rendreLogs();
  rendreAlertes(donnees);
}

async function charger() {
  const monNumero = ++numeroChargement;
  const horloge = document.getElementById("maj");
  if (!etat.donnees) horloge.textContent = "Chargement…";
  try {
    const [donnees, logs] = await Promise.all([
      fetch(`/api/donnees?plage=${encodeURIComponent(etat.plage)}`).then((reponse) => {
        if (!reponse.ok) throw new Error(`Tableau de bord : HTTP ${reponse.status}`);
        return reponse.json();
      }),
      chargerLogsJson().catch((erreur) => ({
        erreur: `Loki indisponible (${erreur.message})`,
        applications: [],
        lignes: [],
        graphique: { series: [], unite: "nombre", type: "barres" },
        periode: { debut: 0, fin: 0 },
      })),
    ]);
    if (monNumero !== numeroChargement) return;
    etat.donnees = donnees;
    etat.logs = logs;
    rendreTout();
    horloge.textContent = `Mis à jour à ${new Date().toLocaleTimeString("fr-FR", { hour12: false })} · toutes les 30 s`;
  } catch (erreur) {
    if (monNumero !== numeroChargement) return;
    horloge.textContent = "Erreur de chargement";
    const zone = document.getElementById("alertes");
    zone.hidden = false;
    zone.innerHTML = `<div class="alerte erreur">Impossible de joindre le tableau de bord : ${esc(erreur.message)}</div>`;
  }
}

async function rafraichirLogs() {
  try {
    etat.logs = await chargerLogsJson();
  } catch (erreur) {
    etat.logs = {
      erreur: `Loki indisponible (${erreur.message})`,
      applications: [],
      lignes: [],
      graphique: { series: [], unite: "nombre", type: "barres" },
      periode: { debut: 0, fin: 0 },
    };
  }
  rendreLogs();
  if (etat.donnees) rendreAlertes(etat.donnees);
}

function majBoutonsPlage() {
  document.querySelectorAll("#plages button").forEach((bouton) => {
    const actif = bouton.dataset.plage === etat.plage;
    bouton.classList.toggle("actif", actif);
    bouton.setAttribute("aria-pressed", actif ? "true" : "false");
  });
}

function brancherEvenements() {
  document.querySelectorAll("#plages button").forEach((bouton) => {
    bouton.addEventListener("click", () => {
      if (etat.plage === bouton.dataset.plage) return;
      etat.plage = bouton.dataset.plage;
      majBoutonsPlage();
      charger();
    });
  });

  document.getElementById("rafraichir").addEventListener("click", () => charger());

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
majBoutonsPlage();
charger();
setInterval(() => {
  if (!document.hidden) charger();
}, 30000);
