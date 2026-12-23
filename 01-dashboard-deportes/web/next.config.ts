import type { NextConfig } from "next";

import { existsSync } from "node:fs";

// A production build without its private dataset must never replace the working demo.
if (process.env.VERCEL_ENV === "production" &&
    (process.env.MARCADOR_SNAPSHOT !== "1" || !existsSync("demo-data/snapshot.tar.gz"))) {
  throw new Error("Falta la copia privada de producción. Usa publicar-demo.cmd.");
}

const nextConfig: NextConfig = {
  // Dev only: lets the dev server's client scripts load when the page is opened via 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/*": ["./demo-data/snapshot.tar.gz", "./node_modules/@electric-sql/pglite/dist/*.wasm", "./node_modules/@electric-sql/pglite/dist/*.data"],
  },
  images: {
    qualities: [75, 90],
    remotePatterns: [
      { protocol: "https", hostname: "crests.football-data.org" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
