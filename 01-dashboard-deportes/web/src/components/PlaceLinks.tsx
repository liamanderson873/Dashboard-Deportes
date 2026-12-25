"use client";

import Link from "@/components/Link";
import { usePathname, useSearchParams } from "next/navigation";

/** Pages that hang from a section. The one you are on is marked by its address, views included. */
export function PlaceLinks({ places }: { places: { label: string; href: string }[] }) {
  const pathname = usePathname() ?? "", search = useSearchParams();
  const on = (href: string) => {
    const [path, query = ""] = href.split("?");
    return (pathname === path || pathname.startsWith(`${path}/`)) && [...new URLSearchParams(query)].every(([key, value]) => search?.get(key) === value);
  };
  // Views of one page share its path, so the most specific address wins.
  const best = places.filter((p) => on(p.href)).sort((a, b) => b.href.length - a.href.length)[0];
  return (
    <ul>
      {places.map((place) => <li key={place.href}><Link href={place.href} aria-current={place === best ? "page" : undefined}>{place.label}</Link></li>)}
    </ul>
  );
}
