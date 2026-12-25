import type { NextConfig } from "next";

import { existsSync } from "node:fs";

// A production build without its private dataset must never replace the working demo.
if (process.env.VERCEL_ENV === "production" &&
    (process.env.MARCADOR_SNAPSHOT !== "1" || !existsSync("demo-data/snapshot.tar.gz"))) {
  throw new Error("Falta la copia privada de producción. Usa publicar-demo.cmd.");
}

// Next.js emits inline scripts and styles; a nonce would need extra code on every request.
const contentSecurityPolicy = [
  "default-src 'self'",
  // React's development build uses eval for its error overlay.
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https://crests.football-data.org https://sports.bzzoiro.com",
  // The clip of the season's race is played from the browser's own memory.
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

// The data of the demo only change when it is published again, so the CDN serves the page somebody already opened.
// An hour, not longer: a page that failed halfway through still answers 200.
const demoCache = {
  source: "/((?!_next/|api/health|api/buscar|api/nba/|.*\\.).*)",
  headers: [{ key: "Vercel-CDN-Cache-Control", value: "max-age=3600, stale-while-revalidate=86400" }],
};

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [...(process.env.MARCADOR_SNAPSHOT === "1" ? [demoCache] : []), {
      source: "/(.*)",
      headers: [
        { key: "Content-Security-Policy", value: contentSecurityPolicy },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    }];
  },
  // Crests of the clubs that only the second provider has. From this address the browser lets them be drawn in pictures and clips.
  async rewrites() {
    return [{ source: "/escudos/:id(\\d+)", destination: "https://sports.bzzoiro.com/img/team/:id/" }];
  },
  // Dev only: lets the dev server's client scripts load when the page is opened via 127.0.0.1.
  allowedDevOrigins: ["127.0.0.1"],
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/*": ["./demo-data/snapshot.tar.gz", "./demo-data/season-history.json", "./node_modules/@electric-sql/pglite/dist/*.wasm", "./node_modules/@electric-sql/pglite/dist/*.data"],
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
