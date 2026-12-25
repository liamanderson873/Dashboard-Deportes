"use client";

import { useEffect, useRef } from "react";
import { lookOf } from "@/lib/league-look";
import { pitchScene, type Drawing } from "./field";
import { grassPhoto, linear, paint } from "./paint";

/** Ground of a league page: its own pitch, with the content lying between the touchlines. */
export function Pitch({ slug, drawing }: { slug: string; drawing: Drawing }) {
  const host = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = host.current!;
    return paint(canvas, pitchScene(slug, drawing), (gl, at, again) => {
      grassPhoto(gl, at, again);
      gl.uniform3fv(at("one"), linear(lookOf(slug).lit));
      const lane = at("lane");
      return () => {
        // The column of content, measured in the units of the drawing.
        const box = document.querySelector(".stand-plate")?.getBoundingClientRect(), { clientWidth: w, clientHeight: h } = canvas;
        const wide = box && w >= 1100 ? box : { left: -60, width: w + 120 };
        gl.uniform2f(lane, ((wide.left + wide.width / 2 - w / 2) / h) * 2, (wide.width + 44) / h);
      };
    });
  }, [slug, drawing]);
  return <div className="fondo" aria-hidden="true"><canvas ref={host} /></div>;
}
