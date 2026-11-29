import type { ReactNode } from "react";

// Media pista de 68 × 40 m vista desde arriba: portería arriba (d = 0 en y = 0),
// césped a franjas de siega de 5 m y líneas de cal a escala real.
const CHALK = "#f4f7f0";
const STRIPES = Array.from({ length: 8 }, (_, i) => i);
// El arco del área corta su línea a 16,5 m: dx = √(9,15² − 5,5²) ≈ 7,31 m.
const ARC_DX = Math.sqrt(9.15 ** 2 - 5.5 ** 2).toFixed(2);

export function FootballPitch({
  children,
  ariaLabel,
}: {
  children?: ReactNode;
  ariaLabel: string;
}) {
  return (
    <svg
      role="group"
      aria-label={ariaLabel}
      viewBox="0 0 68 40"
      className="pitch block h-auto w-full rounded-control"
    >
      {STRIPES.map((i) => (
        <rect
          key={i}
          x="0"
          y={i * 5}
          width="68"
          height="5"
          fill={i % 2 ? "#347c40" : "#2f7439"}
        />
      ))}
      <g stroke={CHALK} strokeWidth=".3" fill="none" aria-hidden="true">
        <path d="M.15 40.5V.15h67.7v40.35" />
        <rect x={34 - 20.16} y="0" width="40.32" height="16.5" />
        <rect x={34 - 9.16} y="0" width="18.32" height="5.5" />
        <path
          d={`M${34 - +ARC_DX} 16.5A9.15 9.15 0 0 0 ${34 + +ARC_DX} 16.5`}
        />
        <circle cx="34" cy="11" r=".3" fill={CHALK} stroke="none" />
        <line
          x1={34 - 3.66}
          x2={34 + 3.66}
          y1=".35"
          y2=".35"
          strokeWidth=".7"
          stroke="#ffffff"
        />
      </g>
      {children}
    </svg>
  );
}
