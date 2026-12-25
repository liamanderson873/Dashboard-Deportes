import { restOf } from "./steps";

/** After the last push of the wheel or the finger the page can still slide for this long. */
const SLIDE = 1200, FINGER_SLIDE = 2500;
/** The page never waits longer than this, whatever happens to the scene. */
const LONGEST = 4000;

/**
 * Stops the page at the shot the first time the reader gets there, until the ball is in the net.
 * Only a push downwards is held: going back, the side marks and the scroll bar stay free.
 */
export function holdAtShot(story: HTMLElement, playing: () => boolean) {
  let pushed = 0, since = 0, done = false, started = false;
  const { from, to } = restOf(1), limit = from + (to - from) / 3;
  const top = () => story.getBoundingClientRect().top + window.scrollY + limit * window.innerHeight;
  const wheel = (e: WheelEvent) => {
    pushed = performance.now() + SLIDE;
    if (since && e.deltaY > 0) e.preventDefault();
  };
  const finger = () => { pushed = performance.now() + FINGER_SLIDE; };
  const release = () => {
    done = true;
    window.removeEventListener("wheel", wheel);
    window.removeEventListener("touchmove", finger);
  };
  window.addEventListener("wheel", wheel, { passive: false });
  window.addEventListener("touchmove", finger, { passive: true });
  if (window.scrollY > top()) release();
  return {
    /** Call it on every frame. */
    check(now: number) {
      if (done) return;
      started ||= playing();
      if (started && !playing()) return release();
      if (since && now - since > LONGEST) return release();
      if (window.scrollY <= top()) return;
      if (pushed < now && !since) return release();
      since ||= now;
      window.scrollTo({ top: top(), behavior: "instant" });
    },
    release,
  };
}
