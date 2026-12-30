import type { LookOptions, TravelOptions } from "../explorer";
import { BODIES, helioPositionsKm, LIGHT_KM_S } from "../sky/bodies";
import type { SkyEvent } from "../sky/event-finder";
import { fromSunDeg } from "../sky/events";
import { distanceKm, type Vec3Km } from "../sky/frames";
import { formatIstDay, formatIstMonth, formatIstTime, formatKm, formatLasting, formatPlace } from "./format";

/** How each event is told and best watched: from where, how early to start and how fast to run the clock. Pure. */

/** How to run the clock for one way of looking. */
export interface Timing {
  /** When to start and stop the clock. */
  start: Date;
  /** The middle of the event as seen this way: later than its own time when its light takes long to arrive. */
  middle: Date;
  stop: Date;
  /** Simulated seconds per real second; one of RATES. */
  rate: number;
}
export interface SpaceShot extends Timing {
  body: string;
  travel: TravelOptions;
  /** Worlds to join with a line, in order. */
  lineUp: readonly string[];
}
export interface EarthShot extends Timing {
  body: string;
  look: LookOptions;
  /** Told instead of the event's story, where the view from Earth is another thing altogether. */
  story?: string;
}
export interface Staging {
  story: string;
  space: SpaceShot;
  /** Null where there is nothing to see from Earth. */
  earth: EarthShot | null;
  /** Which of the two shows it best. */
  best: "space" | "earth";
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
/** Nearer the Sun than this a planet is lost in its glare, and a telescope would point almost into the Sun, degrees. */
const TOO_NEAR_SUN_DEG = 12;
/** Looking down on a line-up: the line runs across the view, seen from well above. */
const FROM_ABOVE = { phaseDeg: -70, elevationDeg: 38 } as const;
const ABOVE_FILL = 0.74;
/** Before and after an event that lasts, the clock runs this much longer at least. */
const MARGIN_MS = 15 * MINUTE_MS;
/** The shortest run, in seconds of the visitor's time: time to look around. */
const SHORTEST_RUN_S = 12;

const at = (t: Date, ms: number) => new Date(t.getTime() + ms);
const timing = (middle: Date, leadMs: number, tailMs: number, rate: number): Timing => ({ start: at(middle, -leadMs), middle, stop: at(middle, tailMs), rate });
/** Runs through the whole of an event that lasts. */
function through(e: SkyEvent, rate: number, delayMs = 0): Timing {
  const { begin = e.peak, end = e.peak } = e;
  const marginMs = Math.max(MARGIN_MS, (SHORTEST_RUN_S * 1000 * rate - (end.getTime() - begin.getTime())) / 2);
  return { start: at(begin, delayMs - marginMs), middle: at(e.peak, delayMs), stop: at(end, delayMs + marginMs), rate };
}

function placesAt(t: Date): (name: string) => Vec3Km {
  const pos: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  helioPositionsKm(t, pos);
  return (name) => pos[BODIES.findIndex((b) => b.name === name)]!;
}

/** The Sun and the worlds of an event from above, all in view. */
function aroundSun(e: SkyEvent, lineUp: readonly string[], time: Timing): SpaceShot {
  const place = placesAt(e.peak);
  const frameKm = Math.max(...lineUp.map((name) => distanceKm(place(name), place("Sun"))));
  return { ...time, body: "Sun", travel: { view: FROM_ABOVE, fill: ABOVE_FILL, frameKm }, lineUp };
}

/** Earth and the Moon from high above, with the line running off to the Sun. */
function aroundEarth(e: SkyEvent, lineUp: readonly string[], time: Timing): SpaceShot {
  const place = placesAt(e.peak);
  const frameKm = distanceKm(place("Moon"), place("Earth"));
  return { ...time, body: "Earth", travel: { view: { phaseDeg: -70, elevationDeg: 55 }, fill: ABOVE_FILL, frameKm }, lineUp };
}

/** How long light from a world takes to reach Earth, ms. */
function lightDelayMs(name: string, t: Date): number {
  const place = placesAt(t);
  return (distanceKm(place(name), place("Earth")) / LIGHT_KM_S) * 1000;
}

const PHASE_STORIES = {
  new: "The Moon is between Earth and the Sun, so the side facing us is in the dark. It crosses the sky with the Sun, lost in daylight.",
  first: "Half of the side facing us is lit. The Moon is a quarter of the way around since new, and highest around sunset.",
  full: "Earth is between the Sun and the Moon, so the whole side facing us is lit. It rises at about sunset and stays up all night.",
  last: "Half of the side facing us is lit, the other half from first quarter. The Moon rises around midnight and is highest around sunrise.",
} as const;

export function stage(e: SkyEvent): Staging {
  const [first = "Earth", second = "Earth"] = e.bodies;
  switch (e.kind) {
    case "solar-eclipse": {
      const partial = e.phase === "partial";
      const total = e.title.startsWith("Total");
      return {
        story: partial
          ? "The dark middle of the Moon’s shadow misses Earth. Only its pale edge falls on the lands around the pole, where part of the Sun is covered."
          : total
            ? "The Moon’s shadow sweeps across Earth. Watch for the small dark spot: anyone under it is in darkness at midday."
            : "The Moon is a little too far away to cover the whole Sun, so along its path a ring of sunlight is left around it.",
        space: {
          ...timing(e.peak, 100 * MINUTE_MS, 100 * MINUTE_MS, 600),
          body: "Earth",
          // A partial one falls near a pole, at the edge of the sunlit side: seen from halfway round to it.
          travel: { ...(partial ? { view: { phaseDeg: 0, elevationDeg: (e.place?.latDeg ?? 0) < 0 ? -50 : 50 } } : e.place ? { above: e.place } : {}), fill: 0.8 },
          lineUp: [],
        },
        // The Moon takes up to about an hour and a half to reach the middle, seen from one place. The clock stops there: totality would be over in a second.
        earth: {
          ...timing(e.peak, 95 * MINUTE_MS, 0, 600),
          body: "Sun",
          look: { fieldDeg: 1.3, ...(e.place ? { place: e.place } : {}) },
          story: partial
            ? "Seen from where it is deepest, with the Sun on the horizon, the Moon takes a bite out of the Sun and moves on."
            : total
              ? "Seen from where it is greatest, the Moon slides over the Sun until nothing of it is left. For a few minutes the day goes dark."
              : "Seen from where it is greatest, the Moon slides in front of the Sun but is too small to cover it, and a ring of sunlight stays.",
        },
        best: "space",
      };
    }
    case "lunar-eclipse":
      return {
        story: e.title.startsWith("Total")
          ? "The Moon crosses Earth’s shadow and turns red, lit only by sunlight bent through our air."
          : e.title.startsWith("Partial")
            ? "Part of the Moon goes into Earth’s dark shadow, and the curved edge you see on it is the shadow of the whole Earth."
            : "The Moon only passes through the pale outer part of Earth’s shadow. It dims so slightly that most people would never notice.",
        space: { ...through(e, 600), body: "Moon", travel: { view: { phaseDeg: 6, elevationDeg: 2 }, fill: 0.5 }, lineUp: [] },
        earth: { ...through(e, 600), body: "Moon", look: { fill: 0.5 } },
        best: "earth",
      };
    case "transit":
      return {
        story: `${first} passes straight between us and the Sun: a small black dot crossing its face. Only Mercury and Venus can do this.`,
        space: aroundSun(e, ["Sun", first, "Earth"], timing(e.peak, 10 * DAY_MS, 0, 86_400)),
        earth: { ...through(e, 600), body: "Sun", look: { fieldDeg: 0.72 } },
        best: "earth",
      };
    case "moon-phase": {
      const phase = e.phase as keyof typeof PHASE_STORIES;
      const time = timing(e.peak, 12 * HOUR_MS, 0, 3_600);
      return {
        story: PHASE_STORIES[phase],
        space: aroundEarth(e, phase === "new" ? ["Sun", "Moon", "Earth"] : ["Sun", "Earth", "Moon"], time),
        // A new Moon is dark; a wide view shows the Sun it is passing, never more than 5.3° away.
        earth: { ...time, body: "Moon", look: phase === "new" ? { fieldDeg: 13 } : { fill: 0.5 } },
        best: "earth",
      };
    }
    case "moon-distance": {
      const time = timing(e.peak, 12 * HOUR_MS, 0, 3_600);
      return {
        story: `The Moon’s path isn’t a circle. This is where it is ${e.phase} this time around. At its closest it looks about 14% wider than at its farthest.`,
        space: aroundEarth(e, ["Earth", "Moon"], time),
        // Always the same field, so near and far can be compared.
        earth: { ...time, body: "Moon", look: { fieldDeg: 1 } },
        best: "earth",
      };
    }
    case "season": {
      const equinox = e.phase === "equinox";
      const onEarth = first === "Earth";
      return {
        story: onEarth
          ? "Seen from the side, the tilt that makes the seasons is easy to see."
          : first === "Saturn" && equinox
            ? "The Sun shines on the rings exactly edge-on, so they go dark and their shadow on Saturn shrinks to a thin line. This happens every 15 years or so."
            : equinox
              ? `The Sun is over ${first}’s equator, so day and night are the same length everywhere on it.`
              : `One of ${first}’s poles leans as far towards the Sun as it ever does.`,
        space: {
          ...timing(e.peak, 0, DAY_MS, 3_600),
          body: first,
          travel: first === "Saturn" ? {} : { view: { phaseDeg: 90, elevationDeg: 0 }, fill: 0.7 },
          lineUp: [],
        },
        earth: onEarth ? null : planetFromEarth(first, timing(e.peak, 0, DAY_MS, 3_600)),
        best: "space",
      };
    }
    case "sun-distance":
      return {
        story:
          first === "Earth"
            ? e.phase === "closest"
              ? "Earth is nearest the Sun in January, in the middle of the northern winter. The seasons come from its tilt, not its distance."
              : "Earth is farthest from the Sun in July, in the middle of the northern summer. The seasons come from its tilt, not its distance."
            : `${first}’s path isn’t a circle. This is where it is ${e.phase === "closest" ? "nearest" : "farthest from"} the Sun.`,
        space: aroundSun(e, ["Sun", first], timing(e.peak, 15 * DAY_MS, 0, 86_400)),
        earth: null,
        best: "space",
      };
    case "opposition":
      return {
        story: `Earth passes between the Sun and ${first}. ${first} is near its closest and brightest, and up all night.`,
        space: aroundSun(e, ["Sun", "Earth", first], timing(e.peak, 20 * DAY_MS, 0, 86_400)),
        earth: planetFromEarth(first, timing(e.peak, 12 * HOUR_MS, 0, 3_600)),
        best: "space",
      };
    case "sun-conjunction":
      return {
        story:
          e.phase === "behind"
            ? `Seen from Earth, ${first} is beyond the Sun and lost in its light for some weeks.`
            : `${first} overtakes Earth on the inside. It nearly always passes a little above or below the Sun, not across it.`,
        space: aroundSun(e, e.phase === "behind" ? ["Earth", "Sun", first] : ["Sun", first, "Earth"], timing(e.peak, 15 * DAY_MS, 0, 86_400)),
        earth: null,
        best: "space",
      };
    case "elongation":
      return {
        story: `${first} is as far to one side of the Sun as it gets this time around, so it is a good time to look for it: ${e.phase === "evening" ? "in the west after sunset" : "in the east before sunrise"}.`,
        space: aroundSun(e, ["Sun", "Earth", first], timing(e.peak, 15 * DAY_MS, 0, 86_400)),
        earth: planetFromEarth(first, timing(e.peak, 12 * HOUR_MS, 0, 3_600)),
        best: "space",
      };
    case "close-pair": {
      const time = timing(e.peak, 12 * HOUR_MS, 0, 3_600);
      return {
        story: `${first} and ${second} are in nearly the same direction from Earth. They look close together, but one is far beyond the other.`,
        space: aroundSun(e, [first, "Earth", second], timing(e.peak, 10 * DAY_MS, 0, 86_400)),
        earth: { ...time, body: first, look: { fieldDeg: Math.max(3 * (e.separationDeg ?? 0), 0.12) } },
        best: "earth",
      };
    }
    case "moon-shadow":
      return {
        story: `${second}’s shadow slides over the clouds of ${first}. If you were under it, you would see the Sun go out.`,
        space: { ...through(e, 600), body: first, travel: { view: { phaseDeg: -24, elevationDeg: 3 }, fill: 0.72 }, lineUp: [] },
        earth: planetFromEarth(first, through(e, 600, lightDelayMs(first, e.peak))),
        best: "space",
      };
    case "moon-eclipse":
      return {
        story: `${second} comes between the Sun and ${first}, and ${first} goes dark until it is out of the shadow.`,
        space: { ...through(e, 600), body: first, travel: { view: { phaseDeg: 40, elevationDeg: 6 }, fill: 0.45 }, lineUp: [] },
        earth: null,
        best: "space",
      };
  }
}

/** A planet through the telescope, unless the Sun is in the way. */
function planetFromEarth(name: string, time: Timing): EarthShot | null {
  return fromSunDeg(name, time.middle) < TOO_NEAR_SUN_DEG ? null : { ...time, body: name, look: {} };
}

/** "8 January 2027, 01:55 IST", or the month where the turning point is too gradual for a day. */
export function eventWhen(e: SkyEvent): string {
  return e.slow ? `About ${formatIstMonth(e.peak)}` : `${formatIstDay(e.peak)}, ${formatIstTime(e.peak)}`;
}

/** The Moon's width in our sky, degrees, on average (NASA Moon fact sheet: 1,896 arcseconds). */
const MOON_WIDTH_DEG = 0.527;

/** The figures worth giving for an event. */
export function eventRows(e: SkyEvent): [term: string, value: string][] {
  const rows: [string, string][] = [];
  if (e.place) rows.push(["Greatest near", formatPlace(e.place.latDeg, e.place.lonDeg, 0)]);
  if (e.kind === "solar-eclipse" && e.coveredShare !== undefined) rows.push(["Most of the Sun covered", percent(e.coveredShare)]);
  if (e.kind === "lunar-eclipse" && e.phase === "partial" && e.coveredShare) rows.push(["Most of the Moon in shadow", percent(e.coveredShare)]);
  if (e.begin && e.end) rows.push(["Lasts", formatLasting(e.end.getTime() - e.begin.getTime())]);
  if (e.kind === "elongation" && e.separationDeg !== undefined) rows.push(["From the Sun in our sky", `${e.separationDeg.toFixed(1)}°`]);
  if (e.kind === "close-pair" && e.separationDeg !== undefined) {
    rows.push(["Apart in our sky", `${e.separationDeg.toFixed(2)}°`], ["In widths of the Moon", (e.separationDeg / MOON_WIDTH_DEG).toFixed(1)]);
  }
  if (e.distanceKm !== undefined) rows.push([e.kind === "sun-distance" ? "From the Sun" : "Moon from Earth", formatKm(e.distanceKm)]);
  return rows;
}

/** Never rounds up to 100%: that would say total. */
function percent(share: number): string {
  if (share >= 1) return "all of it";
  if (share < 0.01) return "under 1%";
  return `${Math.min(Math.round(share * 100), 99)}%`;
}

/** Where the time comes from and how good it is (measured in sky/events.test.ts). */
export function eventSource(e: SkyEvent): string {
  switch (e.kind) {
    case "solar-eclipse":
    case "lunar-eclipse":
      return "Time: Astronomy Engine. It agrees with NASA’s catalogue to within 15 seconds for every eclipse from 2001 to 2100.";
    case "transit":
      return "Time: Astronomy Engine. It agrees with NASA’s catalogue to within 2 minutes.";
    case "moon-phase":
      return "Time: Astronomy Engine. It agrees with the US Naval Observatory to the minute.";
    case "moon-shadow":
    case "moon-eclipse":
      return "Time: worked out here from the moon’s place, the same one the scene is drawn with. It is the time at the planet; on Earth it is seen later, once the light arrives.";
    default:
      return `Time: worked out with Astronomy Engine.${e.slow ? " It is good to about a month, because the turn is so gradual." : ""}`;
  }
}

/** What is real in each way of looking. */
export const SHOT_NOTES = {
  space:
    "Worlds are where they are, at their true sizes, so in a wide view they are points with names. The line between them is drawn to help. Light takes minutes to cross these distances, so an eclipse looks up to about a minute different from here than from Earth.",
  earth:
    "Seen from Earth through a telescope, with everything where its light shows it. There is no air, no daylight and no ground in the way, the Sun is dimmed as by a filter, and north is up. The glow around the Sun is not its corona.",
} as const;
