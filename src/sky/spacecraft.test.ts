import { Body } from "astronomy-engine";
import spacecraftJson from "../../public/data/spacecraft.json";
import { describe, expect, it } from "vitest";
import { helioPositionKm } from "./bodies";
import { distanceKm, type Vec3Km } from "./frames";
import { interpolationError, type Spacecraft, spacecraftStateAt, toSceneTracks } from "./spacecraft";
import { isSpacecraftData, SPACECRAFT_FORMAT, utcMsFromTdbJd } from "./spacecraft-data";

describe("utcMsFromTdbJd", () => {
  it("takes TT − UTC = 69.184 s off a TDB Julian date", () => {
    // JD 2461000.5 TDB = 2025-11-21T00:00:00 TDB.
    expect(utcMsFromTdbJd(2_461_000.5)).toBe(Date.UTC(2025, 10, 21) - 69_184);
  });
  it("refuses dates before 2017, where the leap-second count differs", () => {
    expect(() => utcMsFromTdbJd(2_457_000.5)).toThrow(RangeError);
  });
});

/** A track whose positions are a cubic in time (km, t in s), which cubic Hermite must reproduce exactly. */
function cubicTrack(): { track: Spacecraft; at: (tS: number) => Vec3Km } {
  const at = (t: number): Vec3Km => [1e8 + 20 * t + 1e-6 * t * t, -3e7 + 5 * t - 2e-12 * t ** 3, 4e6 + 1e-11 * t ** 3];
  const vel = (t: number): Vec3Km => [20 + 2e-6 * t, 5 - 6e-12 * t * t, 3e-11 * t * t];
  const n = 5;
  const posKm = new Float64Array(n * 3);
  const velKmS = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    posKm.set(at(i * 86_400), i * 3);
    velKmS.set(vel(i * 86_400), i * 3);
  }
  const track: Spacecraft = {
    name: "Test",
    horizonsName: "Test",
    fetchedUtcMs: 0,
    startUtcMs: 0,
    stepMs: 86_400_000,
    endUtcMs: (n - 1) * 86_400_000,
    posKm,
    velKmS,
  };
  return { track, at };
}

describe("spacecraftStateAt", () => {
  it("reproduces motion that is cubic in time, between and at the states", () => {
    const { track, at } = cubicTrack();
    const out: Vec3Km = [0, 0, 0];
    for (const tS of [0, 30_000, 86_400, 200_000, 4 * 86_400]) {
      expect(spacecraftStateAt(track, tS * 1000, out)).toBe(true);
      // 1 mm: float64 rounding on values near 1e8 km is about 1e-8 km.
      expect(distanceKm(out, at(tS))).toBeLessThan(1e-6);
    }
    const err = interpolationError(track, 150_000_000);
    expect(err?.posKm).toBeLessThan(1e-6);
    expect(err?.speedKmS).toBeLessThan(1e-9);
  });
  it("is false outside the track", () => {
    const { track } = cubicTrack();
    expect(spacecraftStateAt(track, -1, [0, 0, 0])).toBe(false);
    expect(spacecraftStateAt(track, track.endUtcMs + 1, [0, 0, 0])).toBe(false);
  });
});

describe("public/data/spacecraft.json", () => {
  const data: unknown = spacecraftJson;

  it("passes the guard", () => {
    expect(isSpacecraftData(data)).toBe(true);
    expect(isSpacecraftData({ format: SPACECRAFT_FORMAT, source: "x", craft: [{ name: "x" }] })).toBe(false);
  });

  // An independent check of the frame and time handling: Horizons' spacecraft against
  // astronomy-engine's planets. Tolerances fixed before the run, from the orbits themselves.
  const tracks = isSpacecraftData(data) ? toSceneTracks(data) : [];
  const find = (name: string) => tracks.find((t) => t.name === name)!;
  const dates = [new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2026, 10, 21))];

  it("puts JWST about 1.5 million km from Earth, on the side away from the Sun (Sun–Earth L2)", () => {
    for (const date of dates) {
      const jwst: Vec3Km = [0, 0, 0];
      expect(spacecraftStateAt(find("James Webb Space Telescope"), date.getTime(), jwst)).toBe(true);
      const earth = helioPositionKm(Body.Earth, date);
      const d = distanceKm(jwst, earth);
      // L2 is 1.5 million km out; the halo orbit swings up to about 0.8 million km around it.
      expect(d).toBeGreaterThan(1.0e6);
      expect(d).toBeLessThan(2.0e6);
      // Angle between Sun → Earth and Earth → JWST: under 35° (0.8 / 1.5 million km ≈ 28°).
      const cos =
        ((jwst[0] - earth[0]) * earth[0] + (jwst[1] - earth[1]) * earth[1] + (jwst[2] - earth[2]) * earth[2]) /
        (d * Math.hypot(...earth));
      expect(cos).toBeGreaterThan(Math.cos((35 * Math.PI) / 180));
    }
  });

  it("puts Juno within 0.06 AU of Jupiter (its orbit reaches about 0.05 AU out)", () => {
    for (const date of dates) {
      const juno: Vec3Km = [0, 0, 0];
      expect(spacecraftStateAt(find("Juno"), date.getTime(), juno)).toBe(true);
      expect(distanceKm(juno, helioPositionKm(Body.Jupiter, date))).toBeLessThan(0.06 * 149_597_870.7);
    }
  });
});
