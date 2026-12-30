import { type Body, JupiterMoons, PlanetOrbitalPeriod } from "astronomy-engine";
import { BODIES, type BodyInfo, helioPositionKm, orientationScene, outerRadiusKm } from "./bodies";
import { crossing, DAY_MS, type EventFinder, EVENTS_TO, finder, minimise, type SkyEvent } from "./event-finder";
import { AU_KM, eqjToSceneAxes, type Vec3Km } from "./frames";
import { moonDays, moonOffsetSceneKm, moonPeriodDays } from "./moons";
import type { BodyAxes } from "./rotation";

/**
 * Moons of other planets crossing the line from the Sun: the moon's shadow falls on its planet, or the moon
 * goes into the planet's shadow. Worked out from the positions the scene is drawn with, so it happens on
 * screen when it is said to. Times are when it happens there, not when Earth sees it.
 */

/** NASA Jovian Satellite Fact Sheet, days to go round once. */
const JOVIAN_PERIOD_DAYS = { io: 1.769, europa: 3.551, ganymede: 7.155, callisto: 16.689 } as const;
/** Moons big enough for their shadow to be seen on the planet as drawn, km. */
const MIN_RADIUS_KM = 500;
/** The fitted orbits hold between these dates (docs/known-limits.md, "Moons fitted to JPL"). */
const FITTED_FROM_MS = Date.UTC(2000, 0, 1);
const FITTED_TO_MS = Date.UTC(2050, 0, 1);
const STEPS_PER_ORBIT = 24;
/**
 * How fast the Sun can climb out of a moon's orbit plane, against the planet's average pace round the Sun: with room for
 * Pluto's uneven orbit (1.7 times its average at its fastest).
 */
const FASTEST_TILT = 2;

const axes: BodyAxes = { prime: [0, 0, 0], east90: [0, 0, 0], north: [0, 0, 0] };

interface Geometry {
  /** How far the moon is from the Sun–planet line, km, stretched so the flattened planet counts as a ball of its equatorial radius. */
  offKm: number;
  /** How far it is along that line towards the Sun, km; negative behind the planet. */
  sunwardKm: number;
  /** From the planet's centre, km. */
  distanceKm: number;
}

function geometryOf(moon: BodyInfo, planet: BodyInfo): (ms: number) => Geometry {
  const planetBody = (planet.ephemeris as { body: Body }).body;
  const eph = moon.ephemeris;
  const p: Vec3Km = [0, 0, 0];
  const m: Vec3Km = [0, 0, 0];
  const stretch = planet.shape ? planet.shape.equatorialKm / planet.shape.polarKm : 1;
  return (ms) => {
    const t = new Date(ms);
    helioPositionKm(planetBody, t, p);
    if (eph.kind === "jovian") {
      const v = JupiterMoons(t)[eph.moon];
      eqjToSceneAxes(v.x * AU_KM, v.y * AU_KM, v.z * AU_KM, m);
    } else if (eph.kind === "fitted") moonOffsetSceneKm(eph.elements, moonDays(t), m);
    const pole = orientationScene(planet, t, axes).north;
    const r = Math.hypot(...p);
    const sunwardKm = -(m[0] * p[0] + m[1] * p[1] + m[2] * p[2]) / r;
    // Light spreads from the Sun: measured where the line through the moon passes the planet.
    const spread = r / (r - sunwardKm);
    const off = [0, 1, 2].map((k) => (m[k]! + (sunwardKm * p[k]!) / r) * spread) as Vec3Km;
    const up = off[0] * pole[0] + off[1] * pole[1] + off[2] * pole[2];
    return { offKm: Math.hypot(...off.map((x, k) => x + (stretch - 1) * up * pole[k]!)), sunwardKm, distanceKm: Math.hypot(...m) };
  };
}

function crossingFinder(moon: BodyInfo, planet: BodyInfo, side: 1 | -1): EventFinder {
  const eph = moon.ephemeris;
  const fitted = eph.kind === "fitted";
  const periodMs = (eph.kind === "fitted" ? moonPeriodDays(eph.elements) : eph.kind === "jovian" ? JOVIAN_PERIOD_DAYS[eph.moon] : 0) * DAY_MS;
  const at = geometryOf(moon, planet);
  const radiusKm = outerRadiusKm(planet);
  const stepMs = periodMs / STEPS_PER_ORBIT;
  const tiltRadPerMs = (FASTEST_TILT * 2 * Math.PI) / (PlanetOrbitalPeriod((planet.ephemeris as { body: Body }).body) * DAY_MS);
  /** Off the line on the wanted side; far away on the other. */
  const offKm = (ms: number) => {
    const g = at(ms);
    return g.sunwardKm * side > 0 ? g.offKm : Infinity;
  };
  const shadow = side === 1;
  // Often enough to be part of the place, except Titan's, which come in seasons 15 years apart.
  const rank: SkyEvent["rank"] = moon.name === "Titan" && shadow ? 2 : 3;
  const title = shadow ? `${moon.name}’s shadow on ${planet.name}` : `${moon.name} in ${planet.name}’s shadow`;
  return finder(`${shadow ? "moon-shadow" : "moon-eclipse"}:${moon.name}`, [`${planet.name}’s moons`], rank, (0.4 * periodMs) / DAY_MS, (from) => {
    let ms = fitted ? Math.max(from.getTime(), FITTED_FROM_MS) : from.getTime();
    const end = fitted ? FITTED_TO_MS : EVENTS_TO.getTime();
    let [a, b] = [offKm(ms), offKm(ms + stepMs)];
    while (ms < end) {
      const c = offKm(ms + 2 * stepMs);
      if (b < Infinity && b <= a && b < c) {
        const peakMs = minimise(offKm, ms, ms + 2 * stepMs);
        const near = at(peakMs);
        if (near.offKm < radiusKm) {
          const outside = (t: number) => at(t).offKm - radiusKm;
          return {
            kind: shadow ? "moon-shadow" : "moon-eclipse",
            title,
            peak: new Date(peakMs),
            begin: new Date(crossing(outside, peakMs - periodMs / 4, peakMs)),
            end: new Date(crossing(outside, peakMs, peakMs + periodMs / 4)),
            bodies: shadow ? [planet.name, moon.name, "Sun"] : [moon.name, planet.name, "Sun"],
            rank,
          };
        }
        // A miss. On to just before the next time round, or as far as it is sure to go on missing.
        ms += Math.max(0.8 * periodMs, (near.offKm - radiusKm) / (near.distanceKm * tiltRadPerMs));
        [a, b] = [offKm(ms), offKm(ms + stepMs)];
        continue;
      }
      ms += stepMs;
      [a, b] = [b, c];
    }
    return null;
  });
}

/** One finder for each large moon's shadow, and one for each large moon's eclipses. Our own Moon's are the eclipses in events.ts. */
export function moonCrossingFinders(): EventFinder[] {
  return BODIES.flatMap((moon) => {
    const planet = BODIES.find((b) => b.name === moon.parent);
    if (!planet || planet.name === "Earth" || moon.radiusKm < MIN_RADIUS_KM) return [];
    return [crossingFinder(moon, planet, 1), crossingFinder(moon, planet, -1)];
  });
}
