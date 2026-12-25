"use client";

import { useEffect, useRef, useState } from "react";
import { FEWER, type Entry } from "@/lib/league-cross";
import type { SheetLine } from "@/lib/sheet-line";
import { FootballTeamLogo } from "../TeamCrest";

/**
 * Every statistic is a line with everybody on it, first to the right. A thread sews together the places of one of them,
 * and the one of whoever it is compared with. Colours come from `--me` and `--other`.
 */
export function SheetRows({ lines, me, other, metric, dense = false, name, show, names, onSeen, onChoose, onRival }: {
  lines: SheetLine[];
  me: Pick<Entry, "id" | "name" | "localId">;
  other: number | null;
  metric: string;
  /** Lower rows, for long lists. */
  dense?: boolean;
  name: (key: string) => string;
  show: (key: string, value: number | null | undefined) => string;
  names: (entry: Pick<Entry, "id" | "name">) => string;
  onSeen: (id: number | null) => void;
  onChoose: (key: string) => void;
  onRival: (id: number) => void;
}) {
  const host = useRef<HTMLDivElement>(null), [width, setWidth] = useState(820), [tag, setTag] = useState<{ row: number; id: number } | null>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(host.current!);
    return () => observer.disconnect();
  }, []);
  const small = width < 560, row = small ? 78 : dense ? 47 : 58, from = small ? 22 : 214, to = Math.max(from + 40, width - (small ? 22 : 132)), line = (i: number) => i * row + (small ? 56 : row / 2);
  const x = ({ key, low, high }: SheetLine, v: number) => {
    const share = high > low ? Math.min(1, Math.max(0, (v - low) / (high - low))) : 0.5;
    return from + (to - from) * (FEWER.has(key) ? 1 - share : share);
  };
  const valueOf = (l: SheetLine, id: number) => (id === me.id ? l.value : l.known.find((t) => t.id === id)?.values[l.key]) ?? null;
  const thread = (id: number) => {
    const points = lines.flatMap((l, i) => { const v = valueOf(l, id); return v === null ? [] : [[x(l, v), line(i)] as const]; });
    // Each stretch leaves and arrives upright, like a stitch.
    return points.map(([px, py], i) => (i ? `C${points[i - 1][0]} ${(points[i - 1][1] + py) / 2} ${px} ${(points[i - 1][1] + py) / 2} ${px} ${py}` : `M${px} ${py}`)).join("");
  };
  const near = (clientX: number, i: number): Entry | null => {
    const px = clientX - host.current!.getBoundingClientRect().left, l = lines[i];
    const best = l.known.filter((t) => t.id !== me.id).reduce<{ t: Entry; far: number } | null>((a, t) => { const far = Math.abs(x(l, t.values[l.key]) - px); return !a || far < a.far ? { t, far } : a; }, null);
    return best && best.far < 16 ? best.t : null;
  };
  const point = (at: { row: number; id: number } | null) => { setTag(at); onSeen(at?.id ?? null); };
  return (
    <div className="sheet-rows" ref={host} data-small={small || undefined} style={{ height: lines.length * row }} onPointerLeave={() => point(null)}>
      <svg width={width} height={lines.length * row} aria-hidden="true">
        {lines.map((l, i) => (
          <g key={l.key}>
            <path className="sheet-line" d={`M${from} ${line(i)}H${to}`} />
            <path className="sheet-mean" d={`M${x(l, l.mean)} ${line(i) - 9}v18`} />
            {l.known.map((t) => <circle key={t.id} r={t.id === other ? 7 : l.known.length > 40 ? 4 : 5} cy={line(i)} style={{ transform: `translateX(${x(l, t.values[l.key]).toFixed(1)}px)`, fill: t.id === other ? "var(--other)" : undefined }} />)}
          </g>
        ))}
        {other !== null && <path className="sheet-thread" d={thread(other)} stroke="var(--other)" strokeWidth="3" />}
        <path className="sheet-thread" d={thread(me.id)} stroke="#06130b" strokeWidth="12" opacity=".5" />
        <path className="sheet-thread" d={thread(me.id)} stroke="var(--me)" strokeWidth="8" />
        <path className="sheet-thread" d={thread(me.id)} stroke="#fff" strokeWidth="2.5" />
      </svg>
      {lines.map((l, i) => {
        const [first] = l.best, mark = (who: Pick<Entry, "id" | "name" | "localId"> | undefined, size: number, kind: string) => {
          const v = who && valueOf(l, who.id);
          return v != null && <i key={kind} data-kind={kind} style={{ transform: `translate(${x(l, v).toFixed(1)}px, ${line(i) - i * row}px)` }}><FootballTeamLogo id={who!.localId} name={who!.name} size={size} /></i>;
        };
        const named = tag?.row === i ? l.known.find((t) => t.id === tag.id) : null;
        return (
          <button
            key={l.key} type="button" aria-pressed={l.key === metric} style={{ top: i * row, height: row }}
            aria-label={`${name(l.key)}: ${show(l.key, l.value)}${l.place ? `, ${l.place}.º de ${l.known.length}` : ""}. El primero, ${names(first)}, ${show(l.key, first.values[l.key])}`}
            onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const t = near(e.clientX, i); if (t?.id !== tag?.id || tag?.row !== i) point(t ? { row: i, id: t.id } : null); }}
            onClick={(e) => { onChoose(l.key); const t = e.detail ? near(e.clientX, i) : null; if (t) onRival(t.id); }}
          >
            <span>{name(l.key)}</span>
            {first.id !== me.id && first.id !== other && mark(first, 20, "first")}
            {other !== null && mark(l.known.find((t) => t.id === other), dense ? 22 : 26, "other")}
            {mark(me, dense ? 26 : 32, "me")}
            {named && <em aria-hidden="true" style={{ transform: `translate(${Math.min(width - 90, Math.max(90, x(l, named.values[l.key]))).toFixed(1)}px, ${line(i) - i * row}px)` }}>{names(named)} <b>{show(l.key, named.values[l.key])}</b></em>}
            <b>{show(l.key, l.value)}<small>{other !== null ? show(l.key, valueOf(l, other)) : l.place ? `${l.place}.º` : ""}</small></b>
          </button>
        );
      })}
    </div>
  );
}
