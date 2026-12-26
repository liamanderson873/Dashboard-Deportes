export const STORY = "historia";
export const chapterNames = (nba: boolean) => ["Presentación", "Un tiro", "Todos los tiros", "Los goles", ...(nba ? ["NBA"] : [])];
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * Part of the story shown at a height of the page, with decimals while going from one to the next.
 * Every part takes `step`; what that has over the screen (`view`) is scroll in which nothing moves.
 */
export function pointAt(y: number, step: number, view: number, last: number) {
  const rest = Math.max(0, step - view), at = Math.max(0, y) / step, from = Math.floor(at);
  return Math.min(last, from + clamp(((at - from) * step - rest / 2) / (step - rest)));
}
export const chapterAt = (x: number, chapters: number) => Math.min(chapters - 1, Math.round(x));

/** Where a swipe ends: always the part next to the one it started in, or nowhere if it was not a swipe. */
export function swipeTo(from: number, move: { x: number; y: number }, chapters: number) {
  const to = from - Math.sign(move.y);
  return Math.abs(move.y) > 30 && Math.abs(move.y) > Math.abs(move.x) && to >= 0 && to <= chapters ? to : null;
}

/** The part to finish at when a phone stops between two: the upper one, unless it has only just left the lower one. */
export const restAt = (x: number) => Math.floor(x + 0.1);

const stopsOf = (story: HTMLElement) => [...story.querySelectorAll<HTMLElement>("[data-stop]")];
export function storyPosition(story: HTMLElement, chapters: number) {
  const [first, second] = stopsOf(story);
  return pointAt(-story.getBoundingClientRect().top, second.offsetTop - first.offsetTop, first.offsetHeight, chapters - 1);
}

export const scrollBehavior = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
/** The stop after the last part is where the rest of the page starts. */
export function goToChapter(chapter: number) {
  const story = document.getElementById(STORY)!;
  window.scrollTo({ top: story.getBoundingClientRect().top + window.scrollY + stopsOf(story)[chapter].offsetTop, behavior: scrollBehavior() });
}
