import { describe, expect, it } from "vitest";
import horizons from "./__fixtures__/horizons-vectors.json";
import { BODIES, helioPositionsKm, seenFromEarthKm, surfaceRadiusKm } from "./bodies";
import type { Vec3Km } from "./frames";

/**
 * Reference: JPL Horizons (DE441), geometric vectors, ecliptic of J2000, km, UT time tags.
 * Fetched by scripts/fetch-horizons-fixtures.ts.
 *
 * Tolerances, stated before running:
 * - Sun-relative planets and the Earth-relative Moon: 1 arcminute, astronomy-engine's documented
 *   accuracy, i.e. position error ≤ |r| × tan(1′) ≈ |r| × 2.909e-4.
 * - Galilean moons relative to Jupiter (astronomy-engine uses Lieske's L1.2 theory): ≤ 1% of |r|.
 */
const ONE_ARCMIN = Math.tan(Math.PI / (180 * 60));
const JD_UNIX_EPOCH = 2440587.5;

const index = (name: string) => BODIES.findIndex((b) => b.name === name);

/** Scene axes (x = ecl x, y = ecl z, z = −ecl y) back to ecliptic J2000 axes. */
const toEcliptic = (v: Vec3Km): Vec3Km => [v[0], -v[2], v[1]];

function positionsAt(jdUt: number): Vec3Km[] {
  const out: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  helioPositionsKm(new Date((jdUt - JD_UNIX_EPOCH) * 86_400_000), out);
  return out;
}

function relativeError(name: string, center: string | null, tolFraction: number) {
  const fixture = horizons.bodies[name as keyof typeof horizons.bodies];
  for (const row of fixture.rows) {
    const pos = positionsAt(row.jdUt);
    const p = pos[index(name)]!;
    const c = center ? pos[index(center)]! : ([0, 0, 0] as Vec3Km);
    const ours = toEcliptic([p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
    const ref = [row.xKm, row.yKm, row.zKm];
    const errKm = Math.hypot(ours[0] - ref[0]!, ours[1] - ref[1]!, ours[2] - ref[2]!);
    const rKm = Math.hypot(ref[0]!, ref[1]!, ref[2]!);
    expect(errKm / rKm, `${name} at JD ${row.jdUt}: ${errKm.toFixed(0)} km off`).toBeLessThan(tolFraction);
  }
}

describe("helioPositionsKm against JPL Horizons", () => {
  it.each(["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn", "Uranus", "Neptune", "Pluto"])("%s, heliocentric, within 1 arcminute", (name) => {
    relativeError(name, null, ONE_ARCMIN);
  });

  it("Moon, relative to Earth, within 1 arcminute", () => {
    relativeError("Moon", "Earth", ONE_ARCMIN);
  });

  it.each(["Io", "Europa", "Ganymede", "Callisto"])("%s, relative to Jupiter, within 1%%", (name) => {
    relativeError(name, "Jupiter", 0.01);
  });
});

describe("surfaceRadiusKm", () => {
  const saturn = BODIES[index("Saturn")]!;
  it("is the equatorial radius on the equator and the polar radius at a pole", () => {
    expect(surfaceRadiusKm(saturn, 0)).toBeCloseTo(60_268, 6);
    expect(surfaceRadiusKm(saturn, -1)).toBeCloseTo(54_364, 6);
  });
  it("is the mean radius everywhere on a body drawn as a sphere", () => {
    expect(surfaceRadiusKm(BODIES[index("Moon")]!, 0.7)).toBe(1_737.4);
  });
});

describe("BODIES", () => {
  it("names are unique and every moon's parent exists", () => {
    const names = BODIES.map((b) => b.name);
    expect(new Set(names).size).toBe(names.length);
    for (const b of BODIES) if (b.parent) expect(names).toContain(b.parent);
  });

  it("the Sun is first (the explorer lights the scene from index 0)", () => {
    expect(BODIES[0]!.name).toBe("Sun");
  });
});

/**
 * Reference: astronomy-engine's own transit search, checked against NASA's catalogue, and the pairing of Venus and Jupiter worked out
 * from JPL Horizons' apparent places (events.test.ts). Tolerance, stated before running: 0.002°, as there.
 */
describe("seenFromEarthKm", () => {
  const seen = (iso: string) => {
    const pos: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
    const lightMs = new Float64Array(BODIES.length);
    const date = new Date(iso);
    helioPositionsKm(date, pos);
    seenFromEarthKm(date, pos, lightMs);
    const at = (name: string) => BODIES.findIndex((b) => b.name === name);
    const from = pos[at("Earth")]!;
    const dir = (name: string) => pos[at(name)]!.map((x, k) => x - from[k]!) as Vec3Km;
    const apartDeg = (a: string, b: string) => {
      const [u, v] = [dir(a), dir(b)];
      const cross = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]);
      return (Math.atan2(cross, u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) * 180) / Math.PI;
    };
    return { apartDeg, lightS: (name: string) => lightMs[at(name)]! / 1000, pos, at };
  };
  it("puts Venus on the Sun in June 2012, 554 arcseconds from its centre", () => {
    expect(Math.abs(seen("2012-06-06T01:29:36Z").apartDeg("Venus", "Sun") - 554.4 / 3600)).toBeLessThan(0.002);
  });
  it("puts Venus 0.612° from Jupiter on 10 November 2028", () => {
    expect(Math.abs(seen("2028-11-10T00:53:00Z").apartDeg("Venus", "Jupiter") - 0.612)).toBeLessThan(0.002);
  });
  it("gives sunlight 8.2 to 8.5 minutes, and a moon the light time of its planet", () => {
    const s = seen("2027-01-08T00:00:00Z");
    expect(s.lightS("Sun")).toBeGreaterThan(490);
    expect(s.lightS("Sun")).toBeLessThan(508);
    expect(s.lightS("Io")).toBe(s.lightS("Jupiter"));
    const gap = Math.hypot(...s.pos[s.at("Io")]!.map((x, k) => x - s.pos[s.at("Jupiter")]![k]!));
    expect(gap).toBeGreaterThan(419_000);
    expect(gap).toBeLessThan(425_000);
  });
});
