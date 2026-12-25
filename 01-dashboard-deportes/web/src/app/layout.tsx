import type { Metadata } from "next";
import { Saira } from "next/font/google";
import { es } from "@/lib/es";
import Link from "@/components/Link";
import "./globals.css";
import "./studio.css";
import "./immersive.css";
import "./landing.css";
import "./fichas.css";
import "./fondos.css";
import "./piezas.css";
import "./marco.css";
import { PageWipe } from "@/components/immersive/PageWipe";
import { NIGHT_SCRIPT } from "@/lib/night";

// One family for everything; the width axis gives the condensed broadcast look.
const saira = Saira({
  subsets: ["latin"],
  axes: ["wdth"],
  // Variable font (100-900): weight 800 of .display/.score comes from the
  // weight axis; the italic face is real, not slanted by the browser.
  style: ["normal", "italic"],
  variable: "--font-saira",
  display: "swap",
});

export const metadata: Metadata = {
  title: es.appTitle,
  description: es.appDescription,
};

// The ink band and the page header are rendered by each page (LeagueHeader or
// SiteBand), because only the page knows the current league.
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={saira.variable}
      data-night=""
      suppressHydrationWarning
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: NIGHT_SCRIPT }} />
        <a
          href="#contenido"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-50 focus:rounded-control focus:bg-card focus:px-4 focus:py-2 focus:font-semibold focus:text-accent"
        >
          {es.skipLink}
        </a>
        <main className="shell min-h-dvh">{children}</main>
        <PageWipe />
        <footer className="border-t border-border bg-card px-4 py-6 text-sm text-muted sm:px-6">
          <div className="mx-auto flex max-w-(--page) flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p>Marcador, proyecto personal. Datos importados, sin directo.</p>
            <nav aria-label="Información del proyecto" className="flex flex-wrap gap-x-6 gap-y-2">
              <Link className="inline-flex min-h-11 items-center font-semibold text-accent" href="/estado">Estado de los datos</Link>
              <Link className="inline-flex min-h-11 items-center font-semibold text-accent" href="/acerca">Sobre el proyecto</Link>
              <a className="inline-flex min-h-11 items-center font-semibold text-accent" href="https://github.com/liamanderson873/Dashboard-Deportes">Código en GitHub</a>
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
