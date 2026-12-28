import { EclipseKind, NextGlobalSolarEclipse, NextLunarEclipse, SearchGlobalSolarEclipse, SearchLunarEclipse, Seasons } from "astronomy-engine";
import { BODIES, helioPositionsKm, outerRadiusKm } from "./bodies";
import type { Vec3Km } from "./frames";

/**
 * Real events worth watching, found by searching forward from a given time. Pure: no clock, no DOM.
 * Eclipses and seasons come from astronomy-engine's own searches; Io's shadow from the same positions
 * and shadow geometry the scene is drawn with.
 */
export interface Moment {
  id: "solar-eclipse" | "lunar-eclipse" | "io-shadow" | "season";
  title: string;
  /** Peak of the event, UTC. */
  peak: Date;
  /** Body the event is seen on (a name in BODIES). */
  body: string;
  /** For the solar eclipse: where on Earth it is greatest, degrees, north and east positive. */
  place?: { latDeg: number; lonDeg: number };
}

/** The next total solar eclipse after `after`. */
export function nextTotalSolarEclipse(after: Date): Moment {
  let e = SearchGlobalSolarEclipse(after);
  while (e.kind !== EclipseKind.Total) e = NextGlobalSolarEclipse(e.peak);
  return {
    id: "solar-eclipse",
    title: "Total solar eclipse",
    peak: e.peak.date,
    body: "Earth",
    ...(e.latitude !== undefined && e.longitude !== undefined ? { place: { latDeg: e.latitude, lonDeg: e.longitude } } : {}),
  };
}

/** The next total lunar eclipse after `after`. */
export function nextTotalLunarEclipse(after: Date): Moment {
  let e = SearchLunarEclipse(after);
  while (e.kind !== EclipseKind.Total) e = NextLunarEclipse(e.peak);
  return { id: "lunar-eclipse", title: "Total lunar eclipse", peak: e.peak.date, body: "Moon" };
}

/** The next equinox or solstice after `after`. */
export function nextSeason(after: Date): Moment {
  for (let year = after.getUTCFullYear(); ; year++) {
    const s = Seasons(year);
    const all = [
      ["March equinox", s.mar_equinox],
      ["June solstice", s.jun_solstice],
      ["September equinox", s.sep_equinox],
      ["December solstice", s.dec_solstice],
    ] as const;
    for (const [title, t] of all) if (t.date > after) return { id: "season", title, peak: t.date, body: "Earth" };
  }
}

const SEARCH_STEP_MS = 5 * 60_000;
/** Io circles Jupiter in 1.77 days (NASA Jovian satellite fact sheet), so its shadow crosses within that. */
const IO_SEARCH_MS = 2 * 86_400_000;

/**
 * The next time Io's shadow is centred on Jupiter's sunlit side: when Io's offset from the
 * Sun–Jupiter line is smallest with Io on the Sun's side. Io's orbit is so nearly in Jupiter's
 * orbital plane that its shadow always meets the planet.
 */
export function nextIoShadow(after: Date): Moment {
  const io = BODIES.findIndex((b) => b.name === "Io");
  const jupiter = BODIES.findIndex((b) => b.name === "Jupiter");
  const pos: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  /** Offset of Io's shadow axis from Jupiter's centre, km; infinite when Io is on the far side. */
  const offsetKm = (ms: number) => {
    helioPositionsKm(new Date(ms), pos);
    const j = pos[jupiter]!;
    const m = pos[io]!;
    const dist = Math.hypot(...m);
    const u = [m[0] / dist, m[1] / dist, m[2] / dist] as const;
    const along = j[0] * u[0] + j[1] * u[1] + j[2] * u[2];
    if (along < dist) return Infinity;
    return Math.hypot(j[0] - along * u[0], j[1] - along * u[1], j[2] - along * u[2]);
  };
  const start = after.getTime();
  let best = Infinity;
  let bestMs = start;
  for (let ms = start; ms <= start + IO_SEARCH_MS; ms += SEARCH_STEP_MS) {
    const d = offsetKm(ms);
    if (d < best) {
      best = d;
      bestMs = ms;
    } else if (best < outerRadiusKm(BODIES[jupiter]!) * 0.5) {
      break; // past the first crossing's middle
    }
  }
  return { id: "io-shadow", title: "Io’s shadow on Jupiter", peak: new Date(bestMs), body: "Jupiter" };
}

/** All four, soonest first. */
export function upcomingMoments(after: Date): Moment[] {
  return [nextIoShadow(after), nextSeason(after), nextTotalSolarEclipse(after), nextTotalLunarEclipse(after)].sort(
    (a, b) => a.peak.getTime() - b.peak.getTime(),
  );
}
