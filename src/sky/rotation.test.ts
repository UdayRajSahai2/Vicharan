import type { Body } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import horizons from "./__fixtures__/horizons-vectors.json";
import { BODIES, helioPositionsKm, orientationScene } from "./bodies";
import type { Vec3, Vec3Km } from "./frames";
import { type BodyAxes, bodyAxesScene, earthAxesScene } from "./rotation";

/**
 * References: JPL Horizons (DE441), fetched by scripts/fetch-horizons-fixtures.ts.
 *
 * Tolerances, stated before running:
 * - Earth's sub-solar point (ITRF93): 0.05° in longitude and latitude (about 5.5 km, under a third
 *   of a texel of the 2048 px map). Ignored effects add up to under 0.02°: UT1 − UTC (≤ 0.004°),
 *   aberration (0.006°), polar motion (< 1″), light-time to the Moon observer (0.006°).
 * - Sub-Earth points on the Sun, planets, Pluto and moons: 0.1°. Horizons uses the same IAU frames
 *   (MOON_ME for the Moon, which the IAU formula approximates); we ignore aberration (≤ 0.006°).
 */
const EARTH_TOL_DEG = 0.05;
const BODY_TOL_DEG = 0.1;
const JD_UNIX_EPOCH = 2440587.5;
const RAD_TO_DEG = 180 / Math.PI;
/** WGS 84 flattening (NGA TR8350.2); Horizons' ITRF93 ellipsoid differs by under 1e-9. */
const WGS84_F = 1 / 298.257223563;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const newAxes = (): BodyAxes => ({ prime: [0, 0, 0], east90: [0, 0, 0], north: [0, 0, 0] });
/** Wraps an angle difference into (−180°, 180°]. */
const wrapDeg = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;
const dateOf = (jdUt: number) => new Date((jdUt - JD_UNIX_EPOCH) * 86_400_000);
const indexOf = (name: string) => BODIES.findIndex((b) => b.name === name);

function positionsAt(date: Date): Vec3Km[] {
  const out: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  helioPositionsKm(date, out);
  return out;
}

/** East longitude and planetographic latitude (degrees) of direction `d` in a body's frame. */
function lonLat(d: Vec3, a: BodyAxes, equatorialOverPolar: number) {
  const x = dot(d, a.prime);
  const y = dot(d, a.east90);
  const centricLat = Math.atan2(dot(d, a.north), Math.hypot(x, y));
  return {
    eastLonDeg: Math.atan2(y, x) * RAD_TO_DEG,
    graphicLatDeg: Math.atan(Math.tan(centricLat) * equatorialOverPolar ** 2) * RAD_TO_DEG,
  };
}

describe("bodyAxesScene", () => {
  it.each(["Sun", "Mercury", "Earth", "Moon", "Jupiter", "Uranus"])("returns a right-handed orthonormal frame for %s", (name) => {
    const body = BODIES[indexOf(name)]!.ephemeris as { body: Body };
    const a = bodyAxesScene(body.body, new Date("2026-06-21T12:00:00Z"), newAxes());
    for (const v of [a.prime, a.east90, a.north]) expect(Math.hypot(...v)).toBeCloseTo(1, 12);
    expect(dot(a.prime, a.east90)).toBeCloseTo(0, 12);
    expect(dot(a.prime, a.north)).toBeCloseTo(0, 12);
    const [x, y] = [a.prime, a.east90];
    const cross: Vec3 = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    expect(dot(cross, a.north)).toBeCloseTo(1, 12);
  });

  const subEarthCases = Object.entries(horizons.subEarth.bodies).flatMap(([name, ref]) =>
    ref.rows.map((row) => ({ name, ref, row })),
  );

  it.each(subEarthCases)("faces Earth the way Horizons says: $name at JD $row.jdUt", ({ name, ref, row }) => {
    // Horizons gives the body's orientation when the light left it: compare at t − light-time.
    const tObs = dateOf(row.jdUt);
    const tBody = new Date(tObs.getTime() - row.lightTimeMin * 60_000);
    const earth = positionsAt(tObs)[indexOf("Earth")]!;
    const target = positionsAt(tBody)[indexOf(name)]!;
    const toEarth: Vec3 = [earth[0] - target[0], earth[1] - target[1], earth[2] - target[2]];
    const axes = orientationScene(BODIES[indexOf(name)]!, tBody, newAxes());
    const ours = lonLat(toEarth, axes, ref.equatorialRadiusKm / ref.polarRadiusKm);
    const refEastLonDeg = ref.eastPositive ? row.lonDeg : -row.lonDeg;

    expect(Math.abs(wrapDeg(ours.eastLonDeg - refEastLonDeg))).toBeLessThan(BODY_TOL_DEG);
    expect(Math.abs(ours.graphicLatDeg - row.latDeg)).toBeLessThan(BODY_TOL_DEG);
  });
});

describe("earthAxesScene", () => {
  it.each(horizons.earthSubSolar.rows)("puts the sub-solar point where Horizons does at JD $jdUt", (row) => {
    const date = dateOf(row.jdUt);
    const pos = positionsAt(date);
    const sun = pos[indexOf("Sun")]!;
    const earth = pos[indexOf("Earth")]!;
    const toSun: Vec3 = [sun[0] - earth[0], sun[1] - earth[1], sun[2] - earth[2]];
    const ours = lonLat(toSun, earthAxesScene(date, newAxes()), 1 / (1 - WGS84_F));

    expect(Math.abs(wrapDeg(ours.eastLonDeg - row.eastLonDeg))).toBeLessThan(EARTH_TOL_DEG);
    expect(Math.abs(ours.graphicLatDeg - row.geodeticLatDeg)).toBeLessThan(EARTH_TOL_DEG);
  });
});
