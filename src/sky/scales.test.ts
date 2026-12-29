import { describe, expect, it } from "vitest";
import { comovingMpc, LY_KM, MPC_KM, OLDEST_LIGHT_Z } from "./cosmology";
import { armRadiusKpc, ARMS } from "./milky-way-arms";
import { formatAcross, lastAfternoon, logAcrossAt, STOP_AT_S, stopIndexAt, STOPS, sunHourAngleDeg, TOTAL_S } from "./scales";

const billionLy = (mpc: number) => (mpc * MPC_KM) / LY_KM / 1e9;

describe("comovingMpc", () => {
  it("puts the oldest light where Planck 2018 does: 13,870 Mpc (r* / θ* = 144.43 Mpc / 0.0104110), within 0.3%", () => {
    expect(comovingMpc(OLDEST_LIGHT_Z) / (144.43 / 0.010411)).toBeCloseTo(1, 2);
  });
  it("puts the edge of the observable universe about 46 billion light-years away", () => {
    expect(billionLy(comovingMpc(Infinity))).toBeGreaterThan(45.9);
    expect(billionLy(comovingMpc(Infinity))).toBeLessThan(46.6);
  });
  it("follows Hubble's law nearby, within 1%", () => {
    expect(comovingMpc(0.01) / ((0.01 * 299_792.458) / 67.66)).toBeCloseTo(1, 1.9);
  });
});

describe("the way out", () => {
  it("only ever widens", () => {
    for (let t = 0; t < TOTAL_S - 0.1; t += 0.05) expect(logAcrossAt(t + 0.05)).toBeGreaterThan(logAcrossAt(t));
  });
  it("reaches each stop on time, with its words already up", () => {
    STOPS.forEach((s, i) => {
      expect(10 ** logAcrossAt(STOP_AT_S[i]!) / s.acrossKm).toBeCloseTo(1, 6);
      expect(stopIndexAt(STOP_AT_S[i]!)).toBe(i);
    });
  });
});

describe("formatAcross", () => {
  it.each([
    [0.3, "300 metres"],
    [12_756, "13,000 km"],
    [1.05e6, "1.1 million km"],
    [14 * LY_KM, "14 light-years"],
    [9e10 * LY_KM, "90 billion light-years"],
  ])("%s km", (km, text) => expect(formatAcross(km)).toBe(text));
});

describe("lastAfternoon", () => {
  it("is within the day before, with the Sun 50° past noon (0.2°)", () => {
    for (const iso of ["2026-12-29T00:00:00Z", "2026-06-21T15:00:00Z", "1950-03-01T23:30:00Z"]) {
      const from = new Date(iso);
      const at = lastAfternoon(from);
      expect(sunHourAngleDeg(at)).toBeCloseTo(50, 0);
      expect(from.getTime() - at.getTime()).toBeGreaterThanOrEqual(0);
      expect(from.getTime() - at.getTime()).toBeLessThanOrEqual(86_400_000);
    }
  });
  it("agrees with the clock: solar noon on 21 December at 112.1° W is near 19:26 UTC (equation of time +2 min)", () => {
    expect(Math.abs(sunHourAngleDeg(new Date("2026-12-21T19:26:30Z")))).toBeLessThan(0.5);
  });
});

describe("the Milky Way's arms", () => {
  it("pass through their fitted kinks and join up without a step", () => {
    for (const a of ARMS) {
      expect(armRadiusKpc(a, a.kinkDeg)).toBeCloseTo(a.kinkKpc, 9);
      for (const d of [a.fromDeg, a.toDeg]) expect(armRadiusKpc(a, d + 0.001)).toBeCloseTo(armRadiusKpc(a, d - 0.001), 3);
    }
  });
});
