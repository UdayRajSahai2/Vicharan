/**
 * The file format of public/data/spacecraft.json (deep-space spacecraft from JPL Horizons),
 * shared by the script that writes it (scripts/fetch-spacecraft.ts) and the browser code that
 * reads it. No imports, so the Node script can load it directly.
 *
 * States are stored as Horizons gives them: geometric heliocentric states (no light-time or
 * aberration), ICRF axes (J2000 equator, EQJ, to 0.02″), km and km/s, evenly spaced. Times are
 * UTC ms, converted from Horizons' TDB tags with utcMsFromTdbJd, as Kaksha does.
 *
 * Pure: no DOM, no network, no file system.
 */

export const SPACECRAFT_FORMAT = "vicharan-spacecraft-1";

/** Values per state in `states`: x, y, z (km), vx, vy, vz (km/s), ICRF, heliocentric. */
export const STATE_STRIDE = 6;

export interface SpacecraftTrack {
  /** Display name, e.g. "Voyager 1". */
  name: string;
  /** JPL Horizons ID, e.g. -31. */
  horizonsId: number;
  /** The target name Horizons printed, e.g. "Voyager 1 (spacecraft) (-31)". */
  horizonsName: string;
  /** When Horizons was asked, UTC (ISO 8601). States after it are predictions. */
  fetchedUtc: string;
  /** Time of state 0, UTC ms. */
  startUtcMs: number;
  /** Time between states, ms. */
  stepMs: number;
  /** Flat states, STATE_STRIDE per state, evenly spaced from startUtcMs. */
  states: number[];
}

export interface SpacecraftData {
  format: typeof SPACECRAFT_FORMAT;
  source: string;
  craft: SpacecraftTrack[];
}

/** Ten years at one state a day is far beyond any file this app writes. */
const MAX_STATES = 3_660;
const MAX_TEXT = 80;

/** Guard for JSON fetched in the browser. A bad file means no spacecraft, never a crash. */
export function isSpacecraftData(v: unknown): v is SpacecraftData {
  if (typeof v !== "object" || v === null) return false;
  const d = v as Record<string, unknown>;
  if (d.format !== SPACECRAFT_FORMAT || typeof d.source !== "string") return false;
  if (!Array.isArray(d.craft)) return false;
  return d.craft.every((c: unknown) => {
    if (typeof c !== "object" || c === null) return false;
    const k = c as Record<string, unknown>;
    if (typeof k.name !== "string" || k.name.length === 0 || k.name.length > MAX_TEXT) return false;
    if (typeof k.horizonsName !== "string" || k.horizonsName.length > MAX_TEXT) return false;
    if (typeof k.horizonsId !== "number" || !Number.isInteger(k.horizonsId)) return false;
    if (typeof k.fetchedUtc !== "string" || Number.isNaN(Date.parse(k.fetchedUtc))) return false;
    if (typeof k.startUtcMs !== "number" || !Number.isFinite(k.startUtcMs)) return false;
    if (typeof k.stepMs !== "number" || !(k.stepMs > 0)) return false;
    const s = k.states;
    if (!Array.isArray(s) || s.length < STATE_STRIDE * 2 || s.length % STATE_STRIDE !== 0) return false;
    if (s.length / STATE_STRIDE > MAX_STATES) return false;
    return s.every((n) => typeof n === "number" && Number.isFinite(n));
  });
}

/** TT − UTC, s: 37 leap seconds (IERS Bulletin C) + 32.184 s (TT − TAI). Valid from 2017-01-01. */
export const TT_MINUS_UTC_S = 69.184;
const JD_UNIX_EPOCH = 2_440_587.5;
const MS_PER_DAY = 86_400_000;

/**
 * A Horizons TDB Julian date to UTC ms. TDB is taken as TT (they differ by under 1.7 ms, USNO
 * Circular 179). Throws before 2017, where the leap-second count differs.
 */
export function utcMsFromTdbJd(jdTdb: number): number {
  const ms = (jdTdb - JD_UNIX_EPOCH) * MS_PER_DAY - TT_MINUS_UTC_S * 1000;
  if (ms < Date.UTC(2017, 0, 1)) throw new RangeError("TDB to UTC needs the leap-second count before 2017");
  return ms;
}
