"use client";

import Link from "@/components/Link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { kitsFor } from "@/lib/cloth";
import { vars } from "@/lib/css-vars";
import type { FootballShot } from "@/lib/football-events";
import { recreate } from "@/lib/recreation";
import { useMotionOn } from "../immersive/kit";
import type { SceneShot, SceneView, ShotScene } from "./shot-scene";

export type StageShot = SceneShot & {
  /** What the label over the shot says. */
  title: string;
  detail: string;
  /** Match it belongs to, for the strip under the pitch. */
  match: string;
  rival: string;
  /** Second team of a match: its bars hang. */
  below: boolean;
  /** Place in time. */
  order: number;
  /** What the provider says of it, and who plays: enough to act it out. */
  shot: FootballShot;
  team: string | null;
  against: string | null;
};
export type StagePick = { title: string; subtitle: string; rows: [string, string][]; links: { href: string; label: string }[] };

let known: boolean | undefined;
/** Whether the browser can draw the 3D scene; asked once. */
export function has3d() {
  known ??= typeof WebGL2RenderingContext !== "undefined" && document.createElement("canvas").getContext("webgl2") !== null;
  return known;
}

/** Colour of the club whose page it is; grass where two teams share it. */
const tintOf = (element: HTMLElement) => {
  const club = getComputedStyle(element).getPropertyValue("--club").trim();
  return element.closest(".ficha-jugador, .ficha-equipo") && /^#[\da-f]{6}$/i.test(club) ? club : "#1f9d5c";
};

/** Every shot in the order it came: the higher the bar, the better the chance. Pointing at one lights it on the pitch. */
function ShotTape({ shots, lit, picked, onPoint, onPick }: {
  shots: StageShot[]; lit: string; picked: string; onPoint: (key: string | null) => void; onPick: (key: string) => void;
}) {
  const matches: { id: string; rival: string; shots: StageShot[] }[] = [];
  for (const shot of shots) {
    if (matches.at(-1)?.id !== shot.match) matches.push({ id: shot.match, rival: shot.rival, shots: [] });
    matches.at(-1)!.shots.push(shot);
  }
  const both = shots.some((s) => s.below) && shots.some((s) => !s.below);
  // The list of shots and the table under it say the same to keyboards and screen readers.
  return (
    <div className="ficha-tape" aria-hidden="true" data-both={both || undefined} onPointerLeave={() => onPoint(null)}>
      {matches.map((match) => (
        <div key={match.id} style={{ flexGrow: match.shots.length }}>
          <ol>
            {match.shots.map((s) => (
              <li key={s.key} data-kind={s.kind} data-below={(both && s.below) || undefined} data-on={s.key === (picked || lit) || undefined}
                onPointerEnter={() => onPoint(s.key)} onClick={() => { if (s.end) onPick(s.key); }}>
                <i style={vars({ "--h": Math.round(7 + 93 * Math.sqrt(s.xg ?? 0.02)), "--bar": s.colour ?? undefined })} />
              </li>
            ))}
          </ol>
          {matches.length > 1 && <span>{match.rival}</span>}
        </div>
      ))}
    </div>
  );
}

/** The selection's shots over the pitch. The shot list and the table below give the same facts without a mouse. */
export function ShotStage({ shots, view, picked, pick, onPick, onFail, onRecreate }: {
  shots: StageShot[];
  view: SceneView;
  picked: string;
  pick: StagePick | null;
  onPick: (key: string) => void;
  onFail: () => void;
  /** Opens the picked shot as big as the window. */
  onRecreate: () => void;
}) {
  const motion = useMotionOn();
  const host = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLButtonElement>(null);
  const [scene, setScene] = useState<ShotScene | null>(null);
  const [label, setLabel] = useState<{ key: string; x: number; y: number } | null>(null);
  const events = useRef({ onPick, onFail });
  useEffect(() => { events.current = { onPick, onFail }; });

  useEffect(() => {
    let made: ShotScene | null = null, gone = false;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      import("./shot-scene")
        .then(({ createShotScene }) => createShotScene(host.current!, {
          motion, tint: tintOf(host.current!),
          onPick: (key) => { if (key) events.current.onPick(key); },
          onHover: (key, x, y) => setLabel(key ? { key, x, y } : null),
        }))
        .then((ready) => { if (gone) ready.dispose(); else { made = ready; setScene(ready); } })
        .catch(() => { if (!gone) events.current.onFail(); });
    }, { rootMargin: "300px" });
    near.observe(host.current!);
    return () => { gone = true; near.disconnect(); made?.dispose(); setScene(null); };
  }, [motion]);

  // Same shots, same scene: only a change of selection redraws them.
  const drawn = JSON.stringify(shots);
  const list = useMemo(() => JSON.parse(drawn) as StageShot[], [drawn]);
  useEffect(() => { scene?.setShots(list); }, [scene, list]);
  useEffect(() => { scene?.setView(view); }, [scene, view]);
  const replay = useCallback(() => {
    const one = list.find((s) => s.key === picked), play = one ? recreate(one.shot) : null;
    scene?.play(picked || null, play && { play, kits: kitsFor({ name: one!.team ?? undefined }, { name: one!.against ?? undefined }) });
  }, [scene, picked, list]);
  useEffect(replay, [replay]);

  // One by one: the goals first, then the ones on target. The list already comes from best chance to worst.
  const playable = (["goal", "target", "off"] as const).flatMap((kind) => list.filter((s) => s.end && s.kind === kind));
  const step = (by: number) => {
    const at = playable.findIndex((s) => s.key === picked);
    onPick(playable[(at + by + playable.length) % playable.length].key);
  };
  const [taped, setTaped] = useState("");
  const point = (key: string | null) => { setTaped(key ?? ""); scene?.point(key); };
  const fromTape = !picked && !label ? list.find((s) => s.key === taped) : null;
  const inOrder = useMemo(() => [...list].sort((a, b) => a.order - b.order), [list]);
  const hovered = label && !picked ? list.find((s) => s.key === label.key) : null;
  return (
    <>
    <div className="ficha-stage" data-ready={scene !== null || undefined} onKeyDown={(e) => { if (e.key === "Escape") onPick(""); }}>
      <div className="ficha-stage-canvas" ref={host} />
      {hovered && <p className="ficha-stage-label" aria-hidden="true" style={{ left: label!.x, top: label!.y }}><b>{hovered.title}</b>{hovered.detail}</p>}
      {fromTape && <p className="ficha-stage-said" aria-hidden="true"><b>{fromTape.title}</b>{fromTape.detail}</p>}
      {pick && (
        <div className="ficha-stage-pick" aria-live="polite">
          <h4>{pick.title}</h4>
          <p>{pick.subtitle}</p>
          <dl>{pick.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {pick.links.length > 0 && <p>{pick.links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}</p>}
        </div>
      )}
      <div className="ficha-stage-bar">
        {!picked && playable.length > 0 && <p>{view === "goal" ? "Cada punto es donde cruzó o iba a cruzar la línea de gol." : "Cuanto más alta la columna, mejor la ocasión. Pulsa una para ver el tiro."}</p>}
        {picked && <button type="button" onClick={onRecreate}>Verlo en grande</button>}
        {picked && <button type="button" onClick={() => step(-1)}>Anterior</button>}
        {playable.length > 0 && (
          <button key="main" type="button" className="is-main" ref={main} onClick={() => (picked ? replay() : onPick(playable[0].key))}>
            {picked ? "Repetir tiro" : "Ver los tiros uno a uno"}
          </button>
        )}
        {picked && <button type="button" onClick={() => step(1)}>Siguiente</button>}
        {picked && <button type="button" onClick={() => { onPick(""); main.current?.focus(); }}>Ver todos</button>}
      </div>
    </div>
    <ShotTape shots={inOrder} lit={label?.key ?? taped} picked={picked} onPoint={point} onPick={onPick} />
    </>
  );
}
