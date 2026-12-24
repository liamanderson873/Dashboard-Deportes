"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMotionOn } from "../immersive/kit";
import type { SceneShot, SceneView, ShotScene } from "./shot-scene";

export type StageShot = SceneShot & {
  /** What the label over the shot says. */
  title: string;
  detail: string;
};
export type StagePick = { title: string; subtitle: string; rows: [string, string][]; links: { href: string; label: string }[] };

let known: boolean | undefined;
/** Whether the browser can draw the 3D scene; asked once. */
export function has3d() {
  known ??= typeof WebGL2RenderingContext !== "undefined" && document.createElement("canvas").getContext("webgl2") !== null;
  return known;
}

/** The selection's shots in the stadium. The shot list and the table below give the same facts without a mouse. */
export function ShotStage({ shots, view, picked, pick, onPick, onFail }: {
  shots: StageShot[];
  view: SceneView;
  picked: string;
  pick: StagePick | null;
  onPick: (key: string) => void;
  onFail: () => void;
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
          motion,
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
  useEffect(() => { scene?.play(picked || null); }, [scene, picked, list]);

  // One by one: the goals first, then the ones on target. The list already comes from best chance to worst.
  const playable = (["goal", "target", "off"] as const).flatMap((kind) => list.filter((s) => s.end && s.kind === kind));
  const step = (by: number) => {
    const at = playable.findIndex((s) => s.key === picked);
    onPick(playable[(at + by + playable.length) % playable.length].key);
  };
  const hovered = label && !picked ? list.find((s) => s.key === label.key) : null;
  return (
    <div className="ficha-stage" data-ready={scene !== null || undefined} onKeyDown={(e) => { if (e.key === "Escape") onPick(""); }}>
      <div className="ficha-stage-canvas" ref={host} />
      {hovered && <p className="ficha-stage-label" aria-hidden="true" style={{ left: label!.x, top: label!.y }}><b>{hovered.title}</b>{hovered.detail}</p>}
      {pick && (
        <div className="ficha-stage-pick" aria-live="polite">
          <h4>{pick.title}</h4>
          <p>{pick.subtitle}</p>
          <dl>{pick.rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {pick.links.length > 0 && <p>{pick.links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}</p>}
        </div>
      )}
      <div className="ficha-stage-bar">
        {!picked && playable.length > 0 && <p>{view === "goal" ? "Cada punto es donde cruzó o iba a cruzar la línea de gol." : "Arrastra para girar el campo y pulsa un tiro para verlo."}</p>}
        {picked && <button type="button" onClick={() => step(-1)}>Anterior</button>}
        {playable.length > 0 && (
          <button key="main" type="button" className="is-main" ref={main} onClick={() => (picked ? scene?.play(picked) : onPick(playable[0].key))}>
            {picked ? "Repetir tiro" : "Ver los tiros uno a uno"}
          </button>
        )}
        {picked && <button type="button" onClick={() => step(1)}>Siguiente</button>}
        {picked && <button type="button" onClick={() => { onPick(""); main.current?.focus(); }}>Ver todos</button>}
      </div>
    </div>
  );
}
