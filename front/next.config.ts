import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Image Docker minimale : seuls les fichiers utiles à l'exécution sont copiés.
  output: "standalone",
};

export default nextConfig;
