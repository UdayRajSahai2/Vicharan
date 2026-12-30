import {
  AngleBetween,
  AngleFromSun,
  ApsisKind,
  Body,
  EclipseKind,
  GeoVector,
  type GlobalSolarEclipseInfo,
  HelioVector,
  Observer,
  PlanetOrbitalPeriod,
  RotationAxis,
  SearchGlobalSolarEclipse,
  SearchLocalSolarEclipse,
  SearchLunarApsis,
  SearchLunarEclipse,
  SearchMaxElongation,
  SearchMoonPhase,
  SearchPlanetApsis,
  SearchRelativeLongitude,
  SearchTransit,
  Seasons,
  Vector,
  VectorObserver,
} from "astronomy-engine";
import { crossing, DAY_MS, type EventFinder, EVENTS_TO, finder, minimise } from "./event-finder";
import { AU_KM } from "./frames";
import { moonCrossingFinders } from "./moon-crossings";

/**
 * Events in the sky, found by searching forward from a time. Pure: no clock, no DOM. Those seen from
 * Earth come from astronomy-engine's searches; the seasons of other worlds and the moons of other
 * planets (moon-crossings.ts) from the same positions the scene is drawn with. All times are UTC.
 */
/** NASA Earth Fact Sheet. */
const EARTH_EQUATOR_KM = 6_378.137;
const minutesFrom = (t: Date, minutes: number) => new Date(t.getTime() + minutes * 60_000);

/**
 * Where an eclipse is greatest when the axis of the Moon's shadow misses Earth: the place nearest the axis, with the Sun
 * on its horizon. The library gives no place for these and calls them all partial, though now and then the edge of the
 * shadow's dark middle still brushes the ground (three times from 2001 to 2100), so the kind is worked out again there.
 */
function nearestToAxis(e: GlobalSolarEclipseInfo) {
  const moon = GeoVector(Body.Moon, e.peak, false);
  const sun = GeoVector(Body.Sun, e.peak, true);
  const axis = [moon.x - sun.x, moon.y - sun.y, moon.z - sun.z] as const;
  const back = (moon.x * axis[0] + moon.y * axis[1] + moon.z * axis[2]) / (axis[0] ** 2 + axis[1] ** 2 + axis[2] ** 2);
  const near = new Vector(moon.x - back * axis[0], moon.y - back * axis[1], moon.z - back * axis[2], e.peak);
  const toGround = EARTH_EQUATOR_KM / AU_KM / near.Length();
  const { latitude, longitude } = VectorObserver(new Vector(near.x * toGround, near.y * toGround, near.z * toGround, e.peak), false);
  const local = SearchLocalSolarEclipse(new Date(e.peak.date.getTime() - DAY_MS), new Observer(latitude, longitude, 0));
  // Now and then the search passes over an eclipse with the Sun this low, and gives the next one there, years later.
  const same = Math.abs(local.peak.time.date.getTime() - e.peak.date.getTime()) < DAY_MS;
  return { kind: same ? local.kind : EclipseKind.Partial, latitude, longitude, obscuration: same ? local.obscuration : undefined };
}

const solarEclipses = finder("solar-eclipse", ["eclipses", "Earth", "Moon"], 0, 5, (from) => {
  const e = SearchGlobalSolarEclipse(from);
  const { kind, latitude, longitude, obscuration } = e.kind === EclipseKind.Partial ? nearestToAxis(e) : e;
  const partial = kind === EclipseKind.Partial;
  return {
    kind: "solar-eclipse",
    title: `${kind === EclipseKind.Total ? "Total" : partial ? "Partial" : "Ring-shaped"} solar eclipse`,
    peak: e.peak.date,
    bodies: ["Earth", "Moon", "Sun"],
    rank: partial ? 1 : 0,
    ...(partial ? { phase: "partial" as const } : {}),
    ...(latitude !== undefined && longitude !== undefined ? { place: { latDeg: latitude, lonDeg: longitude } } : {}),
    ...(obscuration !== undefined ? { coveredShare: obscuration } : {}),
  };
});

const lunarEclipses = finder("lunar-eclipse", ["eclipses", "Earth", "Moon"], 0, 5, (from) => {
  const e = SearchLunarEclipse(from);
  const peak = e.peak.date;
  const total = e.kind === EclipseKind.Total;
  const partial = e.kind === EclipseKind.Partial;
  const halfMin = e.sd_partial || e.sd_penum;
  return {
    kind: "lunar-eclipse",
    title: total ? "Total lunar eclipse" : partial ? "Partial lunar eclipse" : "Faint lunar eclipse",
    peak,
    begin: minutesFrom(peak, -halfMin),
    end: minutesFrom(peak, halfMin),
    bodies: ["Moon", "Earth", "Sun"],
    rank: total ? 0 : partial ? 1 : 2,
    coveredShare: e.obscuration,
    ...(total ? {} : { phase: "partial" as const }),
  };
});

const PHASES = [
  { lonDeg: 0, phase: "new", title: "New Moon" },
  { lonDeg: 90, phase: "first", title: "First quarter Moon" },
  { lonDeg: 180, phase: "full", title: "Full Moon" },
  { lonDeg: 270, phase: "last", title: "Last quarter Moon" },
] as const;

const moonPhases = PHASES.map(({ lonDeg, phase, title }) =>
  finder(`moon-${phase}`, ["Moon"], 2, 5, (from) => {
    const t = SearchMoonPhase(lonDeg, from, 40);
    if (!t) return null;
    return { kind: "moon-phase", title, phase, peak: t.date, bodies: ["Moon", "Earth", "Sun"], rank: 2, distanceKm: GeoVector(Body.Moon, t, false).Length() * AU_KM };
  }),
);

const moonDistance = finder("moon-distance", ["Moon"], 3, 5, (from) => {
  const a = SearchLunarApsis(from);
  const near = a.kind === ApsisKind.Pericenter;
  return {
    kind: "moon-distance",
    title: near ? "Moon at its closest" : "Moon at its farthest",
    phase: near ? "closest" : "farthest",
    peak: a.time.date,
    bodies: ["Moon", "Earth"],
    rank: 3,
    distanceKm: a.dist_au * AU_KM,
  };
});

const earthSeasons = finder("season", ["Earth"], 1, 30, (from) => {
  for (let year = from.getUTCFullYear(); ; year++) {
    const s = Seasons(year);
    for (const [title, t, phase] of [
      ["March equinox", s.mar_equinox, "equinox"],
      ["June solstice", s.jun_solstice, "solstice"],
      ["September equinox", s.sep_equinox, "equinox"],
      ["December solstice", s.dec_solstice, "solstice"],
    ] as const) {
      if (t.date > from) return { kind: "season", title, phase, peak: t.date, bodies: ["Earth", "Sun"], rank: 1 };
    }
  }
});

const PLANETS = [
  ["Mercury", Body.Mercury],
  ["Venus", Body.Venus],
  ["Earth", Body.Earth],
  ["Mars", Body.Mars],
  ["Jupiter", Body.Jupiter],
  ["Saturn", Body.Saturn],
  ["Uranus", Body.Uranus],
  ["Neptune", Body.Neptune],
  ["Pluto", Body.Pluto],
] as const;
/** Worlds that take 84 years or more to go round. */
const SLOW: readonly string[] = ["Uranus", "Neptune", "Pluto"];

const sunDistances = PLANETS.map(([name, body]) =>
  finder(`sun-distance:${name}`, [name], name === "Mercury" ? 3 : 2, 20, (from) => {
    const a = SearchPlanetApsis(body, from);
    const near = a.kind === ApsisKind.Pericenter;
    return {
      kind: "sun-distance",
      title: `${name} ${near ? "closest to" : "farthest from"} the Sun`,
      phase: near ? "closest" : "farthest",
      peak: a.time.date,
      bodies: [name, "Sun"],
      rank: name === "Mercury" ? 3 : 2,
      distanceKm: a.dist_au * AU_KM,
      ...(SLOW.includes(name) ? { slow: true as const } : {}),
    };
  }),
);

const oppositions = PLANETS.slice(3).map(([name, body]) => {
  const rank = name === "Pluto" ? 2 : 1;
  return finder(`opposition:${name}`, [name], rank, 30, (from) => ({
    kind: "opposition",
    title: `${name} opposite the Sun`,
    peak: SearchRelativeLongitude(body, 0, from).date,
    bodies: [name, "Earth", "Sun"],
    rank,
  }));
});

const sunConjunctions = PLANETS.filter(([name]) => name !== "Earth").flatMap(([name, body]) => {
  const inner = name === "Mercury" || name === "Venus";
  return (inner ? (["behind", "in-front"] as const) : (["behind"] as const)).map((phase) =>
    finder(`sun-conjunction:${name}:${phase}`, [name], 2, 20, (from) => ({
      kind: "sun-conjunction",
      title: phase === "behind" ? `${name} on the far side of the Sun` : `${name} between Earth and the Sun`,
      phase,
      peak: SearchRelativeLongitude(body, phase === "behind" ? 180 : 0, from).date,
      bodies: [name, "Sun", "Earth"],
      rank: 2,
    })),
  );
});

const elongations = PLANETS.slice(0, 2).map(([name, body]) =>
  finder(`elongation:${name}`, [name], 2, 15, (from) => {
    const e = SearchMaxElongation(body, from);
    const phase = e.visibility === "morning" ? "morning" : "evening";
    return {
      kind: "elongation",
      title: `${name} at its widest from the Sun, ${phase} sky`,
      phase,
      peak: e.time.date,
      bodies: [name, "Earth", "Sun"],
      rank: 2,
      separationDeg: e.elongation,
    };
  }),
);

const transits = PLANETS.slice(0, 2).map(([name, body]) =>
  finder(`transit:${name}`, ["eclipses", name], 0, 30, (from) => {
    const e = SearchTransit(body, from);
    return {
      kind: "transit",
      title: `${name} crosses the Sun`,
      peak: e.peak.date,
      begin: e.start.date,
      end: e.finish.date,
      bodies: [name, "Sun", "Earth"],
      rank: 0,
      separationDeg: e.separation / 60,
    };
  }),
);

/** The planets easily seen by eye, and the fastest each moves across Earth's sky, degrees a day (rounded up). */
const NAKED_EYE = [
  ["Mercury", Body.Mercury, 2.3],
  ["Venus", Body.Venus, 1.3],
  ["Mars", Body.Mars, 0.85],
  ["Jupiter", Body.Jupiter, 0.26],
  ["Saturn", Body.Saturn, 0.15],
] as const;
/** Two planets count as side by side within this angle; two Moon widths. */
const PAIR_MAX_DEG = 1;
/** Within one Moon width it is a main event. */
const PAIR_CLOSE_DEG = 0.5;
/** Nearer the Sun than this they are lost in its glare. */
const PAIR_MIN_FROM_SUN_DEG = 12;
const PAIR_STEP_MS = 0.25 * DAY_MS;

const closePairs = NAKED_EYE.flatMap(([nameA, a, rateA], i) =>
  NAKED_EYE.slice(i + 1).map(([nameB, b, rateB]) => {
    const apartDeg = (ms: number) => {
      const t = new Date(ms);
      return AngleBetween(GeoVector(a, t, true), GeoVector(b, t, true));
    };
    return finder(`close-pair:${nameA}:${nameB}`, [nameA, nameB], 1, 2, (from) => {
      let ms = from.getTime();
      // The angle at the last two steps, while they are close; Infinity where not known.
      let [earlier, last] = [Infinity, Infinity];
      while (ms < EVENTS_TO.getTime()) {
        const now = apartDeg(ms);
        if (earlier < Infinity && last <= earlier && now > last) {
          const peak = new Date(minimise(apartDeg, ms - 2 * PAIR_STEP_MS, ms));
          const separationDeg = apartDeg(peak.getTime());
          if (separationDeg <= PAIR_MAX_DEG && AngleFromSun(a, peak) >= PAIR_MIN_FROM_SUN_DEG) {
            return {
              kind: "close-pair",
              title: `${nameA} and ${nameB} side by side`,
              peak,
              bodies: [nameA, nameB, "Earth"],
              rank: separationDeg <= PAIR_CLOSE_DEG ? 1 : 2,
              separationDeg,
            };
          }
        }
        // They can't close the gap any sooner than this. Near enough, short steps, to see where it is smallest.
        const waitMs = ((now - PAIR_MAX_DEG) / (rateA + rateB)) * DAY_MS;
        if (waitMs > 3 * PAIR_STEP_MS) {
          [earlier, last] = [Infinity, Infinity];
          ms += waitMs - 2 * PAIR_STEP_MS;
        } else {
          [earlier, last] = [last, now];
          ms += PAIR_STEP_MS;
        }
      }
      return null;
    });
  }),
);

/** Sine of the latitude the Sun is overhead at, on a planet: 0 at its equinoxes, largest at its solstices. Geometric. */
function sunLatitudeSine(body: Body, ms: number): number {
  const t = new Date(ms);
  const v = HelioVector(body, t);
  const pole = RotationAxis(body, t).north;
  return -(v.x * pole.x + v.y * pole.y + v.z * pole.z) / v.Length();
}

/** Worlds tilted enough to have seasons. On Uranus and Pluto, tipped over, "north" needs explaining, so it isn't used. */
const SEASON_WORLDS = PLANETS.filter(([name]) => ["Mars", "Saturn", "Uranus", "Neptune", "Pluto"].includes(name));
const SEASON_STEPS = 48;

const worldSeasons = SEASON_WORLDS.map(([name, body]) => {
  const stepMs = (PlanetOrbitalPeriod(body) * DAY_MS) / SEASON_STEPS;
  const lat = (ms: number) => sunLatitudeSine(body, ms);
  const plain = name === "Uranus" || name === "Pluto";
  const rank = name === "Saturn" ? 1 : 2;
  return finder(`season:${name}`, [name], rank, 30, (from) => {
    let a = from.getTime();
    let fa = lat(a);
    let fb = lat(a + stepMs);
    for (;;) {
      const fc = lat(a + 2 * stepMs);
      const isEquinox = Math.sign(fa) !== Math.sign(fb);
      const top = Math.abs(fb) > Math.abs(fa) && Math.abs(fb) > Math.abs(fc);
      const peakMs = isEquinox ? crossing(lat, a, a + stepMs) : top ? minimise((ms) => -Math.abs(lat(ms)), a, a + 2 * stepMs) : null;
      if (peakMs !== null) {
        // Rising: the Sun moves into the north.
        const north = isEquinox ? fb > fa : fb > 0;
        const season = isEquinox ? (north ? "northern spring" : "northern autumn") : north ? "northern summer" : "northern winter";
        return {
          kind: "season",
          title: `${isEquinox ? "Equinox" : "Solstice"} on ${name}${plain ? "" : `, ${season} begins`}`,
          phase: isEquinox ? "equinox" : "solstice",
          peak: new Date(peakMs),
          bodies: [name, "Sun"],
          rank: isEquinox ? rank : 2,
          ...(SLOW.includes(name) ? { slow: true as const } : {}),
        };
      }
      a += stepMs;
      if (a > EVENTS_TO.getTime()) return null;
      [fa, fb] = [fb, fc];
    }
  });
});

/** How far a world is from the Sun in Earth's sky, degrees. */
export function fromSunDeg(name: string, at: Date): number {
  const body = PLANETS.find(([n]) => n === name)?.[1];
  return body === undefined || body === Body.Earth ? 180 : AngleFromSun(body, at);
}

export const EVENT_FINDERS: readonly EventFinder[] = [
  solarEclipses,
  lunarEclipses,
  ...transits,
  ...moonPhases,
  moonDistance,
  earthSeasons,
  ...oppositions,
  ...closePairs,
  ...elongations,
  ...sunConjunctions,
  ...sunDistances,
  ...worldSeasons,
  ...moonCrossingFinders(),
];
