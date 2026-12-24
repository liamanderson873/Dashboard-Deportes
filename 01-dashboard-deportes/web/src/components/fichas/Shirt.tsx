import { contrastRatio } from "@/lib/club-colors";
import { vars } from "@/lib/css-vars";

const GRASS = "#145c39";

/** Club shirt: body in the main colour, sleeves and collar in the second one. */
export function Shirt({ color, trim, number }: { color: string | null; trim?: string | null; number?: number | string | null }) {
  const body = color ?? GRASS;
  return (
    <svg className="ficha-shirt" viewBox="0 0 60 52" aria-hidden="true" style={vars({ "--body": body, "--trim": trim ?? body })}>
      <path className="ficha-shirt-body" d="M20 3 15 6v43h30V6l-5-3c-2 4-6 6-10 6s-8-2-10-6z" />
      <path className="ficha-shirt-trim" d="M15 6 2 14l6 13 7-4zM45 6l13 8-6 13-7-4zM20 3c2 4 6 6 10 6s8-2 10-6l-2.500-1c-1.500 3-4 4.500-7.500 4.500S24 5 22.500 2z" />
      {number != null && <text x="30" y="36" textAnchor="middle" fill={contrastRatio("#ffffff", body) >= 3 ? "#fff" : "#121418"}>{number}</text>}
    </svg>
  );
}
