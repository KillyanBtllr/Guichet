import type { Instrumentation } from "next";

/** Les métriques ont leur propre port : le site est public, elles non. Sans METRIQUES_PORT, rien n'est mesuré. */
const actif = process.env.NEXT_RUNTIME === "nodejs" && !!process.env.METRIQUES_PORT;

export async function register() {
  if (actif) (await import("./lib/metriques")).demarrer(Number(process.env.METRIQUES_PORT));
}

export const onRequestError: Instrumentation.onRequestError = async () => {
  if (actif) (await import("./lib/metriques")).compterErreur();
};
