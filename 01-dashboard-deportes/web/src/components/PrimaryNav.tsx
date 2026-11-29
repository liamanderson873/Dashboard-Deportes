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
    <nav aria-label={label} className="sport-primary-nav" data-sport={sport}>
      <div className="sidebar-heading">
        <span className="display text-2xl font-extrabold">
          Marcador<span className="sidebar-dot">.</span>
        </span>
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
        <span className="text-xs">Datos importados, sin directo</span>
      </div>
    </nav>
  );
}
