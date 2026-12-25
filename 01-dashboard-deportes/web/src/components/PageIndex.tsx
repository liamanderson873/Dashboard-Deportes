"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState } from "react";

export type IndexEntry = { label: string; href: string };

/** What the page has, always in sight under the bar: it takes you there and marks where you are. */
export function PageIndex({ sections, links = [] }: { sections: IndexEntry[]; links?: IndexEntry[] }) {
  const row = useRef<HTMLUListElement>(null);
  // Where the last click took you, and until when to keep you there.
  const goal = useRef({ href: "", until: 0 });
  const [here, setHere] = useState(sections[0]?.href);
  const list = sections.map((s) => s.href).join(" ");
  useEffect(() => {
    let frame = 0;
    const look = () => {
      frame = 0;
      // The last one to cross a line under the bar; at the very end, the last of all.
      const hrefs = list.split(" "), end = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
      const passed = hrefs.filter((href) => (document.getElementById(href.slice(1))?.getBoundingClientRect().top ?? Infinity) <= innerHeight * 0.36);
      setHere((end ? hrefs : passed).at(-1) ?? hrefs[0]);
    };
    const later = () => { frame ||= requestAnimationFrame(look); };
    later();
    addEventListener("scroll", later, { passive: true });
    addEventListener("resize", later);
    // Some parts load as they come near and push the rest down.
    const grown = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => {
      if (performance.now() < goal.current.until) document.getElementById(goal.current.href.slice(1))?.scrollIntoView({ behavior: "instant" });
      later();
    });
    grown?.observe(document.body);
    const free = () => { goal.current.until = 0; };
    const moves = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    moves.forEach((name) => addEventListener(name, free, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", later);
      removeEventListener("resize", later);
      grown?.disconnect();
      moves.forEach((name) => removeEventListener(name, free));
    };
  }, [list]);
  useEffect(() => {
    // On a narrow screen the row follows the reading.
    const ul = row.current, a = ul?.querySelector<HTMLElement>("[aria-current]");
    if (ul && a && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: a.offsetLeft - ul.offsetLeft - 24, behavior: "smooth" });
  }, [here]);
  return (
    <>
      {sections.length > 1 && (
        <nav aria-label="En esta página" className="page-index">
          <span aria-hidden="true">En esta página</span>
          <ul ref={row}>
            {sections.map((item) => <li key={item.href}><a href={item.href} onClick={() => { goal.current = { href: item.href, until: performance.now() + 6000 }; }} aria-current={item.href === here ? "true" : undefined}>{item.label}</a></li>)}
          </ul>
        </nav>
      )}
      {links.length > 0 && (
        <nav aria-label="Seguir explorando" className="page-related">
          {links.map((item) => <Link key={item.href} href={item.href}>{item.label}</Link>)}
        </nav>
      )}
    </>
  );
}
