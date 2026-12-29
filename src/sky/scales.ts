import { Body, Equator, Observer, SiderealTime } from "astronomy-engine";
import { PLACE } from "./cosmos-data";
import { LY_KM } from "./cosmology";
import { AU_KM } from "./frames";

/** The way out from the ground to everything we can see, for "How big?". Pure. */

/** One stop: how much space the narrower side of the view spans, km, and how long the way there takes, seconds. */
export interface Stop {
  id: StopId;
  acrossKm: number;
  seconds: number;
}
export type StopId = "rim" | "canyon" | "earth" | "moon" | "planets" | "gap" | "stars" | "galaxy" | "group" | "web" | "map" | "light" | "beyond";

export const STOPS: readonly Stop[] = [
  { id: "rim", acrossKm: 0.2, seconds: 0 },
  { id: "canyon", acrossKm: 55, seconds: 11 },
  { id: "earth", acrossKm: 21_000, seconds: 11 },
  { id: "moon", acrossKm: 1.05e6, seconds: 10 },
  { id: "planets", acrossKm: 1.25e10, seconds: 13 },
  { id: "gap", acrossKm: 14 * LY_KM, seconds: 12 },
  { id: "stars", acrossKm: 1_500 * LY_KM, seconds: 9 },
  { id: "galaxy", acrossKm: 1.35e5 * LY_KM, seconds: 11 },
  { id: "group", acrossKm: 4.6e6 * LY_KM, seconds: 10 },
  { id: "web", acrossKm: 9e8 * LY_KM, seconds: 12 },
  { id: "map", acrossKm: 3.6e10 * LY_KM, seconds: 11 },
  { id: "light", acrossKm: 1.12e11 * LY_KM, seconds: 9 },
  { id: "beyond", acrossKm: 9e11 * LY_KM, seconds: 11 },
];

/** When the view reaches each stop, seconds from the start. */
export const STOP_AT_S: readonly number[] = STOPS.reduce<number[]>((at, s, i) => [...at, (at[i - 1] ?? 0) + s.seconds], []);
export const TOTAL_S = STOP_AT_S[STOP_AT_S.length - 1]!;

const LOGS = STOPS.map((s) => Math.log10(s.acrossKm));
/** Speed at each stop, powers of ten per second: a third of the average around it, so the view lingers without halting. */
const SPEEDS = STOPS.map((_, i) => {
  if (i === 0 || i === STOPS.length - 1) return 0;
  const before = (LOGS[i]! - LOGS[i - 1]!) / STOPS[i]!.seconds;
  const after = (LOGS[i + 1]! - LOGS[i]!) / STOPS[i + 1]!.seconds;
  return (0.33 * 2 * before * after) / (before + after);
});

/** The view's narrower side at `seconds`, as a power of ten of km. Always widening (cubic Hermite, slopes small enough to stay monotone). */
export function logAcrossAt(seconds: number): number {
  const t = Math.min(Math.max(seconds, 0), TOTAL_S);
  let i = 0;
  while (i < STOPS.length - 2 && t > STOP_AT_S[i + 1]!) i++;
  const span = STOP_AT_S[i + 1]! - STOP_AT_S[i]!;
  const u = (t - STOP_AT_S[i]!) / span;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * LOGS[i]! + (u3 - 2 * u2 + u) * span * SPEEDS[i]! + (3 * u2 - 2 * u3) * LOGS[i + 1]! + (u3 - u2) * span * SPEEDS[i + 1]!;
}

/** The words of a stop come up this long before the view settles there. */
const WORDS_EARLY_S = 3.2;

/** Which stop's words belong to `seconds`. */
export function stopIndexAt(seconds: number): number {
  let i = 0;
  while (i < STOPS.length - 1 && seconds >= STOP_AT_S[i + 1]! - WORDS_EARLY_S) i++;
  return i;
}

/** A size for people: metres, km, AU, light-years. Two or three figures: a view's width is not a measurement. */
export function formatAcross(km: number): string {
  const n = (v: number, unit: string) => `${Number(v.toPrecision(2)).toLocaleString("en")} ${unit}`;
  if (km < 1) return n(km * 1000, "metres");
  if (km < 1e6) return n(km, "km");
  if (km < 1e9) return n(km / 1e6, "million km");
  const ly = km / LY_KM;
  if (ly < 0.1) return n(km / AU_KM, "times the Earth–Sun distance");
  if (ly < 1e6) return n(ly, "light-years");
  if (ly < 1e9) return n(ly / 1e6, "million light-years");
  return n(ly / 1e9, "billion light-years");
}

/** Hour angle of the Sun at PLACE, degrees: 0 at noon, 90 six hours later. */
export function sunHourAngleDeg(date: Date): number {
  const sun = Equator(Body.Sun, date, new Observer(PLACE.latDeg, PLACE.lonDeg, 0), true, true);
  const deg = (SiderealTime(date) - sun.ra) * 15 + PLACE.lonDeg;
  return ((deg % 360) + 540) % 360 - 180;
}

/** Mid-afternoon: the photographs are of daylight, and night's edge is on its way. */
const AFTERNOON_DEG = 50;

/** The last mid-afternoon at PLACE before `date`, so the Earth that comes into view is lit as its photographs are. */
export function lastAfternoon(date: Date): Date {
  const since = (((sunHourAngleDeg(date) - AFTERNOON_DEG) % 360) + 360) % 360;
  return new Date(date.getTime() - (since / 15) * 3_600_000);
}
