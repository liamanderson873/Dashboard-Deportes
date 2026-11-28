import type { ComponentProps } from "react";
import Link from "next/link";
import { NavIcon } from "./NavIcon";
export type PrimaryNavItem = {
  href: string;
  label: string;
  icon: ComponentProps<typeof NavIcon>["name"];
  active: boolean;
};
export function PrimaryNav({
  items,
  label,
  sport,
}: {
  items: PrimaryNavItem[];
  label: string;
  sport: "football" | "nba";
}) {
  return (
    <nav aria-label={label} className="sport-primary-nav">
      <div className="sidebar-heading">
        <span className="display text-2xl font-extrabold">
          Marcador<span className="sidebar-dot">.</span>
        </span>
        <p>
          {sport === "nba"
            ? "BASKETBALL INTELLIGENCE"
            : "EL FÚTBOL, EN PERSPECTIVA"}
        </p>
      </div>
      <ul>
        {items.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={item.active ? "location" : undefined}
            >
              <NavIcon name={item.icon} />
              <span>{item.label}</span>
              {item.active && (
                <span className="nav-active-dot" aria-hidden="true" />
              )}
            </Link>
          </li>
        ))}
      </ul>
      <div className="sidebar-foot">
        <span className="sidebar-sport">
          {sport === "nba" ? "NBA" : "FÚTBOL"}
        </span>
        <p>
          Explora el juego.
          <br />
          Encuentra tu perspectiva.
        </p>
        <span className="text-xs">Datos importados · Sin directo</span>
      </div>
    </nav>
  );
}
