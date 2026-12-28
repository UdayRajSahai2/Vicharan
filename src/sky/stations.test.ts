import { describe, expect, it } from "vitest";
import published from "../../public/data/stations.json";
import { STATION_NAMES, earthFrame, isStationData, type StationData, stationPresent, stationStateAt, stationTrust, toStations } from "./stations";

/** CelesTrak elements of 27 December 2026, kept fixed for the test. */
const DATA: StationData = {
  fetchedUtc: "2026-12-28T00:00:00Z",
  stations: [
    { name: "International Space Station", elements: { epochUtcMs: Date.parse("2026-12-27T15:16:57.428Z"), revPerDay: 15.50019224, eccentricity: 0.00065181, inclinationDeg: 51.6323, nodeDeg: 62.597, argPerigeeDeg: 173.8499, meanAnomalyDeg: 186.2571, bstar: 9.9677441e-5 } },
    { name: "Hubble Space Telescope", elements: { epochUtcMs: Date.parse("2026-12-27T21:50:09.801Z"), revPerDay: 15.32702628, eccentricity: 0.00023055, inclinationDeg: 28.4712, nodeDeg: 194.5596, argPerigeeDeg: 131.9974, meanAnomalyDeg: 228.0819, bstar: 0.00008802766 } },
  ],
};
/**
 * JPL Horizons, targets -125544 and -48, Earth-centred, ICRF equator, km, UT, read 2026-12-28.
 * Tolerance: 15 km over two days.
 */
const REFERENCE: Record<string, [string, number, number, number][]> = {
  "International Space Station": [
    ["2026-12-27T18:00:00Z", 3834.970717651133, -1750.94044185054, -5335.519117807708],
    ["2026-12-28T06:00:00Z", -3194.596801635093, -5980.463052265624, -392.5365247022691],
    ["2026-12-29T00:00:00Z", -353.9845753076547, 5331.816685834689, 4193.077808928374],
    ["2026-12-29T18:00:00Z", 3983.042028619902, -1646.436649473876, -5259.6677712851],
  ],
  "Hubble Space Telescope": [
    ["2026-12-27T18:00:00Z", 5879.106107154341, 3376.535641515522, -938.9710422791869],
    ["2026-12-28T06:00:00Z", 158.4006079184073, -6033.512254475342, 3216.150150764792],
    ["2026-12-29T00:00:00Z", -419.9733940594184, 6008.09958719436, -3258.680420456955],
    ["2026-12-29T18:00:00Z", 672.4757169355364, -5980.668502773658, 3248.289554764164],
  ],
};
const TOLERANCE_KM = 15;

describe("public/data/stations.json", () => {
  // Refreshed without anyone looking (.github/workflows/deploy.yml), so a bad download must stop the deploy.
  it("holds believable orbits for every station", () => {
    expect(isStationData(published)).toBe(true);
    expect(published.stations.map((s) => s.name)).toEqual([...STATION_NAMES]);
  });
});

describe("stations against JPL Horizons", () => {
  const cases = toStations(DATA).flatMap((s) => REFERENCE[s.name]!.map((ref) => ({ s, name: s.name, at: ref[0], ref })));
  it.each(cases)("$name at $at", ({ s, ref }) => {
    const date = new Date(ref[0]);
    const p: [number, number, number] = [0, 0, 0];
    stationStateAt(s, date.getTime(), earthFrame(date), p, [0, 0, 0]);
    // Scene axes back to the J2000 equator: ecliptic (x, −z, y), then turned by the obliquity.
    const e = (84381.448 / 3600) * (Math.PI / 180);
    const [x, ye, ze] = [p[0], -p[2], p[1]];
    const y = ye * Math.cos(e) - ze * Math.sin(e);
    const z = ye * Math.sin(e) + ze * Math.cos(e);
    expect(Math.hypot(x - ref[1], y - ref[2], z - ref[3])).toBeLessThan(TOLERANCE_KM);
  });
});

describe("station data", () => {
  const [iss] = toStations(DATA);
  it("is absent before launch and long after its elements", () => {
    expect(stationPresent(iss!, Date.UTC(1997, 0))).toBe(false);
    expect(stationPresent(iss!, Date.UTC(2029, 0))).toBe(false);
    expect(stationPresent(iss!, Date.UTC(2026, 11, 28))).toBe(true);
  });
  it("says when its place is only a guess", () => {
    expect(stationTrust(iss!, Date.UTC(2026, 11, 28))).toBe("good");
    expect(stationTrust(iss!, Date.UTC(2027, 2, 1))).toBe("orbit-only");
  });
  it("rejects malformed data", () => {
    expect(isStationData(DATA)).toBe(true);
    expect(isStationData({ ...DATA, stations: [{ name: "Mir", elements: DATA.stations[0]!.elements }] })).toBe(false);
    expect(isStationData({ ...DATA, stations: [{ name: DATA.stations[0]!.name, elements: { ...DATA.stations[0]!.elements, revPerDay: 1 } }] })).toBe(false);
    expect(isStationData(null)).toBe(false);
  });
});
