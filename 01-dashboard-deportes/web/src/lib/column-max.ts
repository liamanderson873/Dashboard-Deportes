/** Highest value of a column, which its heat and its bars are measured against. */
export const columnMax = (values: (number | null | undefined)[]) => Math.max(0, ...values.map((v) => v ?? 0));
