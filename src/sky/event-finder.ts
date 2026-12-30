/** What an event in the sky is, and the searching that every sort of event shares. Pure. All times are UTC. */
export type EventKind =
  | "solar-eclipse"
  | "lunar-eclipse"
  | "transit"
  | "moon-phase"
  | "moon-distance"
  | "season"
  | "sun-distance"
  | "opposition"
  | "sun-conjunction"
  | "elongation"
  | "close-pair"
  | "moon-shadow"
  | "moon-eclipse";

export interface SkyEvent {
  kind: EventKind;
  title: string;
  /** The middle of the event, or the instant it happens. For moon-shadow and moon-eclipse: at the planet, not as seen from Earth. */
  peak: Date;
  /** When it starts and ends, for events that last. */
  begin?: Date;
  end?: Date;
  /** Worlds taking part (names in BODIES); the first is the one to look at. */
  bodies: readonly string[];
  /** 0 rare and striking, 1 a main event, 2 ordinary, 3 so frequent that it only matters to someone already there. */
  rank: 0 | 1 | 2 | 3;
  /** Solar eclipses: where on Earth it is greatest, degrees, north and east positive. */
  place?: { latDeg: number; lonDeg: number };
  /** Eclipses: share of the disc covered at the middle, 0 to 1. */
  coveredShare?: number;
  /** Angle between the two in Earth's sky, degrees. */
  separationDeg?: number;
  /** Centre to centre, km: Moon to Earth, or world to Sun. */
  distanceKm?: number;
  /** Which of the kind it is: full, closest, behind the Sun... */
  phase?: "new" | "first" | "full" | "last" | "closest" | "farthest" | "in-front" | "behind" | "morning" | "evening" | "equinox" | "solstice" | "partial";
  /** The time is only good to about a month: slow worlds, whose turning points are very gradual. */
  slow?: true;
}

/** Finds one sort of event. */
export interface EventFinder {
  id: string;
  /** Groups the panel offers it under (ui/events-panel.ts): "eclipses", or a name in BODIES, or "<planet>'s moons". */
  groups: readonly string[];
  /** The best rank it can give. */
  rank: SkyEvent["rank"];
  /** The first event more than REPEAT_MS after `after`, or null if there is none before EVENTS_TO. So `next(e.peak)` never gives `e` again. */
  next(after: Date): SkyEvent | null;
}

export const DAY_MS = 86_400_000;
/** Searches stop here: the end of the range the clock accepts (ui/time-controls.ts). */
export const EVENTS_TO = new Date(Date.UTC(2101, 0, 1));

/** Searching for the same event from two places gives times up to some minutes apart, where it comes on very gradually. No sort of event repeats this soon. */
export const REPEAT_MS = 3_600_000;

/**
 * Turns a library search into a finder. Some searches start from the next full or new Moon and can
 * return a peak just before the time asked for, so each starts `gapDays` early and skips what is past.
 * `gapDays` must be shorter than the time between two events of the sort.
 */
export function finder(
  id: string,
  groups: readonly string[],
  rank: SkyEvent["rank"],
  gapDays: number,
  search: (from: Date) => SkyEvent | null,
): EventFinder {
  return {
    id,
    groups,
    rank,
    next(after) {
      let from = new Date(after.getTime() - gapDays * DAY_MS);
      while (from < EVENTS_TO) {
        const e = search(from);
        if (!e || e.peak >= EVENTS_TO) return null;
        if (e.peak.getTime() > after.getTime() + REPEAT_MS) return e;
        from = new Date(e.peak.getTime() + gapDays * DAY_MS);
      }
      return null;
    },
  };
}

/** Where the smallest value of `f` between `a` and `b` is, to 1 s. `f` must fall, then rise. Golden-section search. */
export function minimise(f: (ms: number) => number, a: number, b: number): number {
  const g = (Math.sqrt(5) - 1) / 2;
  let [lo, hi] = [a, b];
  let x1 = hi - g * (hi - lo);
  let x2 = lo + g * (hi - lo);
  let f1 = f(x1);
  let f2 = f(x2);
  while (hi - lo > 1_000) {
    if (f1 < f2) {
      [hi, x2, f2] = [x2, x1, f1];
      x1 = hi - g * (hi - lo);
      f1 = f(x1);
    } else {
      [lo, x1, f1] = [x1, x2, f2];
      x2 = lo + g * (hi - lo);
      f2 = f(x2);
    }
  }
  return (lo + hi) / 2;
}

/** Where `f` changes sign between `a` and `b`, to 1 s. */
export function crossing(f: (ms: number) => number, a: number, b: number): number {
  const sign = Math.sign(f(a));
  let [lo, hi] = [a, b];
  while (hi - lo > 1_000) {
    const mid = (lo + hi) / 2;
    if (Math.sign(f(mid)) === sign) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}
