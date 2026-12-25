"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { spreadLabels } from "@/lib/chart";
import { useMotionOn } from "../immersive/kit";
import { useRoom } from "../immersive/use-width";

export type ClimbLine = {
  id: string;
  /** Written at the end of the line. */
  label: string;
  /** The same with less writing, for a phone. */
  short?: string;
  color: string;
  /** Total before the first match and after each one. */
  values: number[];
  dashed?: boolean;
  /** A step stays flat until the total changes: goals do not grow between matches. */
  step?: boolean;
  /** Where the line goes on if nothing changes, drawn as dots. */
  goesTo?: { at: number; value: number };
};
type Mark = { at: number; value: number; node: ReactNode };

const niceStep = (top: number, least: number) => [0.25, 0.5, 1, 2, 5, 10, 20, 25, 50].find((s) => s >= least && top / s <= 6) ?? 100;

/** Totals that grow match by match. The first line is the one that matters; the space up to `against` is filled. */
export function Climb({ lines, against, at, onAt, label, unit, marks = [], around = 330, even, decimals = 0 }: {
  lines: ClimbLine[];
  against?: string;
  at: number;
  onAt: (at: number) => void;
  label: string;
  unit: string;
  marks?: Mark[];
  /** Height of what surrounds the chart, so all of it fits in the window. */
  around?: number;
  /** Both lines matter the same, such as the two teams of a match. */
  even?: boolean;
  /** For totals that are not whole numbers. */
  decimals?: number;
}) {
  const motion = useMotionOn();
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(1000);
  const [seen, setSeen] = useState(false);
  const fills = useId();
  const room = useRoom(around, 300, 470);
  useEffect(() => {
    const size = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    const view = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setSeen(true); view.disconnect(); } }, { threshold: 0.35 });
    size.observe(host.current!);
    view.observe(host.current!);
    return () => { size.disconnect(); view.disconnect(); };
  }, []);

  const small = width < 600, height = small ? 340 : room, says = (line: ClimbLine) => (small && line.short) || line.label;
  const box = { left: 38, right: width - Math.min(small ? 120 : 210, (marks.length ? 44 : 32) + 7.6 * Math.max(...lines.map((line) => says(line).length))), top: 18, bottom: height - 34 };
  const [main] = lines, rival = lines.find((line) => line.id === against);
  const last = Math.max(1, ...lines.map((line) => Math.max(line.values.length - 1, line.goesTo?.at ?? 0)));
  const top = Math.max(1, ...lines.map((line) => Math.max(...line.values, line.goesTo?.value ?? 0)));
  const step = niceStep(top, decimals ? 0.25 : 1), ceiling = top * 1.04;
  const x = (t: number) => box.left + ((box.right - box.left) * t) / last;
  const y = (v: number) => box.bottom - ((box.bottom - box.top) * v) / ceiling;
  const path = (line: ClimbLine, from = 0, to = line.values.length - 1) => {
    let d = `M${x(from).toFixed(1)} ${y(line.values[from]).toFixed(1)}`;
    for (let i = from + 1; i <= to; i++) d += `${line.step ? `H${x(i).toFixed(1)}V` : `L${x(i).toFixed(1)} `}${y(line.values[i]).toFixed(1)}`;
    return d;
  };
  const shared = rival ? Math.min(main.values.length, rival.values.length) - 1 : 0;
  /** The space between both lines, apart for the stretches where each one is ahead. */
  const gaps = { ahead: "", behind: "" };
  if (rival) for (let i = 0; i < shared; i++) {
    const [a, b, c, d] = [main.values[i], main.values[main.step ? i : i + 1], rival.values[i + 1], rival.values[i]];
    gaps[a + b >= c + d ? "ahead" : "behind"] += `M${x(i)} ${y(a)}L${x(i + 1)} ${y(b)}V${y(c)}L${x(i)} ${y(d)}Z`;
  }
  const ends = lines.map((line) => ({ line, x: x(line.goesTo?.at ?? line.values.length - 1), y: y(line.goesTo?.value ?? line.values.at(-1)!) }));
  // Names of lines that end at the same height are pushed apart.
  const names = spreadLabels(ends.map((end) => ({ id: end.line.id, y: end.y + 5 })), 19, box.top + 8, box.bottom);
  const pick = (clientX: number) => {
    const bounds = host.current!.getBoundingClientRect();
    onAt(Math.max(0, Math.min(last, Math.round(((clientX - bounds.left - box.left) / (box.right - box.left)) * last))));
  };
  const every = last > 60 ? 15 : last > 24 ? 5 : last > 12 ? 4 : 2;
  const clear = marks.length ? 22 : 10;
  return (
    <div className="climb" data-motion={motion} data-seen={seen || undefined}>
      <div
        ref={host} className="climb-plot" style={{ height }}
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => { if (e.pointerType === "mouse" || e.buttons) pick(e.clientX); }}
      >
        <svg width={width} height={height} role="img" aria-label={label}>
          <defs>
            <linearGradient id={fills} x1="0" y1="0" x2="0" y2="1"><stop stopColor={main.color} stopOpacity=".5" /><stop offset="1" stopColor={main.color} stopOpacity="0" /></linearGradient>
          </defs>
          {Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step).map((v) => (
            <g key={v}><path className="climb-grid" d={`M${box.left} ${y(v)}H${box.right}`} /><text x={box.left - 10} y={y(v) + 5} textAnchor="end">{v.toLocaleString("es-ES")}</text></g>
          ))}
          {Array.from({ length: last + 1 }, (_, i) => i).filter((i) => i > 0 && i % every === 0 && x(i) > box.left + 72).map((i) => <text key={i} x={x(i)} y={height - 9} textAnchor="middle">{i}</text>)}
          <text x={box.left} y={height - 9} textAnchor="start">{unit}</text>
          <g className="climb-lines" fill="none" strokeLinejoin="round" strokeLinecap="round">
            {rival
              ? Object.entries(gaps).map(([side, d]) => <path key={side} className="climb-gap" data-side={side} d={d} />)
              : <path d={`${path(main)}V${box.bottom}H${x(0)}Z`} fill={`url(#${fills})`} />}
            {lines.filter((line) => line !== main && !(even && line === rival)).map((line) => (
              <path key={line.id} d={path(line)} stroke={line.color} strokeWidth={line.id === against ? 3.5 : 2.2} strokeDasharray={line.dashed ? "2 7" : undefined} />
            ))}
            {lines.map((line) => line.goesTo && (
              <path key={line.id} className="climb-goes" d={`M${x(line.values.length - 1)} ${y(line.values.at(-1)!)}L${x(line.goesTo.at)} ${y(line.goesTo.value)}`} stroke={line.color} />
            ))}
            {(even && rival ? [rival, main] : [main]).map((line) => (
              <g key={line.id}><path d={path(line)} stroke={line.color} strokeWidth="11" /><path d={path(line)} stroke="#fff" strokeWidth="3" /></g>
            ))}
          </g>
          <path className="climb-now" d={`M${x(at)} ${box.top}V${box.bottom}`} />
          {ends.map(({ line, x: end }) => (
            <g key={line.id}><path d={`M${end + clear} ${names.get(line.id)! - 12}v15`} stroke={line.color} strokeWidth="4" /><text className="climb-name" x={end + clear + 7} y={names.get(line.id)}>{says(line)}</text></g>
          ))}
        </svg>
        {marks.map((mark, i) => <span key={i} className="climb-mark" style={{ transform: `translate(${x(mark.at)}px, ${y(mark.value)}px)` }}>{mark.node}</span>)}
        {lines.map((line) => line.values[at] !== undefined && (
          <i key={line.id} className="climb-dot" data-main={line === main || even || undefined} style={{ background: line.color, transform: `translate(${x(at)}px, ${y(line.values[at])}px)` }} />
        ))}
      </div>
      <input type="range" min={0} max={last} value={at} aria-label={unit} aria-valuetext={`${at} de ${last}`} onChange={(e) => onAt(Number(e.target.value))} />
    </div>
  );
}
