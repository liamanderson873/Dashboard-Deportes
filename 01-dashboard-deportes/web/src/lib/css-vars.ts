import type { CSSProperties } from "react";
export const vars = (values: Record<`--${string}`, string | number | undefined>) => values as CSSProperties;
