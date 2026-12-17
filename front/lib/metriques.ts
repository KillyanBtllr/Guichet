import { subscribe } from "node:diagnostics_channel";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { collectDefaultMetrics, Counter, Histogram, register } from "prom-client";

const durees = new Histogram({
  name: "guichet_front_requetes_secondes",
  help: "Durée des réponses du site, hors fichiers statiques et sondes",
  labelNames: ["statut"],
  buckets: [0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10],
});

const erreurs = new Counter({
  name: "guichet_front_erreurs_total",
  help: "Erreurs survenues pendant le rendu d'une page, même quand la réponse part en 200",
});

const IGNOREES = /^\/(_next\/static|photos|sante|favicon)/;

type Echange = { request: IncomingMessage; response: ServerResponse };

export function demarrer(port: number) {
  collectDefaultMetrics();

  // Node signale lui-même le début et la fin de chaque réponse : Next.js n'a pas à être modifié.
  const debuts = new WeakMap<IncomingMessage, number>();
  subscribe("http.server.request.start", (message) => {
    const { request } = message as Echange;
    if (request.socket.localPort !== port && !IGNOREES.test(request.url ?? "")) debuts.set(request, performance.now());
  });
  subscribe("http.server.response.finish", (message) => {
    const { request, response } = message as Echange;
    const debut = debuts.get(request);
    if (debut !== undefined) durees.observe({ statut: response.statusCode }, (performance.now() - debut) / 1000);
  });

  createServer(async (requete, reponse) => {
    if (requete.url !== "/metrics") return void reponse.writeHead(404).end();
    const texte = await register.metrics();
    reponse.writeHead(200, { "Content-Type": register.contentType }).end(texte);
  }).listen(port);
}

export function compterErreur() {
  erreurs.inc();
}
