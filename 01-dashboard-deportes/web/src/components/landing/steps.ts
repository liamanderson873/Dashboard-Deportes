/**
 * The story in screens of scroll. The camera travels to each chapter (`way`) and then rests on it (`rest`),
 * so the push of the wheel ends on something worth reading. `at` is the point of the scene where it rests.
 */
const LEGS = [
  { at: 0, way: 0, rest: 0.1 },
  { at: 1.02, way: 1.1, rest: 1.2 },
  { at: 2.05, way: 0.95, rest: 0.65 },
  { at: 3.05, way: 0.95, rest: 0.65 },
  { at: 4.08, way: 0.95, rest: 0.65 },
];
/** While it rests the scene still moves a little. */
const DRIFT = 0.06;
export const STORY = "historia";
export const chapterCount = (nba: boolean) => (nba ? 5 : 4);

/** Screens of scroll where a chapter stays still. */
export function restOf(chapter: number) {
  const from = LEGS.slice(0, chapter).reduce((sum, leg) => sum + leg.way + leg.rest, LEGS[chapter].way);
  return { from, to: from + LEGS[chapter].rest };
}
export const storyScreens = (chapters: number) => restOf(chapters - 1).to;

/** Point of the scene after scrolling some screens: 0 is the opening, 1 the shot, and so on. */
export function pointAt(screens: number) {
  let left = Math.max(0, screens), before = 0;
  for (const { at, way, rest } of LEGS) {
    if (left < way) return before + (at - before) * (left / way);
    left -= way;
    if (left <= rest) return at + DRIFT * (left / rest);
    left -= rest;
    before = at + DRIFT;
  }
  return before;
}
/** The chapter shown at a point of the scene. */
export const chapterAt = (x: number, chapters: number) => (x < 0.7 ? 0 : Math.min(chapters - 1, Math.max(1, Math.round(x))));

const screensDown = (story: HTMLElement, chapters: number) =>
  Math.min(storyScreens(chapters), Math.max(0, -story.getBoundingClientRect().top / window.innerHeight));
export const storyPosition = (story: HTMLElement, chapters: number) => pointAt(screensDown(story, chapters));

export const scrollBehavior = (): ScrollBehavior => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
/** Where the page has to be for a chapter to rest. */
export const chapterTop = (story: HTMLElement, chapter: number) =>
  story.getBoundingClientRect().top + window.scrollY + (restOf(chapter).from + (chapter && 0.12)) * window.innerHeight;
export function goToChapter(chapter: number) {
  window.scrollTo({ top: chapterTop(document.getElementById(STORY)!, chapter), behavior: scrollBehavior() });
}
