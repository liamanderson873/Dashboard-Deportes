"use client";

import Link from "@/components/Link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useState } from "react";
import Image from "next/image";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from "@ui-sdk/react/dialog";
import type { Listed } from "@/lib/directory";
import { vars } from "@/lib/css-vars";
import { foldTableName } from "@/lib/fold-name";
import { lookOf, lookVars } from "@/lib/league-look";
import { areaOf, FOOTBALL_AREAS, NBA_AREAS, navigationContext, navigationGroups, type Area } from "@/lib/navigation";
import { FootballTeamLogo, NbaTeamLogo } from "./TeamCrest";

type Names = { text: string; list: Listed[] | null };

/** Teams and players that match, a moment after the last key. `null` is a search that failed. */
function useNames(query: string) {
  const text = query.trim(), [found, setFound] = useState<Names>({ text: "", list: [] });
  useEffect(() => {
    if (text.length < 2) return;
    const stop = new AbortController(), wait = setTimeout(async () => {
      try {
        const answer = await fetch(`/api/buscar?q=${encodeURIComponent(text)}`, { signal: stop.signal });
        setFound({ text, list: answer.ok ? await answer.json() : null });
      } catch { if (!stop.signal.aborted) setFound({ text, list: null }); }
    }, 160);
    return () => { clearTimeout(wait); stop.abort(); };
  }, [text]);
  return { asked: text.length >= 2, ready: found.text === text, list: found.list };
}

const PICTURE = [952, 467] as const;
const onTouch = () => typeof matchMedia === "function" && matchMedia("(hover: none)").matches;

/** The sections in big letters; the one you point at shows its picture and what it has inside. */
function Sections({ areas, base, start, listId, onLeave }: { areas: readonly Area[]; base: string; start: Area["id"]; listId: string; onLeave: () => void }) {
  const [[now, before], turn] = useState([start, start]), area = areas.find((a) => a.id === now)!;
  const show = (id: Area["id"]) => { if (id !== now) turn([id, now]); };
  return (
    <>
      <nav aria-label="Secciones" className="explorar-areas">
        <ul id={listId} tabIndex={-1}>
          {areas.map((a, i) => (
            <li key={a.id} style={vars({ "--i": i })}>
              <Link
                prefetch={false} href={base + a.path} data-on={a.id === now || undefined}
                onPointerEnter={(e) => { if (e.pointerType !== "touch") show(a.id); }}
                onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) show(a.id); }}
                onClick={(e) => {
                  // Without a pointer to hover with, the first tap shows what there is and the second one goes in.
                  if (onTouch() && a.id !== now) { e.preventDefault(); show(a.id); } else onLeave();
                }}
              >{a.label}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <section className="explorar-view" aria-label={`Qué hay en ${area.label}`}>
        <Link prefetch={false} href={base + area.path} onClick={onLeave} className="explorar-photo" aria-hidden="true" tabIndex={-1}>
          {areas.map((a) => (
            <Image key={a.id} unoptimized loading="eager" src={`/menu/${base.split("/")[1]}-${a.id}.webp`} alt="" width={PICTURE[0]} height={PICTURE[1]} data-on={a.id === now || undefined} data-before={a.id === before || undefined} />
          ))}
        </Link>
        <ul key={now}>
          {area.items.map((item, i) => (
            <li key={item.path} style={vars({ "--i": i })}><Link prefetch={false} href={base + item.path} onClick={onLeave}><b>{item.label}</b><small>{item.description}</small></Link></li>
          ))}
        </ul>
      </section>
    </>
  );
}

export function ExploreNav({ sport }: { sport: "football" | "nba" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false), [whole, setWhole] = useState(false);
  const [query, setQuery] = useState("");
  const inputId = useId(), listId = useId();
  const nba = sport === "nba", words = foldTableName(query).trim(), base = navigationContext(pathname, nba), areas = nba ? NBA_AREAS : FOOTBALL_AREAS;
  const groups = navigationGroups(base, nba)
    .map((group) => ({ ...group, items: group.items.filter((item) => foldTableName(`${item.label} ${item.description}`).includes(words)) }))
    .filter((group) => group.items.length);
  const names = useNames(query);
  const change = (next: boolean) => { setOpen(next); if (!next) { setQuery(""); setWhole(false); } }, close = () => change(false);
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogTrigger className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control border border-on-ink/30 px-3 text-xs font-semibold text-on-ink hover:bg-on-ink/10 sm:text-sm">
        <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round"><circle cx="10.500" cy="10.500" r="6.500" /><path d="m15.500 15.500 5.500 5.500" /></svg>
        Explorar
      </DialogTrigger>
      <DialogContent className="explorar" style={lookVars(lookOf(base.split("/")[1]))} initialFocus={() => document.getElementById(onTouch() ? listId : inputId)}>
        <i aria-hidden="true" /><i aria-hidden="true" /><i aria-hidden="true" />
        <div className="explorar-sheet">
          <DialogTitle className="mk-hidden-text">Explora {nba ? "la NBA" : "el fútbol"}</DialogTitle>
          <DialogDescription className="mk-hidden-text">Equipos y jugadores de todas las ligas, y todo lo que hay en esta.</DialogDescription>
          <div className="explorar-top">
            <label htmlFor={inputId}>Buscar un equipo, un jugador o un apartado</label>
            <input id={inputId} type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Pedri, Arsenal, quiniela…" />
            <DialogClose>Cerrar</DialogClose>
          </div>
          {!words && !whole ? <Sections areas={areas} base={base} start={areaOf(areas, pathname)} listId={listId} onLeave={close} /> : (
            <div className="explore-list">
              {names.asked && (
                <section aria-label="Equipos y jugadores" aria-busy={!names.ready}>
                  <h3>Equipos y jugadores</h3>
                  {names.ready && names.list?.length ? (
                    <ul className="explore-names">
                      {names.list.map((item) => (
                        <li key={item.href}>
                          <Link prefetch={false} href={item.href} onClick={close}>
                            {item.sport === "nba" ? <NbaTeamLogo id={item.team ?? undefined} size={32} /> : <FootballTeamLogo id={item.team} name={item.name} size={32} />}
                            <span><b>{item.name}</b><small>{item.detail}</small></span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : <p role="status">{!names.ready ? "Buscando…" : names.list ? "Ningún equipo ni jugador se llama así." : "No se ha podido buscar. Escribe otra letra para intentarlo de nuevo."}</p>}
                </section>
              )}
              <nav aria-label="Todas las herramientas">
                {groups.map((group) => (
                  <section key={group.label} aria-label={group.label}>
                    <h3>{group.label}</h3>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.href}><Link prefetch={false} href={item.href} onClick={close}><b>{item.label}</b><small>{item.description}</small></Link></li>
                      ))}
                    </ul>
                  </section>
                ))}
                {!groups.length && <p>No hay apartados con ese nombre. Prueba con «quiniela» o «comparar».</p>}
              </nav>
            </div>
          )}
          {!words && (
            <div className="explorar-foot">
              <button type="button" onClick={() => setWhole(!whole)}>{whole ? "Ver por secciones" : "Ver todo junto"}</button>
              {!whole && navigationGroups(base, nba).at(-1)!.items.map((item) => <Link key={item.href} prefetch={false} href={item.href} onClick={close}>{item.label}</Link>)}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
