import { describe, expect, it } from "vitest";
import { nextIoShadow, nextSeason, nextTotalLunarEclipse, nextTotalSolarEclipse, upcomingMoments } from "./moments";

/**
 * Reference: NASA's Five Millennium Catalog of Solar Eclipses, 2001 to 2100
 * (https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html, read 2026-12-28): greatest eclipse in TD,
 * its predicted ΔT, and the place to the nearest degree.
 * Tolerance, stated before running: 60 s in time (ΔT predictions differ by several seconds) and 1° in place.
 */
const NASA_TOTAL = [
  { after: "2026-12-28T00:00:00Z", td: "2027-08-02T10:07:50Z", deltaTS: 76, latDeg: 26, lonDeg: 33 },
  { after: "2027-09-01T00:00:00Z", td: "2028-07-22T02:56:40Z", deltaTS: 77, latDeg: -16, lonDeg: 127 },
];

describe("nextTotalSolarEclipse", () => {
  it.each(NASA_TOTAL)("matches NASA's catalogue for $td", ({ after, td, deltaTS, latDeg, lonDeg }) => {
    const m = nextTotalSolarEclipse(new Date(after));
    const refMs = Date.parse(td) - deltaTS * 1000;
    expect(Math.abs(m.peak.getTime() - refMs)).toBeLessThan(60_000);
    expect(Math.abs(m.place!.latDeg - latDeg)).toBeLessThan(1);
    expect(Math.abs(m.place!.lonDeg - lonDeg)).toBeLessThan(1);
  });
});

describe("other moments", () => {
  const after = new Date("2026-12-28T12:00:00Z");
  it("finds the total lunar eclipse of 31 December 2028, skipping the partial and penumbral ones before it", () => {
    expect(nextTotalLunarEclipse(after).peak.toISOString().slice(0, 13)).toBe("2028-12-31T16");
  });
  it("finds the next season, across a year end", () => {
    const m = nextSeason(after);
    expect(m.title).toBe("March equinox");
    expect(m.peak.toISOString().slice(0, 10)).toBe("2027-03-20");
  });
  it("finds Io's shadow within one of its orbits", () => {
    const waitDays = (nextIoShadow(after).peak.getTime() - after.getTime()) / 86_400_000;
    expect(waitDays).toBeGreaterThanOrEqual(0);
    expect(waitDays).toBeLessThan(1.85);
  });
  it("lists them soonest first", () => {
    const t = upcomingMoments(after).map((m) => m.peak.getTime());
    expect(t).toEqual([...t].sort((a, b) => a - b));
  });
});
