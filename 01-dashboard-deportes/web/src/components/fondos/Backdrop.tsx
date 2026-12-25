"use client";

import { useEffect, useRef } from "react";
import { linear, paint } from "./paint";
import { fragment, type Place } from "./scenes";

/**
 * The living ground of a section. `inside` keeps it within a detail page that
 * paints its own background; without WebGL the CSS ground underneath stays.
 */
export function Backdrop({ place, one = "#145c39", two = "#ffd35a", inside = false }: { place: Place; one?: string; two?: string; inside?: boolean }) {
  const host = useRef<HTMLCanvasElement>(null);
  useEffect(() => paint(host.current!, fragment(place), (gl, at) => {
    gl.uniform3fv(at("one"), linear(one));
    gl.uniform3fv(at("two"), linear(two));
  }), [place, one, two]);
  return <div className={inside ? "ficha-cloth" : "fondo"} aria-hidden="true"><canvas ref={host} /></div>;
}
