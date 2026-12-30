import type { Explorer, TravelOptions } from "../explorer";
import { AU_KM } from "../sky/bodies";
import { formatKm, formatLightTime } from "./format";

/** Speed of light, km/s (exact, SI definition of the metre). */
const LIGHT_KM_S = 299_792.458;

/** One stop of the guided journey. Facts: NASA pages listed in sky/stories.ts unless noted. */
interface Stop {
  title: string;
  text: string;
  /** A line worked out for this moment, or "" if it can't be. */
  live: (explorer: Explorer) => string;
  /** Body or spacecraft to travel to... */
  target?: string;
  travel?: TravelOptions;
  /** ...or a direction on the sky to turn to, J2000. */
  sky?: { raHours: number; decDeg: number };
}

const fromEarth = (name: string, line: (km: number) => string) => (explorer: Explorer) => {
  const d = explorer.measure(name);
  return d ? line(d.fromEarthKm) : "";
};
/** Non-breaking, so "38 min" stays on one line. */
const lightTime = (km: number) => formatLightTime(km / LIGHT_KM_S).replaceAll(" ", "\u00a0");

const STOPS: readonly Stop[] = [
  {
    title: "Home",
    text: "Every person you have ever met is on this ball. The line of dusk and dawn is where it is right now, and the lights beyond it are cities at night.",
    live: () => "",
    target: "Earth",
    travel: { view: { phaseDeg: 100, elevationDeg: 14 }, fill: 0.8, durationS: 5 },
  },
  {
    title: "The Moon",
    text: "The farthest place anyone has ever stood. Twelve people walked here between 1969 and 1972, and their footprints have no wind to blow them away.",
    live: fromEarth("Moon", (km) => `${formatKm(km)} from Earth right now. Light makes the trip in ${lightTime(km)}.`),
    target: "Moon",
    travel: { view: { phaseDeg: 78, elevationDeg: 4 }, fill: 0.72, durationS: 6 },
  },
  {
    title: "The Sun",
    text: "Everything you have seen so far was lit by this. The Sun holds 99.8% of all the mass in the solar system, and more than a million Earths would fit inside it.",
    live: fromEarth("Sun", (km) => `The daylight reaching Earth now left here ${lightTime(km)} ago.`),
    target: "Sun",
    travel: { fill: 0.7, durationS: 8 },
  },
  {
    title: "Jupiter",
    text: "Take every other planet, moon, asteroid and comet, put them together, and Jupiter still holds more than twice as much. Its Great Red Spot is a storm wider than Earth.",
    live: fromEarth("Jupiter", (km) => `${(km / AU_KM).toFixed(1)} times as far from Earth as the Sun is. Light takes ${lightTime(km)}.`),
    target: "Jupiter",
    travel: { view: { phaseDeg: 58, elevationDeg: 6 }, fill: 0.78, durationS: 8 },
  },
  {
    title: "Saturn",
    text: "The rings are billions of pieces of ice and rock, some 270,000 km across and typically only about 10 metres thick. The dark band behind the planet is its own shadow falling across them.",
    live: fromEarth("Saturn", (km) => `The Saturn you would see from Earth tonight is ${lightTime(km)} old.`),
    target: "Saturn",
    travel: { durationS: 8 },
  },
  {
    title: "Neptune",
    text: "Found in 1846 with arithmetic, from the way it pulled on Uranus. It has gone around the Sun only once since then.",
    live: (explorer) => {
      const d = explorer.measure("Neptune");
      return d ? `Sunlight here is ${Math.round((d.fromSunKm / AU_KM) ** 2 / 10) * 10} times dimmer than at Earth’s distance.` : "";
    },
    target: "Neptune",
    travel: { view: { phaseDeg: 112, elevationDeg: 10 }, fill: 0.7, durationS: 8 },
  },
  {
    title: "Voyager 1",
    text: "The farthest thing people have ever made, launched in 1977 and still talking to us. Look back from here: every world you have visited is inside that one point of light.",
    live: fromEarth("Voyager 1", (km) => `${(km / AU_KM).toFixed(0)} times as far from Earth as the Sun is. Its radio signal takes ${lightTime(km)} to reach home.`),
    target: "Voyager 1",
    travel: { durationS: 9 },
  },
  {
    // Sagittarius A*: RA 17h 45m 40.04s, Dec −29° 00′ 28.1″ (J2000; Reid & Brunthaler 2004). Distance
    // 8,178 pc = 26,670 light-years (GRAVITY Collaboration 2019, A&A 625, L10). Last Glacial Maximum: about
    // 26,500 to 19,000 years ago (Clark et al. 2009, Science 325, 710). 230 million years: science.nasa.gov/sun/facts.
    title: "The Milky Way",
    text: "This is the view towards the centre of our galaxy. The glow is billions of suns too far away to tell apart; the dark lanes are dust, where new ones form.",
    live: () => "The centre is about 26,700 light-years away. Its light set out in the depths of the last ice age. The Sun needs 230 million years to go around it once.",
    sky: { raHours: 17.761122, decDeg: -29.00781 },
  },
  {
    title: "Home again",
    text: "Of all the places you have just been, this is the only one where anyone is known to be looking back. The sky is up there tonight. Go outside and find a planet.",
    live: () => "",
    target: "Earth",
    travel: { view: { phaseDeg: -118, elevationDeg: 10 }, fill: 0.62, durationS: 9 },
  },
];

export interface Journey {
  readonly active: boolean;
  start(): void;
  /** The visitor is done with it: `onEnd` runs. */
  leave(): void;
  /** Ends it without `onEnd`, because something else has the screen now. */
  stop(): void;
}

/**
 * The guided journey: the visitor sets the pace with Next and Back; nothing moves on by itself.
 * `onStop` hears each stop (for sound); `onEnd` runs when it is left or finished, with the last body visited.
 */
export function createJourney(
  root: HTMLElement,
  explorer: Explorer,
  announce: (text: string) => void,
  onStop: (target: string | undefined) => void,
  onEnd: (finished: boolean) => void,
): Journey {
  const part = <T extends HTMLElement>(name: string) => root.querySelector<T>(`[data-journey=${name}]`)!;
  const title = root.querySelector<HTMLElement>("h2")!;
  const text = part("text");
  const live = part("live");
  const step = part("step");
  const next = part<HTMLButtonElement>("next");
  const back = part<HTMLButtonElement>("back");
  let index = -1;

  function show(i: number) {
    const stop = STOPS[i];
    if (!stop) return;
    index = i;
    title.textContent = stop.title;
    text.textContent = stop.text;
    live.textContent = stop.live(explorer);
    live.hidden = live.textContent === "";
    step.textContent = `Stop ${i + 1} of ${STOPS.length}`;
    next.textContent = i === STOPS.length - 1 ? "Explore on my own" : i === 0 ? "Set off" : "Next";
    back.hidden = i === 0;
    // Restart the words' entrance.
    root.dataset.arriving = "false";
    void root.offsetWidth;
    root.dataset.arriving = "true";
    if (stop.sky) explorer.faceSky(stop.sky.raHours, stop.sky.decDeg);
    else if (stop.target) explorer.flyTo(stop.target, stop.travel);
    onStop(stop.target);
    announce(`${stop.title}. ${stop.text} ${live.textContent}`);
  }

  function stop() {
    index = -1;
    root.hidden = true;
  }

  function end(finished: boolean) {
    if (index === -1) return;
    stop();
    onEnd(finished);
  }

  next.addEventListener("click", () => {
    if (index === STOPS.length - 1) end(true);
    else show(index + 1);
  });
  back.addEventListener("click", () => show(index - 1));
  part("leave").addEventListener("click", () => end(false));

  return {
    get active() {
      return index !== -1;
    },
    start() {
      root.hidden = false;
      show(0);
      next.focus({ preventScroll: true });
    },
    leave() {
      end(false);
    },
    stop,
  };
}
