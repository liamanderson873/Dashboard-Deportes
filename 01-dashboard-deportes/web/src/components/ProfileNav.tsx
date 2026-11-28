import Link from "next/link";

export function ProfileNav({
  sections,
  links = [],
}: {
  sections: { label: string; href: string }[];
  links?: { label: string; href: string }[];
}) {
  return (
    <div className="profile-navigation mb-4">
      <nav aria-label="En esta ficha">
        <p className="eyebrow sr-only">En esta ficha</p>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {sections.map((item) => (
            <li key={item.href}>
              <a
                className="inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline"
                href={item.href}
              >
                {item.label}
                <span aria-hidden="true" className="ml-1">
                  ↓
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {links.length > 0 && (
        <nav
          aria-label="Seguir explorando"
          className="profile-related flex flex-wrap gap-2"
        >
          {links.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-muted hover:text-accent"
            >
              {item.label}
              <span className="ml-2" aria-hidden="true">
                →
              </span>
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
