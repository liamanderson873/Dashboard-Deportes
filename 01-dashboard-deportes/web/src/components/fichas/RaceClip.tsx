"use client";

import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { useEffect, useRef, useState } from "react";
import { Segmented, useMotionOn } from "../immersive/kit";
import { clipFormat, paintClip, SHAPES, type ClipRace, type Shape } from "./race-clip";

type Clip = { url: string; mp4: boolean; megabytes: number; width: number; height: number };
type Take = { recorder: MediaRecorder; parts: Blob[] };

/** Makes a clip of the race in the browser itself: what is on the canvas is what gets recorded. */
export default function RaceClip({ race, onClose }: { race: ClipRace; onClose: () => void }) {
  const motion = useMotionOn();
  const [shape, setShape] = useState<Shape>("vertical"), [seconds, setSeconds] = useState(12);
  const [left, setLeft] = useState<number | null>(null), [clip, setClip] = useState<Clip | null>(null), [failed, setFailed] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null), clock = useRef(0), take = useRef<Take | null>(null);
  const [width, height] = SHAPES[shape], recording = left !== null;

  // The preview goes round and round; while recording it is played once, and the recorder follows it.
  useEffect(() => {
    const node = canvas.current!, g = node.getContext("2d")!, font = getComputedStyle(node).fontFamily, turf = new Image();
    let frame = 0, last = 0, dead = false;
    clock.current = 0;
    const tick = (now: number) => {
      clock.current += last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const taking = take.current;
      if (taking) setLeft(Math.max(0, Math.ceil(seconds - clock.current)));
      const at = taking ? Math.min(clock.current, seconds) : motion ? clock.current % (seconds + 1) : seconds;
      paintClip(g, race, turf, { shape, seconds, at, font });
      if (taking && clock.current >= seconds + 0.1 && taking.recorder.state !== "inactive") taking.recorder.stop();
      if (!dead) frame = requestAnimationFrame(tick);
    };
    turf.src = "/immersive/turf.jpg";
    void turf.decode().then(() => { if (!dead) frame = requestAnimationFrame(tick); }).catch(() => setFailed("No se ha podido cargar el césped. Cierra y vuelve a abrir."));
    return () => { dead = true; cancelAnimationFrame(frame); };
  }, [race, shape, seconds, motion]);
  // In a hidden tab nothing is drawn, so the recording waits too.
  useEffect(() => {
    const wait = () => {
      const recorder = take.current?.recorder;
      if (document.hidden && recorder?.state === "recording") recorder.pause();
      else if (!document.hidden && recorder?.state === "paused") recorder.resume();
    };
    document.addEventListener("visibilitychange", wait);
    return () => { document.removeEventListener("visibilitychange", wait); const old = take.current; take.current = null; if (old && old.recorder.state !== "inactive") old.recorder.stop(); };
  }, []);
  useEffect(() => () => { if (clip) URL.revokeObjectURL(clip.url); }, [clip]);

  const record = () => {
    const kind = clipFormat();
    if (!kind) { setFailed("Este navegador no puede grabar vídeo. Prueba con Chrome, Edge o Safari."); return; }
    const stream = canvas.current!.captureStream(30), recorder = new MediaRecorder(stream, { mimeType: kind, videoBitsPerSecond: 9e6 }), taking: Take = { recorder, parts: [] };
    recorder.ondataavailable = (e) => { if (e.data.size) taking.parts.push(e.data); };
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      // Closed halfway: there is nothing to show.
      if (take.current !== taking) return;
      take.current = null;
      clock.current = 0;
      setLeft(null);
      const file = new Blob(taking.parts, { type: kind });
      if (!file.size) { setFailed("El navegador no ha grabado nada. Inténtalo otra vez."); return; }
      setClip({ url: URL.createObjectURL(file), mp4: kind.startsWith("video/mp4"), megabytes: file.size / 1e6, width, height });
    };
    setFailed("");
    setClip(null);
    setLeft(seconds);
    clock.current = 0;
    take.current = taking;
    recorder.start();
  };
  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent className="recreation-dialog clip mk">
        <div className="recreation-head">
          <div>
            <DialogTitle>Vídeo de la carrera</DialogTitle>
            <DialogDescription>{race.league} {race.season}. Se graba en tu navegador y no se sube a ningún sitio.</DialogDescription>
          </div>
          <DialogClose className="mk-btn">Cerrar</DialogClose>
        </div>
        <fieldset className="recreation-bar" disabled={recording}>
          <Segmented label="Formato" value={shape} onChange={(next) => { setShape(next); setClip(null); }} options={[["vertical", "Vertical"], ["cuadrado", "Cuadrado"], ["horizontal", "Horizontal"]]} />
          <Segmented label="Duración" value={seconds} onChange={(next) => { setSeconds(next); setClip(null); }} options={[[8, "8 s"], [12, "12 s"], [16, "16 s"]]} />
          <button type="button" className="mk-btn mk-btn-solid" onClick={record}>{recording ? `Grabando, ${left} s` : clip ? "Grabar otro" : "Grabar vídeo"}</button>
        </fieldset>
        <div className="clip-stage">
          <div className="clip-frame" data-shape={shape}><canvas ref={canvas} width={width} height={height} role="img" aria-label={`Carrera por puntos de ${race.league} en formato ${shape}`} /></div>
          <div className="clip-out" aria-live="polite">
            {clip ? (
              <>
                <video src={clip.url} controls loop muted playsInline autoPlay={motion} aria-label="Tu vídeo" />
                <a className="mk-btn" href={clip.url} download={`${race.league} ${race.season}.${clip.mp4 ? "mp4" : "webm"}`}>Guardar vídeo</a>
                <p>{clip.mp4 ? "MP4" : "WebM"}, {clip.megabytes.toLocaleString("es-ES", { maximumFractionDigits: 1 })} MB, {clip.width} × {clip.height}</p>
              </>
            ) : failed ? <p role="alert">{failed}</p>
              : recording ? <><p>Grabando la carrera.</p><progress max={seconds} value={seconds - left} aria-label="Grabación" /></>
              : <p>Esto es lo que se graba. Cuando acabe, tu vídeo sale aquí.</p>}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
