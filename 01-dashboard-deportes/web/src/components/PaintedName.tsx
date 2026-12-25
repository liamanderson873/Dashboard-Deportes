"use client";

import { useEffect, useRef } from "react";
import { lookOf } from "@/lib/league-look";
import { nameScene } from "./fondos/field";
import { grassPhoto, linear, paint, picture } from "./fondos/paint";

/** The name of the league painted on its own grass. The blades part under the pointer. */
export function PaintedName({ slug }: { slug: string }) {
  const host = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = host.current!, look = lookOf(slug);
    let dead = false, stop = () => {};
    void document.fonts.ready.then(() => {
      if (dead) return;
      stop = paint(canvas, nameScene(slug), (gl, at, again) => {
        grassPhoto(gl, at, again);
        picture(gl, 1);
        gl.uniform1i(at("word"), 1);
        gl.uniform3fv(at("one"), linear(look.lit));
        const scale = at("scale");
        return () => {
          const { clientWidth: w, clientHeight: h } = canvas;
          gl.uniform1f(scale, h / 640);
          picture(gl, 1, letters(w < 700 ? look.short ?? look.word : look.word, w, h, getComputedStyle(canvas).fontFamily));
        };
      });
    });
    return () => { dead = true; stop(); };
  }, [slug]);
  return <canvas ref={host} className="painted-name" aria-hidden="true" />;
}

/** The word in red over its outline in green, as the shader reads it. */
function letters(word: string, w: number, h: number, family: string) {
  const sheet = document.createElement("canvas"), pen = sheet.getContext("2d")!;
  [sheet.width, sheet.height] = [Math.round(w * 1.4), Math.round(h * 1.4)];
  pen.fillStyle = "#000";
  pen.fillRect(0, 0, sheet.width, sheet.height);
  pen.font = `italic 900 ${sheet.height * 0.98}px ${family}`;
  const long = pen.measureText(word).width, narrow = Math.min(1.12, (sheet.width * (w < 700 ? 0.8 : 0.74)) / long);
  pen.textAlign = "center";
  pen.lineJoin = "round";
  pen.globalCompositeOperation = "lighter";
  pen.translate(sheet.width / 2, sheet.height * 0.845);
  pen.scale(narrow, 1);
  pen.lineWidth = sheet.height * 0.085;
  pen.strokeStyle = pen.fillStyle = "#0f0";
  pen.strokeText(word, 0, 0);
  pen.fillText(word, 0, 0);
  pen.fillStyle = "#f00";
  pen.fillText(word, 0, 0);
  return sheet;
}
