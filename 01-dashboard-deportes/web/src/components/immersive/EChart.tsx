"use client";

import { LineChart, ScatterChart } from "echarts/charts";
import { GridComponent, MarkLineComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { LabelLayout } from "echarts/features";
import { SVGRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

echarts.use([LineChart, ScatterChart, GridComponent, TooltipComponent, MarkLineComponent, LabelLayout, SVGRenderer]);

/** Checked for contrast and colour blindness on the white cards. */
export const INK = {
  ink: "#16201a", muted: "#56625b", grid: "#e3e8e4", quiet: "#c3ccc6", surface: "#fff",
  series: ["#a8163f", "#2a5fc4", "#b86e00"], home: "#2a66b8", away: "#c2570c", accent: "#0e7a48",
} as const;

const label = { color: INK.muted, fontSize: 14 };
export const axis = (name: string, side: "x" | "y") => ({
  type: "value" as const,
  name,
  nameLocation: side === "x" ? ("middle" as const) : ("end" as const),
  nameGap: side === "x" ? 30 : 14,
  nameTextStyle: { ...label, align: side === "x" ? ("center" as const) : ("left" as const) },
  axisLabel: label,
  axisLine: { show: side === "x", lineStyle: { color: INK.quiet } },
  axisTick: { show: false },
  splitLine: { show: side === "y", lineStyle: { color: INK.grid } },
});
export const tooltip = {
  backgroundColor: INK.surface, borderColor: INK.quiet, borderWidth: 1, padding: [8, 12],
  textStyle: { color: INK.ink, fontSize: 15 }, confine: true, transitionDuration: 0,
};
/** Names come from the provider and tooltips are HTML. */
export const safe = (text: string) => echarts.format.encodeHTML(text);

type Click = { seriesName?: string; data?: unknown };
export function EChart({ option, height, label: text, onClick }: {
  /** Keep it stable (useMemo or useCallback): a new function redraws the chart. */
  option: (width: number) => echarts.EChartsCoreOption;
  height: number | string;
  label: string;
  onClick?: (event: Click) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const click = useRef(onClick);
  useEffect(() => { click.current = onClick; }, [onClick]);
  const chart = useRef<echarts.ECharts | null>(null);
  const drawn = useRef("");
  useEffect(() => {
    const element = host.current!;
    const instance = echarts.init(element, undefined, { renderer: "svg" });
    instance.on("click", (event) => click.current?.(event as Click));
    chart.current = instance;
    drawn.current = "";
    return () => { chart.current = null; instance.dispose(); };
  }, []);
  useEffect(() => {
    const element = host.current!;
    const size = () => `${element.clientWidth}x${element.clientHeight}`;
    const draw = () => {
      const width = element.clientWidth;
      if (!width || !chart.current) return;
      chart.current.resize();
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      chart.current.setOption({
        animationDuration: still ? 0 : 500, animationDurationUpdate: still ? 0 : 250, animationEasing: "cubicOut",
        textStyle: { fontFamily: getComputedStyle(element).fontFamily }, ...option(width),
      }, { notMerge: true });
      drawn.current = size();
    };
    draw();
    const observer = new ResizeObserver(() => { if (size() !== drawn.current) draw(); });
    observer.observe(element);
    return () => observer.disconnect();
  }, [option]);
  return <div ref={host} role="img" aria-label={text} style={{ height }} className="mk-chart" />;
}
