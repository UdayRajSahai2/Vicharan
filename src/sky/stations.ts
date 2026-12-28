/**
 * Where the space stations and Hubble are: SGP4 on the latest published orbit elements
 * (public/data/stations.json, written by scripts/fetch-stations.ts).
 *
 * Pure: no DOM, no network.
 */
import { Rotation_EQD_EQJ, SiderealTime } from "astronomy-engine";
import { eqjToSceneAxes, type Vec3, type Vec3Km } from "./frames";
import { type GpElements, type Propagator, sgp4 } from "./sgp4";

export const STATION_NAMES = ["International Space Station", "Hubble Space Telescope", "Tiangong space station"] as const;
export type StationName = (typeof STATION_NAMES)[number];

/** First launch of each, UTC: NASA (ISS, Zarya 20 November 1998; Hubble 24 April 1990), CNSA (Tianhe 29 April 2021). */
const LAUNCHED_UTC_MS: Record<StationName, number> = {
  "International Space Station": Date.UTC(1998, 10, 20),
  "Hubble Space Telescope": Date.UTC(1990, 3, 24),
  "Tiangong space station": Date.UTC(2021, 3, 29),
};

export interface StationData {
  fetchedUtc: string;
  stations: { name: StationName; elements: GpElements }[];
}

export interface Station {
  name: StationName;
  epochUtcMs: number;
  propagate: Propagator;
  periodMs: number;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const within = (v: unknown, min: number, max: number) => typeof v === "number" && v >= min && v <= max;

export function isStationData(v: unknown): v is StationData {
  return (
    isRecord(v) &&
    typeof v.fetchedUtc === "string" &&
    !Number.isNaN(Date.parse(v.fetchedUtc)) &&
    Array.isArray(v.stations) &&
    v.stations.every((s) => {
      if (!isRecord(s) || !(STATION_NAMES as readonly unknown[]).includes(s.name) || !isRecord(s.elements)) return false;
      const e = s.elements;
      return (
        within(e.epochUtcMs, Date.UTC(2020, 0), Date.UTC(2100, 0)) &&
        within(e.revPerDay, 13, 16.2) && // roughly 300 to 1,300 km up
        within(e.eccentricity, 0, 0.02) &&
        within(e.inclinationDeg, 0, 180) &&
        within(e.nodeDeg, 0, 360) &&
        within(e.argPerigeeDeg, 0, 360) &&
        within(e.meanAnomalyDeg, 0, 360) &&
        within(e.bstar, -0.1, 0.1)
      );
    })
  );
}

export function toStations(data: StationData): Station[] {
  return data.stations.map(({ name, elements }) => ({
    name,
    epochUtcMs: elements.epochUtcMs,
    propagate: sgp4(elements),
    periodMs: 86_400_000 / elements.revPerDay,
  }));
}

const DAY_MS = 86_400_000;
/** Beyond this from the elements' date the model means nothing: drag and engine burns have changed the orbit. */
const LONGEST_REACH_DAYS = 365;

/** Whether a station was up at `utcMs` and its elements still say anything about it. */
export function stationPresent(s: Station, utcMs: number): boolean {
  return utcMs >= LAUNCHED_UTC_MS[s.name] && Math.abs(utcMs - s.epochUtcMs) <= LONGEST_REACH_DAYS * DAY_MS;
}

export type StationTrust = "good" | "rough" | "orbit-only";

/**
 * How far to believe the place shown. Against JPL Horizons the ISS was within about 10 km for two days
 * (stations.test.ts); the error along the orbit grows roughly with the square of the time, and an engine
 * burn can shift it at any moment. "orbit-only": the orbit is about right, the place along it a guess.
 */
export function stationTrust(s: Station, utcMs: number): StationTrust {
  const days = Math.abs(utcMs - s.epochUtcMs) / DAY_MS;
  return days <= 3 ? "good" : days <= 14 ? "rough" : "orbit-only";
}

const pos: Vec3 = [0, 0, 0];
const vel: Vec3 = [0, 0, 0];

/** TEME → scene axes at `date`, reused for several points of the same instant. */
export interface EarthFrame {
  /** Columns of EQD → EQJ (astronomy-engine). */
  rot: number[][];
  /** Angle from the mean to the true equinox, rad: TEME counts from the mean one. */
  equinoxRad: number;
}

/** Greenwich mean sidereal time, hours (IAU 1982, Meeus, Astronomical Algorithms, eq. 12.4). */
function gmstHours(utcMs: number): number {
  const d = (utcMs - Date.UTC(2000, 0, 1, 12)) / DAY_MS;
  const T = d / 36_525;
  const deg = 280.46061837 + 360.98564736629 * d + 0.000387933 * T * T - (T * T * T) / 38_710_000;
  return (((deg % 360) + 360) % 360) / 15;
}

export function earthFrame(date: Date): EarthFrame {
  let hours = SiderealTime(date) - gmstHours(date.getTime());
  if (hours > 12) hours -= 24;
  if (hours < -12) hours += 24;
  return { rot: Rotation_EQD_EQJ(date).rot, equinoxRad: (hours * Math.PI) / 12 };
}

function toScene(f: EarthFrame, v: Vec3, out: Vec3): Vec3 {
  const c = Math.cos(f.equinoxRad);
  const s = Math.sin(f.equinoxRad);
  const x = c * v[0] - s * v[1];
  const y = s * v[0] + c * v[1];
  const z = v[2];
  const r = f.rot;
  return eqjToSceneAxes(
    r[0]![0]! * x + r[1]![0]! * y + r[2]![0]! * z,
    r[0]![1]! * x + r[1]![1]! * y + r[2]![1]! * z,
    r[0]![2]! * x + r[1]![2]! * y + r[2]![2]! * z,
    out,
  );
}

/** Position (km) and velocity (km/s) relative to Earth's centre, scene axes, at `utcMs`; `frame` for that time (it barely changes in a day). */
export function stationStateAt(s: Station, utcMs: number, frame: EarthFrame, outPosKm: Vec3Km, outVelKmS: Vec3): void {
  s.propagate(utcMs, pos, vel);
  toScene(frame, pos, outPosKm);
  toScene(frame, vel, outVelKmS);
}
