/** Fixed decimals with a comma: 2.5 -> "2,50". */
export const decimal = (v: number, digits = 2) =>
  v.toLocaleString("es-ES", { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Thousands always grouped: 4000 -> "4.000" (es-ES leaves four digits together by default). */
export const thousands = (v: number) => v.toLocaleString("es-ES", { useGrouping: "always" });
/** "0 %", "<1 %" and ">99 %" keep a rounded share from reading as impossible or certain. */
export const share = (v: number) =>
  v > 0 && v < 0.01 ? "<1 %" : v < 1 && v > 0.99 ? ">99 %" : `${Math.round(v * 100)} %`;
/** The surname a shirt would carry. */
export function shirtName(name: string) {
  const parts = name.trim().split(/\s+/);
  const last = parts.at(-1)!;
  return /^(j[uú]nior|jr\.?)$/i.test(last) ? parts[0] : last;
}
const PARTICLE = /^(van|von|de|der|den|di|da|do|dos|del|della|el|al|le|la|ter|ten|mac|san|ben)$/i;
/** The whole surname, as printed on the back of the shirt: "van Dijk", "Ruiz de Galarreta". */
export function fullSurname(name: string) {
  const parts = name.trim().split(/\s+/), short = shirtName(name);
  let from = parts.lastIndexOf(short);
  while (from > 1 && PARTICLE.test(parts[from - 1])) from--;
  if (from > 1 && /^de$/i.test(parts[from])) from--;
  return from > 0 ? parts.slice(from).join(" ") : short;
}
export const matchDay = (iso: string) =>
  new Date(iso).toLocaleString("es-ES", {
    weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid",
  });
export const dayMonth = (iso: string | Date) =>
  new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", timeZone: "Europe/Madrid" });
