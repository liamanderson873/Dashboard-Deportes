import type { CSSProperties } from "react";
import Link from "@/components/Link";
import { areaPlaces, type Area } from "@/lib/navigation";
import { LeagueLogo } from "./LeagueLogo";
import { NavIcon } from "./NavIcon";
import { PlaceLinks } from "./PlaceLinks";

/** The menu of a sport: its sections and, under each one, the pages that hang from it. */
export function PrimaryNav({ areas, base, current, label, sport, place, style }: {
  areas: readonly Area[];
  base: string;
  current: Area["id"];
  label: string;
  sport: "football" | "nba";
  /** Where you are, at the foot of the rail. */
  place?: { slug: string; name: string; detail: string };
  /** Colours of the league. */
  style?: CSSProperties;
}) {
  const area = areas.find((a) => a.id === current), places = area ? areaPlaces(area, base) : [];
  return (
    <>
      <nav aria-label={label} className="sport-primary-nav" data-sport={sport} style={style}>
        <div className="sidebar-heading"><span className="display text-2xl">Marcador</span></div>
        <ul className="rail-areas">
          {areas.map((item) => {
            const under = areaPlaces(item, base);
            return (
              <li key={item.id}>
                <Link href={base + item.path} aria-current={item.id === current ? "location" : undefined}>
                  <NavIcon name={item.id} />
                  <span>{item.label}</span>
                </Link>
                {under.length > 0 && <div className="rail-places"><PlaceLinks places={under} /></div>}
              </li>
            );
          })}
        </ul>
        {place && <p className="rail-place"><LeagueLogo slug={place.slug} size={52} /><b>{place.name}</b><span>{place.detail}</span></p>}
      </nav>
      {/* Without the rail, what hangs from the section goes in a row of its own. */}
      {area && places.length > 0 && <nav aria-label={area.label} className="area-places" style={style}><PlaceLinks places={[{ label: area.home, href: base + area.path }, ...places]} /></nav>}
    </>
  );
}
