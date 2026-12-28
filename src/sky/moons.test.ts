import { describe, expect, it } from "vitest";
import positions from "./__fixtures__/moon-positions.json";
import { BODIES, orientationScene } from "./bodies";
import type { Vec3 } from "./frames";
import { moonOffsetEqjKm } from "./moon-orbit";
import { MOON_ELEMENTS } from "./moons";
import data from "./moon-elements.json";
import { axesFromPole, type BodyAxes } from "./rotation";

/**
 * Reference: JPL Horizons positions between 2000 and 2050 that the fit never saw
 * (scripts/make-moon-elements.ts). Tolerance: 3% of the orbit for the moons drawn as worlds, 5% for the
 * small inner ones, and never more than the error recorded with each moon.
 */
describe("moon orbits against JPL Horizons", () => {
  it.each(MOON_ELEMENTS.map((m) => [m.name, m] as const))("%s", (name, m) => {
    const rows = positions.moons[name as keyof typeof positions.moons];
    expect(rows.length).toBeGreaterThan(1);
    for (const [jd, x, y, z] of rows as [number, number, number, number][]) {
      const p = moonOffsetEqjKm(m, jd - data.epochJdTdb, [0, 0, 0]);
      const offKm = Math.hypot(p[0] - x, p[1] - y, p[2] - z);
      expect(offKm).toBeLessThanOrEqual(m.maxErrorKm);
      expect(offKm / m.aKm).toBeLessThan(m.smallMoonOf ? 0.05 : 0.03);
    }
  });
});

/**
 * Reference: IAU WGCCRE 2015 pole and prime meridian, from NAIF pck00011.tpc, with the terms above 1°.
 * Tolerance: 5°. The IAU fixes some of these grids by a crater, not by the face towards the planet, and the
 * rule leaves out small swings, so a few degrees are expected (Enceladus 4.5°, Triton 3.0°, most under 3°).
 */
const IAU: Record<string, (d: number, T: number) => [raDeg: number, decDeg: number, wDeg: number]> = {
  Enceladus: (d) => [40.66, 83.52, 6.32 + 262.7318996 * d],
  Dione: (d) => [40.66, 83.52, 357.6 + 131.5349316 * d],
  Titan: (d) => [39.4827, 83.4279, 186.5855 + 22.5769768 * d],
  Iapetus: (d, T) => [318.16 - 3.949 * T, 75.03 - 1.143 * T, 355.2 + 4.5379572 * d],
  Ariel: (d) => [257.43, -15.1, 156.22 - 142.8356681 * d],
  Oberon: (d) => [257.43, -15.1, 6.77 - 26.7394932 * d],
  Triton: (d, T) => {
    const n7 = ((177.85 + 52.316 * T) * Math.PI) / 180;
    return [
      299.36 - 32.35 * Math.sin(n7) - 6.28 * Math.sin(2 * n7) - 2.08 * Math.sin(3 * n7),
      41.17 + 22.55 * Math.cos(n7) + 2.1 * Math.cos(2 * n7) + 0.55 * Math.cos(3 * n7),
      296.53 - 61.2572637 * d + 22.25 * Math.sin(n7) + 6.73 * Math.sin(2 * n7) + 2.05 * Math.sin(3 * n7),
    ];
  },
  Charon: (d) => [132.993, -6.163, 122.695 + 56.3625225 * d],
};
const angleDeg = (a: Vec3, b: Vec3) => (Math.acos(Math.min(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], 1)) * 180) / Math.PI;
const newAxes = (): BodyAxes => ({ prime: [0, 0, 0], east90: [0, 0, 0], north: [0, 0, 0] });

describe("moons that keep one face to their planet", () => {
  it.each(Object.keys(IAU))("%s is turned as the IAU says", (name) => {
    const body = BODIES.find((b) => b.name === name)!;
    for (const iso of ["2026-12-28T00:00:00Z", "2031-05-03T07:00:00Z"]) {
      const date = new Date(iso);
      const d = (date.getTime() + 69_184 - Date.UTC(2000, 0, 1, 12)) / 86_400_000;
      const [ra, dec, w] = IAU[name]!(d, d / 36_525).map((x) => (x * Math.PI) / 180) as [number, number, number];
      const iau = axesFromPole(ra, dec, w, newAxes());
      const ours = orientationScene(body, date, newAxes());
      expect(angleDeg(ours.north, iau.north)).toBeLessThan(5);
      expect(angleDeg(ours.prime, iau.prime)).toBeLessThan(5);
    }
  });
});
