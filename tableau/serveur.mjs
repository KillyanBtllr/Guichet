// Tableau de bord Guichet : lit Prometheus (métriques), Loki (logs),
// l'API Kubernetes (pods, nœuds) ou Docker (mode local sans Kubernetes).
// Peut aussi couper et rétablir les quatre services Guichet pour tester le SLO.
import { createServer, request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ICI = path.dirname(fileURLToPath(import.meta.url));
const DOSSIER_PUBLIC = path.join(ICI, "public");

const PORT = Number(process.env.PORT ?? 3000);
const PROMETHEUS = (process.env.PROMETHEUS_URL ?? "http://localhost:9090").replace(/\/+$/, "");
const LOKI = (process.env.LOKI_URL ?? "http://localhost:3100").replace(/\/+$/, "");
const EN_KUBERNETES = Boolean(process.env.KUBERNETES_SERVICE_HOST);
const SOCKET_DOCKER = process.env.DOCKER_SOCKET ?? "/var/run/docker.sock";
const JETON_K8S = "/var/run/secrets/kubernetes.io/serviceaccount/token";
const CA_K8S = "/var/run/secrets/kubernetes.io/serviceaccount/ca.crt";

// SLO : 99,9 % de disponibilité sur 30 jours glissants.
const OBJECTIF_SLO = 0.999;
const MINUTES_MOIS = 30 * 24 * 60; // 43 200 minutes
const BUDGET_MINUTES = (1 - OBJECTIF_SLO) * MINUTES_MOIS; // 43,2 min = 43 min 12 s
const INTERVALLE_REGLES = 30; // secondes entre deux points des règles d'enregistrement

const SERVICES = [
  { id: "front", nom: "Site public", role: "Next.js" },
  { id: "catalogue", nom: "Catalogue", role: "Spectacles et séances" },
  { id: "reservation", nom: "Réservation", role: "Places, paiement, billets" },
  { id: "notification", nom: "Notification", role: "Emails" },
];
const APPS = SERVICES.map((service) => service.id);

const PLAGES = {
  "1h": { duree: 3600, pas: 30, taux: "2m", lokiPas: 60, lokiSeau: "1m" },
  "3h": { duree: 10800, pas: 60, taux: "2m", lokiPas: 300, lokiSeau: "5m" },
  "6h": { duree: 21600, pas: 120, taux: "5m", lokiPas: 300, lokiSeau: "5m" },
  "12h": { duree: 43200, pas: 300, taux: "10m", lokiPas: 600, lokiSeau: "10m" },
  "24h": { duree: 86400, pas: 600, taux: "20m", lokiPas: 1800, lokiSeau: "30m" },
  "7d": { duree: 604800, pas: 3600, taux: "2h", lokiPas: 7200, lokiSeau: "2h" },
};

// ---------- Outils HTTP ----------

async function lireJson(url) {
  const reponse = await fetch(url, { signal: AbortSignal.timeout(10000) });
  const texte = await reponse.text();
  if (!reponse.ok) throw new Error(`HTTP ${reponse.status} : ${texte.slice(0, 200)}`);
  return JSON.parse(texte);
}

function requeteDocker(chemin) {
  return new Promise((resolve, reject) => {
    const requete = httpRequest(
      { socketPath: SOCKET_DOCKER, path: chemin, method: "GET", timeout: 10000 },
      (reponse) => {
        let corps = "";
        reponse.setEncoding("utf8");
        reponse.on("data", (morceau) => (corps += morceau));
        reponse.on("end", () => {
          if (reponse.statusCode >= 200 && reponse.statusCode < 300) {
            try {
              resolve(JSON.parse(corps));
            } catch (erreur) {
              reject(erreur);
            }
          } else {
            reject(new Error(`Docker HTTP ${reponse.statusCode}`));
          }
        });
      },
    );
    requete.on("timeout", () => requete.destroy(new Error("Docker : délai dépassé")));
    requete.on("error", reject);
    requete.end();
  });
}

async function kubernetesGet(chemin) {
  const jeton = (await readFile(JETON_K8S, "utf8")).trim();
  const ca = await readFile(CA_K8S);
  return new Promise((resolve, reject) => {
    const requete = httpsRequest(
      {
        host: "kubernetes.default.svc",
        port: 443,
        path: chemin,
        method: "GET",
        ca,
        timeout: 10000,
        headers: { Authorization: `Bearer ${jeton}`, Accept: "application/json" },
      },
      (reponse) => {
        let corps = "";
        reponse.setEncoding("utf8");
        reponse.on("data", (morceau) => (corps += morceau));
        reponse.on("end", () => {
          if (reponse.statusCode >= 200 && reponse.statusCode < 300) {
            try {
              resolve(JSON.parse(corps));
            } catch (erreur) {
              reject(erreur);
            }
          } else {
            reject(new Error(`Kubernetes HTTP ${reponse.statusCode} sur ${chemin}`));
          }
        });
      },
    );
    requete.on("timeout", () => requete.destroy(new Error("Kubernetes : délai dépassé")));
    requete.on("error", reject);
    requete.end();
  });
}

// ---------- Prometheus ----------

async function promInstant(expression) {
  const url = new URL(`${PROMETHEUS}/api/v1/query`);
  url.searchParams.set("query", expression);
  const reponse = await lireJson(url);
  if (reponse.status !== "success") throw new Error(reponse.error ?? "Requête Prometheus en échec");
  return reponse.data.result;
}

async function promPlage(expression, debut, fin, pas) {
  const url = new URL(`${PROMETHEUS}/api/v1/query_range`);
  url.searchParams.set("query", expression);
  url.searchParams.set("start", String(debut / 1000));
  url.searchParams.set("end", String(fin / 1000));
  url.searchParams.set("step", String(pas));
  const reponse = await lireJson(url);
  if (reponse.status !== "success") throw new Error(reponse.error ?? "Requête Prometheus en échec");
  return reponse.data.result;
}

function vecteur(resultat) {
  return resultat
    .map((element) => ({ labels: element.metric ?? {}, valeur: Number(element.value[1]) }))
    .filter((element) => Number.isFinite(element.valeur));
}

function mapParLabel(resultat, label) {
  const map = new Map();
  for (const element of vecteur(resultat)) map.set(element.labels[label], element.valeur);
  return map;
}

function seriesTemps(resultat, choisirNom) {
  return resultat
    .map((element) => ({
      nom: choisirNom(element.metric ?? {}),
      labels: element.metric ?? {},
      points: element.values
        .map(([temps, valeur]) => [Number(temps) * 1000, Number(valeur)])
        .filter(([, valeur]) => Number.isFinite(valeur)),
    }))
    .filter((serie) => serie.points.length > 0);
}

const nomApplication = (labels) => labels.application ?? "?";
const nomNoeud = (labels) => labels.noeud ?? "?";
const nomPod = (labels) => labels.pod ?? "?";
const nomPremierLabel = (labels) => Object.values(labels)[0] ?? "série";

// ---------- SLO, SLA, SLI ----------

// Minutes de coupure réellement mesurées : part d'échecs × durée mesurée (au plus 30 jours).
// Sans cela, 2 min de coupure sur 2 h d'historique compteraient comme 1 % de 30 jours, soit 7 h.
function calculerBudget(sli30, couvertureSecondes) {
  if (typeof sli30 !== "number" || !Number.isFinite(sli30)) return null;
  const indisponible = Math.max(0, 1 - sli30);
  const mesureMinutes = Number.isFinite(couvertureSecondes) ? Math.min(MINUTES_MOIS, couvertureSecondes / 60) : MINUTES_MOIS;
  const consommeMinutes = indisponible * mesureMinutes;
  return {
    consommeMinutes,
    restantMinutes: Math.max(0, BUDGET_MINUTES - consommeMinutes),
    depassementMinutes: Math.max(0, consommeMinutes - BUDGET_MINUTES),
    pourcentageUtilise: (consommeMinutes / BUDGET_MINUTES) * 100,
  };
}

const tauxConsommation = (sli) =>
  typeof sli === "number" && Number.isFinite(sli) ? (1 - sli) / (1 - OBJECTIF_SLO) : null;

async function calculerSlo() {
  const fenetres = ["1h", "6h", "24h", "7d", "30d"];
  const [statutBrut, ...resultats] = await Promise.all([
    promInstant('max by (application) (up{application=~".+"}) or 0 * max by (application) (last_over_time(up{application=~".+"}[35d]))'),
    ...fenetres.map((fenetre) => promInstant(`avg_over_time(guichet:service_en_marche[${fenetre}])`)),
    ...fenetres.map((fenetre) => promInstant(`avg_over_time(guichet:plateforme_en_marche[${fenetre}])`)),
    promInstant(`count_over_time(guichet:service_en_marche[30d]) * ${INTERVALLE_REGLES}`),
    promInstant(`count_over_time(guichet:plateforme_en_marche[30d]) * ${INTERVALLE_REGLES}`),
  ]);

  const statuts = mapParLabel(statutBrut, "application");
  const slisParService = {};
  const slisGlobal = {};
  fenetres.forEach((fenetre, index) => {
    slisParService[fenetre] = mapParLabel(resultats[index], "application");
    slisGlobal[fenetre] = vecteur(resultats[fenetres.length + index])[0]?.valeur ?? null;
  });
  const couverture = mapParLabel(resultats[fenetres.length * 2], "application");
  const couvertureGlobale = vecteur(resultats[fenetres.length * 2 + 1])[0]?.valeur ?? null;

  const construire = (sli, statut, couvertureSecondes) => {
    const valeurs = Object.fromEntries(fenetres.map((fenetre) => [fenetre, sli.get(fenetre) ?? null]));
    const sli30 = valeurs["30d"];
    const entree = {
      statut: statut ?? null,
      sli: valeurs,
      couvertureJours: Number.isFinite(couvertureSecondes) ? Math.min(30, couvertureSecondes / 86400) : null,
    };
    if (typeof sli30 === "number" && Number.isFinite(sli30)) {
      entree.budget = calculerBudget(sli30, couvertureSecondes);
      entree.burn = {
        "1h": tauxConsommation(valeurs["1h"]),
        "6h": tauxConsommation(valeurs["6h"]),
        "24h": tauxConsommation(valeurs["24h"]),
        "30d": tauxConsommation(sli30),
      };
      // Respecté tant que les coupures mesurées tiennent dans le budget de 30 jours. Sur 30 jours complets,
      // c'est exactement « SLI ≥ 99,9 % » ; avant, quelques minutes sur un historique court ne font pas échouer.
      entree.sloRespecte = entree.budget.consommeMinutes <= BUDGET_MINUTES;
      entree.slaRespecte = entree.sloRespecte;
    }
    return entree;
  };

  // Chaque service : une ligne par fenêtre, la valeur vient du vecteur (label application).
  const services = {};
  for (const service of SERVICES) {
    const sli = new Map(fenetres.map((fenetre) => [fenetre, slisParService[fenetre].get(service.id)]));
    services[service.id] = construire(sli, statuts.get(service.id), couverture.get(service.id));
  }
  const sliGlobalMap = new Map(fenetres.map((fenetre) => [fenetre, slisGlobal[fenetre]]));
  const tousEnMarche = APPS.every((app) => statuts.get(app) === 1);
  const global = construire(sliGlobalMap, tousEnMarche ? 1 : (APPS.some((app) => statuts.has(app)) ? 0 : null), couvertureGlobale);
  global.servicesEnMarche = APPS.filter((app) => statuts.get(app) === 1).length;
  global.totalServices = APPS.length;

  return {
    objectif: OBJECTIF_SLO,
    fenetreJours: 30,
    moisMinutes: MINUTES_MOIS,
    budgetMinutes: BUDGET_MINUTES,
    services,
    global,
  };
}

// ---------- Services Guichet (KPI et graphiques) ----------

async function calculerServices(plage, debut, fin) {
  const p = PLAGES[plage];
  const [reqJava, reqFront, p95Java, p95Front, resas, emails, reqTotalJava, reqTotalFront, confirmees, attente, echec, pagesErreur] =
    await Promise.all([
      promPlage(`60 * sum by (application) (rate(http_server_requests_seconds_count{uri!~"/actuator.*"}[${p.taux}]))`, debut, fin, p.pas),
      promPlage(`60 * sum by (application) (rate(guichet_front_requetes_secondes_count[${p.taux}]))`, debut, fin, p.pas),
      promPlage(`histogram_quantile(0.95, sum by (application, le) (rate(http_server_requests_seconds_bucket{uri!~"/actuator.*"}[${p.taux}])))`, debut, fin, p.pas),
      promPlage(`histogram_quantile(0.95, sum by (application, le) (rate(guichet_front_requetes_secondes_bucket[${p.taux}])))`, debut, fin, p.pas),
      promPlage("max by (statut) (guichet_reservations)", debut, fin, p.pas),
      promPlage(`60 * sum by (resultat) (rate(guichet_emails_total[${p.taux}]))`, debut, fin, p.pas),
      promInstant(`sum(increase(http_server_requests_seconds_count{uri!~"/actuator.*"}[${plage}]))`),
      promInstant(`sum(increase(guichet_front_requetes_secondes_count[${plage}]))`),
      promInstant('max(guichet_reservations{statut="CONFIRMEE"})'),
      promInstant('max(guichet_reservations{statut="EN_ATTENTE"})'),
      promInstant("max(guichet_emails_en_echec)"),
      promInstant(`round(sum(increase(guichet_front_erreurs_total[${plage}])))`),
    ]);

  // Les séries Prometheus de PromQL n'ont pas besoin de nom fixe.
  const requetes = { series: [...seriesTemps(reqJava, nomApplication), ...seriesTemps(reqFront, nomApplication)], unite: "parMinute", type: "ligne" };
  const reponses = { series: [...seriesTemps(p95Java, nomApplication), ...seriesTemps(p95Front, nomApplication)], unite: "secondes", type: "ligne" };
  const reservations = { series: seriesTemps(resas, nomPremierLabel), unite: "nombre", type: "ligne" };
  const courriels = { series: seriesTemps(emails, nomPremierLabel), unite: "parMinute", type: "barres" };

  const total = (resultat) => vecteur(resultat).reduce((somme, element) => somme + element.valeur, 0);

  return {
    kpis: {
      requetesPeriode: Math.round(total(reqTotalJava) + total(reqTotalFront)),
      reservationsConfirmees: Math.round(total(confirmees)),
      reservationsAttente: Math.round(total(attente)),
      emailsEchec: Math.round(total(echec)),
      pagesErreur: Math.round(total(pagesErreur)),
    },
    graphiques: { requetes, reponses, reservations, emails: courriels },
  };
}

// ---------- Nœuds (serveurs) ----------

async function listerNoeudsKubernetes() {
  const reponse = await kubernetesGet("/api/v1/nodes");
  return (reponse.items ?? []).map((noeud) => ({
    nom: noeud.metadata.name,
    statut: (noeud.status.conditions ?? []).find((condition) => condition.type === "Ready")?.status === "True" ? "Ready" : "NotReady",
    role: noeud.metadata.labels?.["node-role.kubernetes.io/control-plane"] !== undefined ? "control-plane" : "worker",
    ip: (noeud.status.addresses ?? []).find((adresse) => adresse.type === "InternalIP")?.address ?? "—",
    version: noeud.status.nodeInfo?.kubeletVersion ?? "—",
    systeme: noeud.status.nodeInfo?.osImage ?? "",
    cree: noeud.metadata.creationTimestamp,
  }));
}

async function calculerNoeuds(plage, debut, fin) {
  const p = PLAGES[plage];
  const [cpu, memoire, disque, coeurs, memoireTotale, cpuSerie, memoireSerie, disqueSerie, api] = await Promise.all([
    promInstant('max by (noeud) (rate(container_cpu_usage_seconds_total{id="/"}[2m])) / max by (noeud) (machine_cpu_cores)'),
    promInstant('max by (noeud) (container_memory_working_set_bytes{id="/"}) / max by (noeud) (machine_memory_bytes)'),
    promInstant('max by (noeud) (container_fs_usage_bytes{id="/"} / container_fs_limit_bytes{id="/"})'),
    promInstant("max by (noeud) (machine_cpu_cores)"),
    promInstant("max by (noeud) (machine_memory_bytes)"),
    promPlage(`100 * max by (noeud) (rate(container_cpu_usage_seconds_total{id="/"}[${p.taux}])) / max by (noeud) (machine_cpu_cores)`, debut, fin, p.pas),
    promPlage(`100 * max by (noeud) (container_memory_working_set_bytes{id="/"}) / max by (noeud) (machine_memory_bytes)`, debut, fin, p.pas),
    promPlage('100 * max by (noeud) (container_fs_usage_bytes{id="/"} / container_fs_limit_bytes{id="/"})', debut, fin, p.pas),
    EN_KUBERNETES ? listerNoeudsKubernetes() : Promise.resolve([]),
  ]);

  const mapCpu = mapParLabel(cpu, "noeud");
  const mapMemoire = mapParLabel(memoire, "noeud");
  const mapDisque = mapParLabel(disque, "noeud");
  const mapCoeurs = mapParLabel(coeurs, "noeud");
  const mapMemoireTotale = mapParLabel(memoireTotale, "noeud");
  const pourcent = (valeur) => (typeof valeur === "number" && Number.isFinite(valeur) ? valeur * 100 : null);

  const parNom = new Map(api.map((noeud) => [noeud.nom, noeud]));
  const noms = new Set([...parNom.keys(), ...mapCpu.keys(), ...mapMemoireTotale.keys()]);
  const noeuds = [...noms]
    .map((nom) => ({
      nom,
      statut: parNom.get(nom)?.statut ?? (mapCpu.has(nom) ? "Ready" : "Inconnu"),
      role: parNom.get(nom)?.role ?? "—",
      ip: parNom.get(nom)?.ip ?? "—",
      version: parNom.get(nom)?.version ?? "—",
      systeme: parNom.get(nom)?.systeme ?? "",
      cree: parNom.get(nom)?.cree ?? null,
      coeurs: mapCoeurs.get(nom) ?? null,
      memoireTotale: mapMemoireTotale.get(nom) ?? null,
      cpuPourcent: pourcent(mapCpu.get(nom)),
      memoirePourcent: pourcent(mapMemoire.get(nom)),
      disquePourcent: pourcent(mapDisque.get(nom)),
    }))
    .sort((a, b) => a.nom.localeCompare(b.nom));

  return {
    noeuds,
    graphiques: {
      cpu: { series: seriesTemps(cpuSerie, nomNoeud), unite: "pourcent", type: "ligne" },
      memoire: { series: seriesTemps(memoireSerie, nomNoeud), unite: "pourcent", type: "ligne" },
      disque: { series: seriesTemps(disqueSerie, nomNoeud), unite: "pourcent", type: "ligne" },
    },
  };
}

// ---------- Pods (Kubernetes) ou conteneurs (Docker local) ----------

async function podsKubernetes() {
  const [reponse, cpu, memoire, limite] = await Promise.all([
    kubernetesGet("/api/v1/pods"),
    promInstant('sum by (namespace, pod) (rate(container_cpu_usage_seconds_total{container!="",container!="POD",namespace!=""}[2m]))'),
    promInstant('sum by (namespace, pod) (container_memory_working_set_bytes{container!="",container!="POD",namespace!=""})'),
    promInstant('sum by (namespace, pod) (container_spec_memory_limit_bytes{container!="",container!="POD",namespace!=""})'),
  ]);
  const cle = (labels) => `${labels.namespace}/${labels.pod}`;
  const mapCpu = new Map();
  const mapMemoire = new Map();
  const mapLimite = new Map();
  for (const element of vecteur(cpu)) mapCpu.set(cle(element.labels), element.valeur);
  for (const element of vecteur(memoire)) mapMemoire.set(cle(element.labels), element.valeur);
  for (const element of vecteur(limite)) mapLimite.set(cle(element.labels), element.valeur);

  const pods = (reponse.items ?? []).map((pod) => {
    const statuts = pod.status.containerStatuses ?? [];
    const enAttente = statuts.find((statut) => statut.state?.waiting)?.state.waiting.reason;
    const terminaison = statuts.find((statut) => statut.state?.terminated && pod.status.phase !== "Succeeded")?.state.terminated.reason;
    const identifiant = `${pod.metadata.namespace}/${pod.metadata.name}`;
    const memoireOctets = mapMemoire.get(identifiant) ?? null;
    const limiteOctets = mapLimite.get(identifiant) ?? null;
    return {
      namespace: pod.metadata.namespace,
      nom: pod.metadata.name,
      etat: pod.metadata.deletionTimestamp ? "Terminating" : (enAttente ?? terminaison ?? pod.status.reason ?? pod.status.phase ?? "Inconnu"),
      pret: `${statuts.filter((statut) => statut.ready).length}/${pod.spec.containers?.length ?? statuts.length}`,
      redemarrages: statuts.reduce((somme, statut) => somme + (statut.restartCount ?? 0), 0),
      noeud: pod.spec.nodeName ?? "—",
      ip: pod.status.podIP ?? "—",
      cree: pod.metadata.creationTimestamp ?? null,
      cpu: mapCpu.get(identifiant) ?? null,
      memoire: memoireOctets,
      limite: limiteOctets,
      partLimite: memoireOctets !== null && limiteOctets ? memoireOctets / limiteOctets : null,
      images: (pod.spec.containers ?? []).map((conteneur) => conteneur.image).filter(Boolean),
    };
  });

  pods.sort((a, b) => {
    const prioritaire = (pod) => (pod.namespace.startsWith("guichet-") ? 0 : 1);
    return prioritaire(a) - prioritaire(b) || a.namespace.localeCompare(b.namespace) || a.nom.localeCompare(b.nom);
  });
  return pods;
}

async function conteneursDocker() {
  const liste = await requeteDocker("/containers/json?all=1");
  const choisis = liste.filter((conteneur) => (conteneur.Labels?.["com.docker.compose.project"] ?? "guichet") === "guichet");
  const stats = await Promise.all(
    choisis.map(async (conteneur) => {
      if (conteneur.State !== "running") return null;
      try {
        return await requeteDocker(`/containers/${conteneur.Id}/stats?stream=false`);
      } catch {
        return null;
      }
    }),
  );

  return choisis
    .map((conteneur, index) => {
      const stat = stats[index];
      let cpu = null;
      let memoire = null;
      let limite = null;
      if (stat) {
        const cpuDelta = stat.cpu_stats.cpu_usage.total_usage - (stat.precpu_stats?.cpu_usage?.total_usage ?? 0);
        const systemeDelta = stat.cpu_stats.system_cpu_usage - (stat.precpu_stats?.system_cpu_usage ?? 0);
        const nbCpu = stat.cpu_stats.online_cpus ?? stat.cpu_stats.cpu_usage?.percpu_usage?.length ?? 1;
        cpu = systemeDelta > 0 ? (cpuDelta / systemeDelta) * nbCpu : 0;
        const cache = stat.memory_stats?.stats?.inactive_file ?? stat.memory_stats?.stats?.cache ?? 0;
        memoire = Math.max(0, (stat.memory_stats?.usage ?? 0) - cache);
        limite = stat.memory_stats?.limit ?? null;
        if (limite !== null && limite > 1e15) limite = null;
      }
      const nom = (conteneur.Names[0] ?? conteneur.Id.slice(0, 12)).replace(/^\//, "");
      const etatBrut = conteneur.Status ?? "";
      let etat = conteneur.State;
      if (conteneur.State === "running") {
        if (etatBrut.includes("(unhealthy)")) etat = "Unhealthy";
        else if (etatBrut.includes("(healthy)")) etat = "Healthy";
        else etat = "Running";
      }
      return {
        namespace: conteneur.Labels?.["com.docker.compose.project"] ?? "docker",
        nom,
        etat,
        pret: "—",
        redemarrages: 0,
        noeud: "local (Docker)",
        ip: "—",
        cree: new Date((conteneur.Created ?? 0) * 1000).toISOString(),
        cpu,
        memoire,
        limite,
        partLimite: memoire !== null && limite ? memoire / limite : null,
        images: [conteneur.Image].filter(Boolean),
      };
    })
    .sort((a, b) => a.nom.localeCompare(b.nom));
}

async function calculerPods(plage, debut, fin) {
  const p = PLAGES[plage];
  if (!EN_KUBERNETES) {
    let pods = [];
    let erreur = null;
    try {
      pods = await conteneursDocker();
    } catch (e) {
      erreur = `Docker injoignable (${e.message})`;
    }
    return {
      mode: "docker",
      erreur,
      pods,
      graphiques: {
        cpu: { series: [], unite: "coeurs", type: "ligne" },
        memoire: { series: [], unite: "mio", type: "ligne" },
      },
    };
  }

  const filtre = 'namespace=~"guichet-(catalogue|reservation|notification|front|tableau)"';
  const [pods, cpuSerie, memoireSerie] = await Promise.all([
    podsKubernetes(),
    promPlage(`sum by (pod) (rate(container_cpu_usage_seconds_total{container!="",container!="POD",${filtre}}[${p.taux}]))`, debut, fin, p.pas),
    promPlage(`sum by (pod) (container_memory_working_set_bytes{container!="",container!="POD",${filtre}}) / 1048576`, debut, fin, p.pas),
  ]);
  return {
    mode: "kubernetes",
    erreur: null,
    pods,
    graphiques: {
      cpu: { series: seriesTemps(cpuSerie, nomPod), unite: "coeurs", type: "ligne" },
      memoire: { series: seriesTemps(memoireSerie, nomPod), unite: "mio", type: "ligne" },
    },
  };
}

// ---------- Logs (Loki) ----------

const NIVEAUX = {
  tous: ".*",
  erreurs: "error|critical|fatal",
  erreurs_alertes: "error|critical|fatal|warn",
};

function selecteurApplications(application) {
  const demandees = String(application ?? "")
    .split(",")
    .map((valeur) => valeur.trim())
    .filter((valeur) => /^[a-zA-Z0-9_-]+$/.test(valeur));
  return demandees.length ? demandees.join("|") : ".+";
}

function echapperLogql(texte) {
  const litteral = String(texte ?? "").slice(0, 120).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return litteral.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ");
}

function niveauDepuisLigne(ligne) {
  const trouve = ligne.match(/^(?:\S+\s+)?(DEBUG|INFO|WARN|WARNING|ERROR|CRITICAL|FATAL)[:\s]/i);
  const niveau = trouve ? trouve[1].toLowerCase() : "info";
  return niveau === "warning" ? "warn" : niveau;
}

async function listerApplicationsLoki() {
  try {
    const reponse = await lireJson(`${LOKI}/loki/api/v1/label/application/values`);
    const valeurs = reponse.data ?? [];
    const connues = APPS.filter((app) => valeurs.includes(app));
    const autres = valeurs.filter((app) => !APPS.includes(app)).sort();
    return [...connues, ...autres];
  } catch {
    return APPS;
  }
}

async function calculerLogs(plage, application, niveau, recherche) {
  const p = PLAGES[plage];
  const fin = Date.now();
  const debut = fin - p.duree * 1000;
  const apps = selecteurApplications(application);
  const regexNiveau = NIVEAUX[niveau] ?? NIVEAUX.tous;
  const rechercheLogql = echapperLogql(recherche);
  const flux = `{application=~"${apps}"}` + (rechercheLogql ? ` |~ "(?i)${rechercheLogql}"` : "") + ` | detected_level=~"${regexNiveau}"`;

  const urlBrute = new URL(`${LOKI}/loki/api/v1/query_range`);
  urlBrute.searchParams.set("query", flux);
  urlBrute.searchParams.set("start", String(debut * 1e6));
  urlBrute.searchParams.set("end", String(fin * 1e6));
  urlBrute.searchParams.set("limit", "200");
  urlBrute.searchParams.set("direction", "backward");

  const requeteCompte = `sum by (detected_level) (count_over_time(${flux} [${p.lokiSeau}]))`;
  const urlCompte = new URL(`${LOKI}/loki/api/v1/query_range`);
  urlCompte.searchParams.set("query", requeteCompte);
  urlCompte.searchParams.set("start", String(debut / 1000));
  urlCompte.searchParams.set("end", String(fin / 1000));
  urlCompte.searchParams.set("step", String(p.lokiPas));

  const [reponseBrute, reponseCompte, applications] = await Promise.all([
    lireJson(urlBrute),
    lireJson(urlCompte).catch(() => null),
    listerApplicationsLoki(),
  ]);

  const lignes = [];
  for (const fluxResultat of reponseBrute.data?.result ?? []) {
    for (const valeur of fluxResultat.values ?? []) {
      const [tempsNs, message, metadonnees] = valeur;
      const niveauLigne = String(metadonnees?.level ?? metadonnees?.detected_level ?? "").toLowerCase() || niveauDepuisLigne(message);
      lignes.push({
        temps: Number(tempsNs) / 1e6,
        application: fluxResultat.stream?.application ?? metadonnees?.application ?? "?",
        niveau: niveauLigne === "warning" ? "warn" : niveauLigne,
        message,
        pod: fluxResultat.stream?.pod ?? metadonnees?.pod ?? "",
      });
    }
  }
  lignes.sort((a, b) => b.temps - a.temps);

  const seriesNiveau = reponseCompte
    ? seriesTemps(reponseCompte.data?.result ?? [], (labels) => labels.detected_level ?? nomPremierLabel(labels))
    : [];

  return {
    applications,
    lignes: lignes.slice(0, 200),
    graphique: { series: seriesNiveau, unite: "nombre", type: "barres" },
    periode: { debut, fin, plage },
  };
}

// ---------- Ruban de disponibilité ----------

// Une case par pas de temps : 1 si le service a répondu pendant toute la case, 0 s'il a manqué au moins une fois.
async function calculerRuban(plage, debut, fin) {
  const pas = PLAGES[plage].pas;
  const [services, plateforme] = await Promise.all([
    promPlage(`min_over_time(guichet:service_en_marche[${pas}s])`, debut, fin, pas),
    promPlage(`min_over_time(guichet:plateforme_en_marche[${pas}s])`, debut, fin, pas),
  ]);
  return {
    pas: pas * 1000,
    services: Object.fromEntries(seriesTemps(services, nomApplication).map((serie) => [serie.nom, serie.points])),
    plateforme: seriesTemps(plateforme, () => "plateforme")[0]?.points ?? [],
  };
}

// ---------- Couper et rétablir un service (test du SLO) ----------

// Kubernetes : le déploiement « <id> » du namespace « guichet-<id> » passe à 0 exemplaire ; le nombre d'origine
// est gardé dans une annotation pour le rétablir. Docker : le conteneur du service est arrêté puis redémarré.
const ANNOTATION_EXEMPLAIRES = "guichet.fr/exemplaires-avant-coupure";
const journal = [];

function noter(service, action, resultat) {
  journal.unshift({ temps: Date.now(), service, action, resultat });
  journal.length = Math.min(journal.length, 20);
}

async function kubernetesAppel(methode, chemin, corps, typeCorps = "application/merge-patch+json") {
  const jeton = (await readFile(JETON_K8S, "utf8")).trim();
  const ca = await readFile(CA_K8S);
  const donnees = corps === undefined ? null : JSON.stringify(corps);
  return new Promise((resolve, reject) => {
    const requete = httpsRequest(
      {
        host: "kubernetes.default.svc",
        port: 443,
        path: chemin,
        method: methode,
        ca,
        timeout: 10000,
        headers: {
          Authorization: `Bearer ${jeton}`,
          Accept: "application/json",
          ...(donnees ? { "Content-Type": typeCorps, "Content-Length": Buffer.byteLength(donnees) } : {}),
        },
      },
      (reponse) => {
        let texte = "";
        reponse.setEncoding("utf8");
        reponse.on("data", (morceau) => (texte += morceau));
        reponse.on("end", () => {
          if (reponse.statusCode >= 200 && reponse.statusCode < 300) {
            try {
              resolve(texte ? JSON.parse(texte) : {});
            } catch (erreur) {
              reject(erreur);
            }
          } else {
            const message = (() => {
              try {
                return JSON.parse(texte).message;
              } catch {
                return texte.slice(0, 200);
              }
            })();
            reject(new Error(`Kubernetes HTTP ${reponse.statusCode} : ${message}`));
          }
        });
      },
    );
    requete.on("timeout", () => requete.destroy(new Error("Kubernetes : délai dépassé")));
    requete.on("error", reject);
    if (donnees) requete.write(donnees);
    requete.end();
  });
}

function requeteDockerPost(chemin) {
  return new Promise((resolve, reject) => {
    const requete = httpRequest({ socketPath: SOCKET_DOCKER, path: chemin, method: "POST", timeout: 30000 }, (reponse) => {
      reponse.resume();
      reponse.on("end", () =>
        reponse.statusCode >= 200 && reponse.statusCode < 400 ? resolve() : reject(new Error(`Docker HTTP ${reponse.statusCode}`)),
      );
    });
    requete.on("timeout", () => requete.destroy(new Error("Docker : délai dépassé")));
    requete.on("error", reject);
    requete.end();
  });
}

const cheminDeploiement = (id) => `/apis/apps/v1/namespaces/guichet-${id}/deployments/${id}`;

async function conteneurDocker(id) {
  const filtre = encodeURIComponent(JSON.stringify({ label: [`com.docker.compose.service=${id}`] }));
  const liste = await requeteDocker(`/containers/json?all=1&filters=${filtre}`);
  return liste.find((conteneur) => (conteneur.Labels?.["com.docker.compose.project"] ?? "guichet") === "guichet") ?? null;
}

async function etatControle(id) {
  if (EN_KUBERNETES) {
    const deploiement = await kubernetesGet(cheminDeploiement(id));
    const voulus = deploiement.spec?.replicas ?? 0;
    return {
      coupe: voulus === 0,
      voulus,
      prets: deploiement.status?.readyReplicas ?? 0,
      avantCoupure: Number(deploiement.metadata?.annotations?.[ANNOTATION_EXEMPLAIRES]) || null,
    };
  }
  const conteneur = await conteneurDocker(id);
  if (!conteneur) throw new Error("conteneur introuvable");
  const enMarche = conteneur.State === "running";
  return { coupe: !enMarche, voulus: enMarche ? 1 : 0, prets: enMarche ? 1 : 0, avantCoupure: null };
}

async function calculerControles() {
  const resultats = await Promise.all(
    APPS.map(async (id) => {
      try {
        return [id, await etatControle(id)];
      } catch (erreur) {
        return [id, { erreur: erreur.message }];
      }
    }),
  );
  return { services: Object.fromEntries(resultats), journal };
}

async function basculerService(id, action) {
  if (!APPS.includes(id)) throw Object.assign(new Error("Service inconnu"), { statut: 404 });
  if (EN_KUBERNETES) {
    const actuel = await etatControle(id);
    if (action === "couper") {
      if (actuel.coupe) return actuel;
      await kubernetesAppel("PATCH", cheminDeploiement(id), {
        metadata: { annotations: { [ANNOTATION_EXEMPLAIRES]: String(actuel.voulus) } },
        spec: { replicas: 0 },
      });
    } else {
      if (!actuel.coupe) return actuel;
      await kubernetesAppel("PATCH", cheminDeploiement(id), {
        metadata: { annotations: { [ANNOTATION_EXEMPLAIRES]: null } },
        spec: { replicas: actuel.avantCoupure ?? 1 },
      });
    }
  } else {
    const conteneur = await conteneurDocker(id);
    if (!conteneur) throw new Error("conteneur introuvable");
    await requeteDockerPost(`/containers/${conteneur.Id}/${action === "couper" ? "stop" : "start"}`);
  }
  return etatControle(id);
}

// ---------- Agrégation et routes ----------

async function donneesTableau(plageDemandee) {
  const plage = PLAGES[plageDemandee] ? plageDemandee : "3h";
  const fin = Date.now();
  const debut = fin - PLAGES[plage].duree * 1000;
  const avertissements = [];

  const proteger = async (nom, travail) => {
    try {
      return await travail();
    } catch (erreur) {
      avertissements.push(`${nom} : ${erreur.message}`);
      return null;
    }
  };

  const [slo, services, noeuds, pods, ruban, controles] = await Promise.all([
    proteger("SLO", calculerSlo),
    proteger("Services", () => calculerServices(plage, debut, fin)),
    proteger("Serveurs", () => calculerNoeuds(plage, debut, fin)),
    proteger("Pods", () => calculerPods(plage, debut, fin)),
    proteger("Ruban", () => calculerRuban(plage, debut, fin)),
    calculerControles(),
  ]);

  return {
    mode: EN_KUBERNETES ? "kubernetes" : "docker",
    plage,
    periode: { debut, fin },
    genereLe: Date.now(),
    servicesConnus: SERVICES,
    slo,
    services: services ?? { erreur: "Mesures des services indisponibles", kpis: {}, graphiques: {} },
    noeuds: noeuds ?? { erreur: "Mesures des serveurs indisponibles", noeuds: [], graphiques: {} },
    pods: pods ?? { erreur: "Liste des pods indisponible", mode: EN_KUBERNETES ? "kubernetes" : "docker", pods: [], graphiques: {} },
    ruban,
    controles,
    avertissements,
  };
}

const TYPES_FICHIERS = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const FICHIERS_STATIQUES = {
  "/": "index.html",
  "/index.html": "index.html",
  "/style.css": "style.css",
  "/app.js": "app.js",
};

function envoyerJson(reponse, statut, donnees) {
  const corps = JSON.stringify(donnees);
  reponse.writeHead(statut, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  reponse.end(corps);
}

const serveur = createServer(async (requete, reponse) => {
  try {
    const url = new URL(requete.url ?? "/", "http://localhost");

    const bascule = url.pathname.match(/^\/api\/services\/([a-z]+)\/(couper|retablir)$/);
    if (bascule && requete.method === "POST") {
      // En-tête obligatoire : un autre site ne peut pas l'envoyer sans autorisation CORS, que ce serveur ne donne pas.
      if (requete.headers["x-guichet"] !== "1") return envoyerJson(reponse, 403, { erreur: "En-tête X-Guichet manquant" });
      const [, id, action] = bascule;
      try {
        const resultat = await basculerService(id, action);
        noter(id, action, "ok");
        return envoyerJson(reponse, 200, resultat);
      } catch (erreur) {
        if (APPS.includes(id)) noter(id, action, erreur.message);
        return envoyerJson(reponse, erreur.statut ?? 502, { erreur: erreur.message });
      }
    }

    if (requete.method !== "GET" && requete.method !== "HEAD") {
      return envoyerJson(reponse, 405, { erreur: "Méthode non autorisée" });
    }

    if (url.pathname === "/sante") {
      return envoyerJson(reponse, 200, { statut: "ok" });
    }

    if (url.pathname === "/api/slo") {
      try {
        const slo = await calculerSlo();
        return envoyerJson(reponse, 200, slo);
      } catch (erreur) {
        return envoyerJson(reponse, 502, { erreur: erreur.message });
      }
    }

    if (url.pathname === "/api/donnees") {
      const donnees = await donneesTableau(url.searchParams.get("plage") ?? "3h");
      return envoyerJson(reponse, 200, donnees);
    }

    if (url.pathname === "/api/logs") {
      const logs = await calculerLogs(
        url.searchParams.get("plage") ?? "3h",
        url.searchParams.get("application") ?? "",
        url.searchParams.get("niveau") ?? "tous",
        url.searchParams.get("recherche") ?? "",
      );
      return envoyerJson(reponse, 200, logs);
    }

    const nomFichier = FICHIERS_STATIQUES[url.pathname];
    if (nomFichier) {
      const contenu = await readFile(path.join(DOSSIER_PUBLIC, nomFichier));
      reponse.writeHead(200, {
        "Content-Type": TYPES_FICHIERS[path.extname(nomFichier)] ?? "application/octet-stream",
        "Cache-Control": "no-cache",
      });
      return reponse.end(requete.method === "HEAD" ? undefined : contenu);
    }

    return envoyerJson(reponse, 404, { erreur: "Page introuvable" });
  } catch (erreur) {
    console.error(new Date().toISOString(), erreur);
    if (!reponse.headersSent) return envoyerJson(reponse, 500, { erreur: erreur.message });
    reponse.end();
  }
});

serveur.listen(PORT, "0.0.0.0", () => {
  console.log(`Tableau de bord Guichet prêt sur le port ${PORT} (mode ${EN_KUBERNETES ? "Kubernetes" : "Docker"})`);
});
