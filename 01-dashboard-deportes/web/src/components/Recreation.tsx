"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { kitsFor } from "@/lib/cloth";
import type { TeamKey } from "@/lib/club-colors";
import type { FootballShot } from "@/lib/football-events";
import { recreate } from "@/lib/recreation";
import { has3d } from "./fichas/ShotStage";
import { Segmented, useMotionOn } from "./immersive/kit";
import type { CameraName, RecreationScene } from "./recreation/scene";
import { ShotView } from "./ShotReplay";

/** The one that shoots and the one that defends. */
type Teams = { team: TeamKey | null; rival: TeamKey | null };
const noWatch = () => () => {};

/** The shot played again by figures. `run` plays it once more; without WebGL it is drawn flat. */
export function Recreation({ shot, team, rival, run = 0, camera = "tirador", label, bar = false }: Teams & {
  shot: FootballShot;
  run?: number;
  camera?: CameraName;
  label: string;
  /** With a bar to stop the shot at any moment. */
  bar?: boolean;
}) {
  const motion = useMotionOn(), can3d = useSyncExternalStore(noWatch, has3d, () => true);
  const host = useRef<HTMLDivElement>(null), moment = useRef<HTMLInputElement>(null);
  const [scene, setScene] = useState<RecreationScene | null>(null), [broken, setBroken] = useState(false);
  const play = useMemo(() => recreate(shot), [shot]), kits = useMemo(
    () => kitsFor({ id: team?.id, name: team?.name }, { id: rival?.id, name: rival?.name }),
    [team?.id, team?.name, rival?.id, rival?.name],
  );
  const drawn = can3d && !broken && play !== null;
  useEffect(() => {
    if (!drawn) return;
    let made: RecreationScene | null = null, gone = false;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      near.disconnect();
      import("./recreation/scene")
        .then(({ createRecreation }) => createRecreation(host.current!, { motion, small: innerWidth < 760, hoarding: "Marcador",
          onTime: (at) => { if (moment.current) moment.current.value = String(at); } }))
        .then((ready) => { if (gone) ready.dispose(); else { made = ready; setScene(ready); } })
        .catch(() => { if (!gone) setBroken(true); });
    });
    near.observe(host.current!);
    return () => { gone = true; near.disconnect(); made?.dispose(); setScene(null); };
  }, [drawn, motion]);
  useEffect(() => { if (play) scene?.show(play, kits); }, [scene, play, kits]);
  useEffect(() => { scene?.look(camera); }, [scene, camera]);
  useEffect(() => { scene?.play(); }, [scene, play, run]);
  if (!drawn) return <ShotView key={run} shot={shot} />;
  return (
    <>
      <div ref={host} role="img" aria-label={label} className="recreation" data-ready={scene !== null || undefined} />
      {bar && <input ref={moment} type="range" className="recreation-moment" min={0} max={1} step={0.002} defaultValue={0} aria-label="Momento del remate" onInput={(e) => scene?.seek(Number(e.currentTarget.value))} />}
    </>
  );
}

const CAMERAS: [CameraName, string][] = [["tirador", "Con el tirador"], ["portero", "Con el portero"], ["lateral", "De lado"]];

/** The same, as big as the window allows, with its cameras. */
export function RecreationDialog({ open, onClose, title, subtitle, shot, team, rival, facts, nav }: Teams & {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  shot: FootballShot;
  facts: [string, string][];
  /** Buttons to the shots before and after. */
  nav?: ReactNode;
}) {
  const [run, setRun] = useState(0), [camera, setCamera] = useState<CameraName>("tirador");
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="recreation-dialog mk">
        <div className="recreation-head">
          <div>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{subtitle}</DialogDescription>
          </div>
          <DialogClose className="mk-btn">Cerrar</DialogClose>
        </div>
        <Recreation shot={shot} team={team} rival={rival} run={run} camera={camera} bar label={`Recreación del remate: ${title}, ${subtitle}`} />
        <div className="recreation-bar">
          <Segmented label="Cámara" value={camera} onChange={setCamera} options={CAMERAS} />
          {nav}
          <button type="button" className="mk-btn mk-btn-solid" onClick={() => setRun(run + 1)}>Repetir</button>
        </div>
        <dl>{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
        <p>El sitio, el destino, la parte del cuerpo y el resultado son datos. La carrera, el portero y los rivales son una recreación. Arrastra para girar la cámara.</p>
      </DialogContent>
    </Dialog>
  );
}
