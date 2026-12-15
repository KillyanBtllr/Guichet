/** Sonde Kubernetes : répond sans appeler le catalogue, pour ne pas redémarrer le front s'il tombe. */
export function GET() {
  return new Response("ok");
}
