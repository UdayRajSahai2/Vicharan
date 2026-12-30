import type { Cosmos } from "../render/cosmos";
import { formatAcross, lastAfternoon, logAcrossAt, STOP_AT_S, type StopId, stopIndexAt, STOPS, TOTAL_S } from "../sky/scales";
import { formatIstDay, formatIstTime } from "./format";

/**
 * What is said at each stop. Sources: canyon, NPS Grand Canyon park statistics and geology pages; planets, NASA
 * fact sheets; nearest star, Gaia DR3 parallax of Proxima (768.07 mas) and Voyager 1's 16.9 km/s (JPL Horizons);
 * Milky Way, NASA Science and science.nasa.gov/sun/facts; Andromeda, Li et al. 2021; galaxies and quasars, Huchra et
 * al. 2012 and SDSS DR18; oldest light and flat space, Planck 2018. Distances today: sky/cosmology.ts.
 */
const WORDS: Readonly<Record<StopId | "home", readonly [title: string, text: string]>> = {
  rim: ["A clifftop", "Mather Point, on the south rim of the Grand Canyon. The small bright boxes in the car park are cars. Remember their size."],
  canyon: ["The canyon", "About 1.6 km deep, and up to 29 km from rim to rim. The river at the bottom has been cutting it for five to six million years."],
  earth: ["Earth", "Everyone you have ever heard of lived here. All the air we breathe is that thin blue line around the edge."],
  moon: ["As far as we have been", "The ring is the Moon’s path. Thirty Earths would fit in the gap, and nobody has ever been much farther from home than this."],
  planets: ["The Sun’s family", "Each line is the path of a world, and each world is where it really is. Light, the fastest thing there is, needs four hours to get from the Sun to Neptune."],
  gap: ["The gap", "Past the planets there is almost nothing. The next star is 4.2 light-years away. At Voyager 1’s speed, that is a journey of about 75,000 years."],
  stars: ["Our corner", "Every point is a real star at its measured distance. Most of the stars you can see at night are in this one small patch."],
  galaxy: ["The Milky Way", "At least a hundred billion stars, turning together. Nobody has seen it from out here: this is drawn from measurements made inside it."],
  group: ["The neighbours", "Andromeda is the nearest big galaxy. The light we see from it tonight set out 2.5 million years ago, before our species existed."],
  web: ["Rivers of galaxies", "Now every dot is a whole galaxy, in its measured place. They gather in threads and walls, with great empty spaces between."],
  map: ["As far as the maps go", "The blue dots are quasars, bright enough to see across most of the universe. The dark wedges are not empty: they are where these surveys didn’t look."],
  light: ["The oldest light", "The edge of what anyone can see: light from when the universe was 380,000 years old. It surrounds us because we are the ones looking."],
  beyond: ["And after that?", "Light from farther out hasn’t had time to reach us. Space almost certainly goes on, perhaps for ever. Nobody knows, so nothing is drawn there."],
  home: ["Home", "Everything you just passed was seen and measured from down here."],
};

/** Next glides to the following stop in this long, and the way home takes this long, seconds. */
const NEXT_S = 2.6;
const HOME_S = 14;
/** Wheel: this many pixels move the view by a second. */
const WHEEL_PX_PER_S = 110;
/** Spreading two fingers to twice the gap moves the view back by this many seconds. */
const PINCH_S_PER_DOUBLE = 9;
const TAP_MAX_MOVE_PX = 8;

export interface HowBig {
  readonly active: boolean;
  start(): void;
  /** Holds the film where it is. */
  pause(): void;
  /** The visitor is done with it: `onEnd` runs. */
  leave(): void;
  /** Ends it without `onEnd`, because something else has the screen now. */
  stop(): void;
}

export interface HowBigOptions {
  root: HTMLElement;
  /** The clock's time: the Earth and planets shown are from the afternoon before it. */
  now: () => Date;
  dataUrl: string;
  announce: (text: string) => void;
  onEnd: () => void;
}

/** "How big?": a film of real data that the visitor can pause, scrub, zoom through or leave at any moment. */
export function createHowBig({ root, now, dataUrl, announce, onEnd }: HowBigOptions): HowBig {
  const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-big=${name}]`)!;
  const view = part("view");
  const words = part("words");
  const title = part("title");
  const text = part("text");
  const live = part("live");
  const across = part("across");
  const status = part("status");
  const play = part<HTMLButtonElement>("play");
  const next = part<HTMLButtonElement>("next");
  const slider = part<HTMLInputElement>("slider");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  slider.max = String(TOTAL_S);

  let active = false;
  /** Counts openings, so a load that finishes after the visitor left is thrown away. */
  let opening = 0;
  let cosmos: Cosmos | null = null;
  let seconds = 0;
  let playing = false;
  let glide: { from: number; to: number; at: number; lasts: number } | null = null;
  /** Back on the clifftop after the way home. */
  let home = false;
  let shown: StopId | "home" | null = null;
  let raf = 0;
  let last = 0;
  let stale = true;
  const missing: string[] = [];

  const goingHome = () => glide !== null && glide.to === 0;

  function say() {
    const id = home ? "home" : STOPS[stopIndexAt(seconds)]!.id;
    words.dataset.hidden = String(goingHome());
    if (id === shown) return;
    shown = id;
    [title.textContent, text.textContent] = WORDS[id];
    live.textContent = id === "earth" ? `Lit as it was at ${formatIstTime(seenAt)} on ${formatIstDay(seenAt)}.` : "";
    words.dataset.arriving = "false";
    void words.offsetWidth; // restarts the entrance
    words.dataset.arriving = "true";
    if (!goingHome()) announce(`${WORDS[id][0]}. ${WORDS[id][1]}`);
  }
  let seenAt = new Date(0);

  function buttons() {
    const atEnd = seconds >= TOTAL_S;
    play.textContent = playing ? "Pause" : home || atEnd ? "Watch again" : "Play";
    next.textContent = atEnd || goingHome() ? "Take me home" : "Next";
    next.hidden = home;
  }

  function show() {
    stale = false;
    say();
    buttons();
    cosmos?.draw(seconds);
    const size = formatAcross(10 ** logAcrossAt(seconds) * Math.max(view.clientWidth / Math.max(view.clientHeight, 1), 1));
    if (across.textContent !== size) {
      across.textContent = size;
      slider.setAttribute("aria-valuetext", `${title.textContent}, ${size} across`);
    }
    slider.value = String(seconds);
  }

  function frame(at: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(Math.max((at - last) / 1000, 0), 0.1);
    last = at;
    if (!cosmos) return;
    if (glide) {
      glide.at = Math.min(glide.at + dt / glide.lasts, 1);
      const u = glide.at;
      seconds = glide.from + (glide.to - glide.from) * u * u * (3 - 2 * u);
      if (u === 1) {
        home = glide.to === 0;
        seconds = glide.to;
        glide = null;
        if (seconds >= TOTAL_S) playing = false;
      }
      stale = true;
    } else if (playing) {
      seconds = Math.min(seconds + dt, TOTAL_S);
      if (seconds >= TOTAL_S) playing = false;
      stale = true;
    }
    if (stale) show();
  }

  /** The visitor takes over: whatever was moving by itself stops. */
  function scrubTo(s: number) {
    if (!cosmos) return;
    playing = false;
    glide = null;
    home = false;
    seconds = Math.min(Math.max(s, 0), TOTAL_S);
    stale = true;
  }

  function moveTo(to: number, lasts: number) {
    if (reducedMotion.matches) {
      scrubTo(to);
      home = to === 0;
    } else glide = { from: seconds, to, at: 0, lasts };
    stale = true;
  }

  function togglePlay() {
    if (!cosmos) return;
    if (goingHome()) glide = null;
    if (home || seconds >= TOTAL_S) {
      home = false;
      seconds = 0;
      playing = true;
    } else playing = !playing;
    stale = true;
  }
  play.addEventListener("click", togglePlay);
  next.addEventListener("click", () => {
    if (!cosmos || goingHome()) return;
    if (seconds >= TOTAL_S) {
      playing = false;
      moveTo(0, HOME_S);
      return;
    }
    const from = glide ? glide.to : seconds;
    const to = STOP_AT_S.find((s) => s > from + 0.05) ?? TOTAL_S;
    moveTo(to, NEXT_S);
  });
  slider.addEventListener("input", () => scrubTo(Number(slider.value)));
  part("leave").addEventListener("click", () => leave());

  view.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      scrubTo(seconds + (e.deltaY * (e.deltaMode === 1 ? 16 : 1)) / WHEEL_PX_PER_S);
    },
    { passive: false },
  );
  // One finger or the mouse: a tap pauses and plays, as on any film. Two fingers: pinch to go in and out.
  const touches = new Map<number, { x: number; y: number }>();
  let tapFrom: { x: number; y: number } | null = null;
  const gap = () => {
    const [a, b] = [...touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  view.addEventListener("pointerdown", (e) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    view.setPointerCapture(e.pointerId);
    tapFrom = touches.size === 1 ? { x: e.clientX, y: e.clientY } : null;
  });
  view.addEventListener("pointermove", (e) => {
    if (!touches.has(e.pointerId)) return;
    const before = gap();
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const after = gap();
    if (before > 0 && after > 0) scrubTo(seconds - Math.log2(after / before) * PINCH_S_PER_DOUBLE);
  });
  view.addEventListener("pointerup", (e) => {
    touches.delete(e.pointerId);
    if (tapFrom && Math.hypot(e.clientX - tapFrom.x, e.clientY - tapFrom.y) <= TAP_MAX_MOVE_PX) togglePlay();
    tapFrom = null;
  });
  view.addEventListener("pointercancel", (e) => {
    touches.delete(e.pointerId);
    tapFrom = null;
  });

  function frameWords() {
    if (!cosmos) return;
    const tall = view.clientWidth < view.clientHeight;
    cosmos.setShift(tall ? 0 : 0.11, tall ? 0.1 : 0.02);
    cosmos.resize();
    stale = true;
  }
  new ResizeObserver(frameWords).observe(view);

  async function open() {
    const mine = ++opening;
    root.dataset.ready = "false";
    status.textContent = "Fetching the pictures…";
    missing.length = 0;
    try {
      const { mountCosmos } = await import("../render/cosmos");
      const made = await mountCosmos({
        container: view,
        time: seenAt,
        dataUrl,
        onMissing(what) {
          if (mine !== opening) return;
          missing.push(...what);
          status.textContent = `Couldn’t load ${missing.join(" or ")}. The rest is as it should be.`;
        },
        onChange() {
          stale = true;
        },
      });
      if (mine !== opening) return made.dispose();
      cosmos = made;
    } catch (err) {
      if (mine !== opening) return;
      console.error("Vicharan: couldn't open How big?", err);
      status.textContent = "This couldn’t load. Check your connection, then leave and try again.";
      return;
    }
    if (missing.length === 0) status.textContent = "";
    root.dataset.ready = "true";
    playing = !reducedMotion.matches;
    frameWords();
  }

  function stop() {
    if (!active) return;
    active = false;
    opening++;
    cancelAnimationFrame(raf);
    cosmos?.dispose();
    cosmos = null;
    touches.clear();
    root.hidden = true;
  }

  function leave() {
    if (!active) return;
    stop();
    onEnd();
  }

  return {
    get active() {
      return active;
    },
    start() {
      if (active) return;
      active = true;
      seconds = 0;
      playing = false;
      glide = null;
      home = false;
      shown = null;
      seenAt = lastAfternoon(now());
      root.hidden = false;
      show();
      play.focus({ preventScroll: true });
      last = performance.now();
      raf = requestAnimationFrame(frame);
      void open();
    },
    pause() {
      if (playing) togglePlay();
    },
    leave,
    stop,
  };
}
