import { describe, expect, it } from "vitest";
import { AU_KM, BODIES } from "../sky/bodies";
import { distancesFromEarth } from "./text-only";

describe("distancesFromEarth", () => {
  const at = new Date("2026-12-14T00:00:00Z");
  const rows = distancesFromEarth(at);

  it("lists every body once, Earth first, then nearest first", () => {
    expect(rows.map((r) => r.name).sort()).toEqual(BODIES.map((b) => b.name).sort());
    expect(rows[0]).toMatchObject({ name: "Earth", fromEarthKm: null });
    for (let i = 2; i < rows.length; i++) {
      expect(rows[i]!.fromEarthKm!).toBeGreaterThanOrEqual(rows[i - 1]!.fromEarthKm!);
    }
  });

  it("puts the Moon nearest, at a real lunar distance", () => {
    // Lunar perigee and apogee extremes: about 356,400 to 406,700 km (NASA Moon fact sheet).
    expect(rows[1]!.name).toBe("Moon");
    expect(rows[1]!.fromEarthKm!).toBeGreaterThan(356_000);
    expect(rows[1]!.fromEarthKm!).toBeLessThan(407_000);
  });

  it("gives Earth a real distance from the Sun and the Sun none", () => {
    // Perihelion 0.983 AU, aphelion 1.017 AU (NASA Earth fact sheet); mid-December is near perihelion.
    const earth = rows.find((r) => r.name === "Earth")!;
    expect(earth.fromSunKm! / AU_KM).toBeGreaterThan(0.983);
    expect(earth.fromSunKm! / AU_KM).toBeLessThan(0.986);
    expect(rows.find((r) => r.name === "Sun")?.fromSunKm).toBeNull();
  });
});
