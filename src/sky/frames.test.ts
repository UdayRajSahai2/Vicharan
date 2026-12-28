import { RotateVector, Rotation_EQJ_ECL, Vector, MakeTime } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import { eqjToSceneAxes, raDecToSceneUnit, type Vec3 } from "./frames";

const out = (): Vec3 => [0, 0, 0];

describe("eqjToSceneAxes", () => {
  it("matches astronomy-engine RotateVector(Rotation_EQJ_ECL) then the scene axis swap", () => {
    const rot = Rotation_EQJ_ECL();
    const t = MakeTime(new Date("2026-01-01T00:00:00Z"));
    for (const [x, y, z] of [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0.3, -1.7, 2.2],
    ] as const) {
      const ecl = RotateVector(rot, new Vector(x, y, z, t));
      const s = eqjToSceneAxes(x, y, z, out());
      expect(s[0]).toBeCloseTo(ecl.x, 14);
      expect(s[1]).toBeCloseTo(ecl.z, 14);
      expect(s[2]).toBeCloseTo(-ecl.y, 14);
    }
  });
});

describe("raDecToSceneUnit", () => {
  // The vernal equinox (RA 0h, Dec 0°) is the +x axis in both EQJ and the ecliptic.
  it("puts the vernal equinox on +x", () => {
    const s = raDecToSceneUnit(0, 0, out());
    expect(s[0]).toBeCloseTo(1, 12);
    expect(s[1]).toBeCloseTo(0, 12);
    expect(s[2]).toBeCloseTo(0, 12);
  });

  // North ecliptic pole: RA 18h, Dec 90° − ε, with ε = 23.4392911° (J2000 mean obliquity, IAU 1980).
  it("puts the north ecliptic pole straight up (+y)", () => {
    const s = raDecToSceneUnit(18, 90 - 23.4392911, out());
    expect(s[1]).toBeCloseTo(1, 9);
  });

  it("returns unit vectors", () => {
    const s = raDecToSceneUnit(5.27815, 45.998, out()); // Capella
    expect(Math.hypot(...s)).toBeCloseTo(1, 12);
  });
});
