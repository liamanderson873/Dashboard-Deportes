"use client";

import { useRouter } from "next/navigation";

/** A long archive should remain reachable without scrolling through decades of tabs. */
export function HistoricalSeasonSelect({ active, options }: {
  active: number;
  options: { season: number; label: string; href: string }[];
}) {
  const router = useRouter();
  return <label className="inline-flex items-center gap-2 text-sm font-medium text-muted">
    Temporada
    <select aria-label="Elegir temporada del archivo" className="h-11 max-w-full rounded-control border border-border bg-card px-3 text-fg"
      value={String(active)} onChange={event => {
        const destination = options.find(option => String(option.season) === event.target.value);
        if (destination) router.push(destination.href);
      }}>
      {options.map(option => <option key={option.season} value={option.season}>{option.label}</option>)}
    </select>
    <span className="hidden sm:inline">{options.length} temporadas</span>
  </label>;
}
