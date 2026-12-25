"use client";

import Link from "@/components/Link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { clubColor, clubProfileVars, contrastRatio } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";
import { dayMonth } from "@/lib/es-format";
import { stampLines, type Visit } from "@/lib/passport";
import { useMotionOn } from "../immersive/kit";
import { useWidth } from "../immersive/use-width";
import { footballCrestSrc } from "../TeamCrest";

const PAPER = "#f3efe2", PER_PAGE = 6;
export type Holder = { id: number; name: string; short: string; tla: string | null; ground: string; city: string; founded: number; leather: string };

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Darkens a colour until it reads as ink on the paper. */
function ink(hex: string) {
  let rgb = channels(hex);
  const out = () => "#" + rgb.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
  while (contrastRatio(out(), PAPER) < 5.2) rgb = rgb.map((v) => v * 0.93);
  return out();
}
/** The same numbers for the same seed, so a stamp never moves between visits. */
const chance = (seed: number) => { let s = (seed * 9301 + 49297) % 233280; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); };

const FRAMES: ((w: number) => ReactNode)[] = [
  (w) => <><circle cx="110" cy="110" r="96" strokeWidth={w} /><circle cx="110" cy="110" r="87" strokeWidth="1.6" /></>,
  (w) => <><rect x="10" y="34" width="200" height="152" rx="12" strokeWidth={w} /><rect x="19" y="43" width="182" height="134" rx="6" strokeWidth="1.6" /></>,
  (w) => <><path d="M62 18h96l48 92-48 92H62L14 110z" strokeWidth={w} /><path d="M67 27h86l43 83-43 83H67L24 110z" strokeWidth="1.6" /></>,
  (w) => <><ellipse cx="110" cy="110" rx="103" ry="80" strokeWidth={w} /><ellipse cx="110" cy="110" rx="94" ry="71" strokeWidth="1.6" /></>,
  (w) => <><path d="M46 20h128l28 28v124l-28 28H46l-28-28V48z" strokeWidth={w} /><path d="M50 29h120l23 23v116l-23 23H50l-23-23V52z" strokeWidth="1.6" /></>,
];
const said = (v: Visit, own: string) => (v.score ? `${v.short} ${v.score.join("-")} ${own}` : `${v.short}, pendiente`);

function Stamp({ visit, place, holder, onPick }: { visit: Visit; place: number; holder: Holder; onPick: () => void }) {
  const team = { id: visit.rival, name: visit.short }, brand = clubColor("football", team) ?? "#26324a";
  const colour = ink(brand === "#ffffff" ? clubProfileVars("football", team)["--club-secondary"] : brand);
  const kind = (visit.rival + place) % FRAMES.length, low = kind === 1 || kind === 3, lines = stampLines(visit.ground), wide = Math.max(...lines.map((l) => l.length));
  const tilt = (chance(visit.rival % 9973 + (holder.id % 997))() * 2 - 1) * 14, size = Math.min(19, 250 / wide), top = low ? 74 : 60, id = `ink-${holder.id}-${visit.rival}`;
  const [r, g, b] = channels(colour).map((c) => (c / 255).toFixed(3)), crest = footballCrestSrc(visit.rival), below = lines.length > 1 ? 6 : 0;
  return (
    <button type="button" className="pass-stamp" data-due={!visit.score || undefined} onClick={onPick} aria-label={`${visit.ground}, ${dayMonth(visit.date)}: ${said(visit, holder.short)}`}
      style={{ color: colour, ...vars({ "--tilt": `${tilt.toFixed(1)}deg`, "--i": place }) }}>
      <svg viewBox="0 0 220 220" aria-hidden="true" textAnchor="middle">
        {visit.score ? (
          <>
            <filter id={id} colorInterpolationFilters="sRGB"><feColorMatrix values={`0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} -.3 -.44 -.14 1.12 0`} /></filter>
            <g filter="url(#pass-ink)" fill="currentColor">
              <g fill="none" stroke="currentColor">{FRAMES[kind](5)}</g>
              {lines.map((line, i) => <text key={line} x="110" y={top + i * 19 - below * 0.6} fontSize={size} fontWeight="800">{line}</text>)}
              {crest && <image href={crest} x={low ? 30 : 38} y={80 + below} width="52" height="52" filter={`url(#${id})`} />}
              <text x={crest ? 137 : 110} y={122 + below} fontSize="47" fontWeight="900" fontStyle="italic">{visit.score.join("-")}</text>
              <text x="110" y={low ? 165 : 172} fontSize="19" fontWeight="700">{dayMonth(visit.date)}</text>
            </g>
          </>
        ) : (
          <g fill="#5c5846">
            <g fill="none" stroke="#8d8872" strokeDasharray="5 8" strokeLinecap="round">{FRAMES[kind](2.4)}</g>
            {lines.map((line, i) => <text key={line} x="110" y={(lines.length > 1 ? 94 : 104) + i * 21} fontSize={Math.min(18, 260 / wide)} fontWeight="650">{line}</text>)}
            <text x="110" y="142" fontSize="17">{dayMonth(visit.date)}</text>
          </g>
        )}
      </svg>
    </button>
  );
}

/** Fine crossed waves, as on the pages of a real passport. */
function Waves({ colour, seed }: { colour: string; seed: number }) {
  const next = chance(seed), a = 7 + next() * 5, f = 1.5 + next() * 1.5;
  const lines = Array.from({ length: 104 }, (_, i) => {
    const row = i >> 1, y = (k: number) => (row * 12 + Math.sin((k / 30) * Math.PI * 2 * f + row * 0.12 + (i % 2) * Math.PI) * a).toFixed(1);
    return `M0 ${y(0)}${Array.from({ length: 30 }, (_, k) => `L${((k + 1) * 14.7).toFixed(0)} ${y(k + 1)}`).join("")}`;
  });
  return <svg className="pass-waves" viewBox="0 0 440 620" preserveAspectRatio="none" aria-hidden="true"><path d={lines.join("")} fill="none" stroke={colour} strokeWidth=".55" opacity=".36" /></svg>;
}
const code = (text: string) => text.normalize("NFD").replace(/[^A-Za-z0-9 ]/g, "").toUpperCase().replaceAll(" ", "<").padEnd(32, "<").slice(0, 32);

/** The away matches of a season as the stamps of a passport. */
export function Passport({ holder, visits, season, links }: { holder: Holder; visits: Visit[]; season: string; links: Record<number, string> }) {
  const motion = useMotionOn(), flat = useWidth() < 760;
  const [open, setOpen] = useState(0), [seen, setSeen] = useState(0), [picked, setPicked] = useState<Visit | null>(null);
  const book = useRef<HTMLDivElement>(null);
  const done = visits.filter((v) => v.score), line = ink(holder.leather), crest = footballCrestSrc(holder.id);
  const points = done.reduce((n, v) => n + (v.result === "W" ? 3 : v.result === "D" ? 1 : 0), 0), goals = done.reduce((n, v) => n + v.score![1], 0);
  const go = (to: number) => { setOpen(to); setSeen((s) => Math.max(s, to)); };

  // It opens by itself the first time it is on screen.
  useEffect(() => {
    const node = book.current!;
    let timer = 0;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      timer = window.setTimeout(() => { setOpen((v) => v || 1); setSeen((s) => Math.max(s, 1)); }, motion ? 500 : 0);
    }, { threshold: 0.45 });
    near.observe(node);
    return () => { near.disconnect(); clearTimeout(timer); };
  }, [motion]);

  // eslint-disable-next-line @next/next/no-img-element -- the style sheet stamps it in gold on the cover; it is the same small file as every crest
  const badge = crest && <img src={crest} alt="" />;
  const facts: [string, string][] = [
    ["Equipo", holder.name], ["Campo", `${holder.ground}, ${holder.city}`], ["Fundado", String(holder.founded)], ["Campos visitados", `${done.length} de ${visits.length}`],
    ["Puntos fuera", `${points} de ${done.length * 3}`], ["Goles fuera", String(goals)],
  ];
  const faces: { kind: string; body: ReactNode }[] = [
    { kind: "cover", body: <>{badge}<b>Pasaporte</b><span>{holder.name}<br />Temporada {season}</span></> },
    { kind: "card", body: (
      <>
        <Waves colour={line} seed={holder.id % 997} />
        <h3>Titular</h3>
        <div className="pass-photo">{badge}</div>
        <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
        <pre aria-hidden="true">{code(`P ${holder.city} ${holder.name}`)}{"\n"}{code(`${holder.tla ?? ""} ${season.replace("-", "")} ${done.length} ${points}`)}</pre>
      </>
    ) },
  ];
  for (let i = 0; i < visits.length; i += PER_PAGE) faces.push({ kind: "stamps", body: (
    <>
      <Waves colour={line} seed={i + 3} />
      {visits.slice(i, i + PER_PAGE).map((v, k) => <Stamp key={v.match} visit={v} place={k} holder={holder} onPick={() => setPicked(v)} />)}
      <span className="pass-number">{i / PER_PAGE + 1}</span>
    </>
  ) });
  if (faces.length % 2 === 0) faces.push({ kind: "stamps", body: <Waves colour={line} seed={40} /> });
  faces.push({ kind: "cover", body: null });
  const leaves = Array.from({ length: faces.length / 2 }, (_, i) => [faces[i * 2], faces[i * 2 + 1]]), last = leaves.length - 1;
  const turn = (by: number) => {
    if (flat) { const row = book.current!; row.scrollBy({ left: by * row.clientWidth * 0.86, behavior: motion ? "smooth" : "auto" }); return; }
    go(Math.min(last, Math.max(0, open + by)));
  };
  const link = picked && links[picked.match];
  return (
    <div className="pass">
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        {/* Uneven edges and worn ink */}
        <filter id="pass-ink" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="4" result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency=".045 .06" numOctaves="3" seed="9" /><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -2.6 2.42" /><feComposite in="d" operator="in" />
        </filter>
      </svg>
      <div className="pass-table">
        <div className="pass-book" ref={book} data-state={open === 0 ? "closed" : "open"} role="group" aria-label={`Pasaporte de ${holder.name}, temporada ${season}`} style={vars({ "--leather": holder.leather })}
          onClick={(e) => {
            if (flat || (e.target as Element).closest("button")) return;
            const box = book.current!.getBoundingClientRect();
            turn(open === 0 || e.clientX > box.left + box.width / 2 ? 1 : -1);
          }}>
          {leaves.map((sides, i) => (
            <div key={i} className="pass-leaf" data-turned={i < open || undefined} style={{ zIndex: i < open ? i + 1 : leaves.length * 2 - i }}>
              {sides.map((side, k) => (
                <div key={k} className={`pass-face pass-${side.kind}`} data-back={k === 1 || undefined} data-seen={(flat || seen >= i + k) || undefined} inert={!flat && (k ? i !== open - 1 : i !== open)} hidden={flat && !side.body}>
                  {side.body}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="pass-foot mk">
        <button type="button" className="mk-btn" disabled={!flat && open === 0} onClick={() => turn(-1)}>Página anterior</button>
        <button type="button" className="mk-btn mk-btn-solid" disabled={!flat && open >= last} onClick={() => turn(1)}>Pasar página</button>
        <p role="status">
          {picked ? <><b>{picked.ground}{picked.city && !picked.ground.includes(picked.city) ? `, ${picked.city}` : ""}</b> {said(picked, holder.short)}{picked.score ? "," : ". Se juega"} el {dayMonth(picked.date)}</> : <><b>{done.length} de {visits.length} campos</b> Pulsa un sello para ver el partido.</>}
          {link && <> <Link href={link}>Abrir el partido</Link></>}
        </p>
      </div>
    </div>
  );
}
