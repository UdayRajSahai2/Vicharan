/**
 * Deep-space spacecraft positions at any time within their tracks (public/data/spacecraft.json,
 * format in ./spacecraft-data). Between daily states, cubic Hermite interpolation (positions and
 * velocities both matched): the same maths as Kaksha's packages/astro/src/hermite.ts, so the two
 * apps agree.
 *
 * Pure: no DOM, no network, no file system.
 */
import { eqjToSceneAxes, type Vec3, type Vec3Km } from "./frames";
import { type SpacecraftData, STATE_STRIDE } from "./spacecraft-data";

/** A track ready for the frame loop: states turned into scene axes once, float64. */
export interface Spacecraft {
  name: string;
  horizonsName: string;
  /** When Horizons was asked, UTC ms: the path is a reconstruction before it, a prediction after. */
  fetchedUtcMs: number;
  startUtcMs: number;
  stepMs: number;
  /** Time of the last state, UTC ms. */
  endUtcMs: number;
  /** Positions, km, scene axes, heliocentric: x, y, z per state. */
  posKm: Float64Array;
  /** Velocities, km/s, scene axes: x, y, z per state. */
  velKmS: Float64Array;
}

/** Rotates every state from ICRF (EQJ) into scene axes. */
export function toSceneTracks(data: SpacecraftData): Spacecraft[] {
  const v: Vec3 = [0, 0, 0];
  return data.craft.map((c) => {
    const n = c.states.length / STATE_STRIDE;
    const posKm = new Float64Array(n * 3);
    const velKmS = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) {
      const s = i * STATE_STRIDE;
      eqjToSceneAxes(c.states[s]!, c.states[s + 1]!, c.states[s + 2]!, v);
      posKm.set(v, i * 3);
      eqjToSceneAxes(c.states[s + 3]!, c.states[s + 4]!, c.states[s + 5]!, v);
      velKmS.set(v, i * 3);
    }
    return {
      name: c.name,
      horizonsName: c.horizonsName,
      fetchedUtcMs: Date.parse(c.fetchedUtc),
      startUtcMs: c.startUtcMs,
      stepMs: c.stepMs,
      endUtcMs: c.startUtcMs + (n - 1) * c.stepMs,
      posKm,
      velKmS,
    };
  });
}

/**
 * Cubic Hermite between states `a` and `b` (indices), `hS` seconds apart, at fraction s (0 to 1):
 * position (km) into `outPosKm` and, if given, velocity (km/s) into `outVelKmS`.
 */
function hermite(c: Spacecraft, a: number, b: number, hS: number, s: number, outPosKm: Vec3Km, outVelKmS?: Vec3) {
  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  const p = c.posKm;
  const v = c.velKmS;
  for (let k = 0; k < 3; k++) {
    outPosKm[k] = h00 * p[a * 3 + k]! + h10 * hS * v[a * 3 + k]! + h01 * p[b * 3 + k]! + h11 * hS * v[b * 3 + k]!;
  }
  if (!outVelKmS) return;
  // Derivatives with respect to s; divided by hS for per-second rates.
  const d00 = 6 * s2 - 6 * s;
  const d10 = 3 * s2 - 4 * s + 1;
  const d01 = -6 * s2 + 6 * s;
  const d11 = 3 * s2 - 2 * s;
  for (let k = 0; k < 3; k++) {
    outVelKmS[k] = (d00 * p[a * 3 + k]! + d01 * p[b * 3 + k]!) / hS + d10 * v[a * 3 + k]! + d11 * v[b * 3 + k]!;
  }
}

/** Index of the state at or before `utcMs`, kept one short of the last so i + 1 exists. */
function stepIndex(c: Spacecraft, utcMs: number): number {
  return Math.min(Math.floor((utcMs - c.startUtcMs) / c.stepMs), c.posKm.length / 3 - 2);
}

/**
 * Heliocentric position (km, scene axes) at `utcMs` into `outPosKm`, and velocity (km/s) into
 * `outVelKmS` if given. Returns false, leaving the outputs alone, outside the track's span.
 */
export function spacecraftStateAt(c: Spacecraft, utcMs: number, outPosKm: Vec3Km, outVelKmS?: Vec3): boolean {
  if (!(utcMs >= c.startUtcMs && utcMs <= c.endUtcMs)) return false;
  const i = stepIndex(c, utcMs);
  hermite(c, i, i + 1, c.stepMs / 1000, (utcMs - c.startUtcMs) / c.stepMs - i, outPosKm, outVelKmS);
  return true;
}

export interface InterpolationError {
  posKm: number;
  speedKmS: number;
}

/**
 * How far the interpolated position and speed may be off near `utcMs`, estimated from the states
 * themselves (Kaksha's interpolationError): each of the two states around `utcMs` is left out
 * and interpolated from its neighbours, two steps apart, and the larger miss is returned. Not a
 * proven bound; Kaksha's check against Horizons' hourly states found it 1.5 to 8.4 times the real
 * one-day error where that error was large (Kaksha docs/validation/horizons-spacecraft.md).
 * Null outside the span.
 */
export function interpolationError(c: Spacecraft, utcMs: number): InterpolationError | null {
  if (!(utcMs >= c.startUtcMs && utcMs <= c.endUtcMs)) return null;
  const last = c.posKm.length / 3 - 1;
  const lo = stepIndex(c, utcMs);
  const pos: Vec3Km = [0, 0, 0];
  const vel: Vec3 = [0, 0, 0];
  const p = c.posKm;
  const v = c.velKmS;
  const miss: InterpolationError = { posKm: 0, speedKmS: 0 };
  for (const i of [lo, lo + 1]) {
    if (i < 1 || i > last - 1) continue;
    hermite(c, i - 1, i + 1, (2 * c.stepMs) / 1000, 0.5, pos, vel);
    miss.posKm = Math.max(miss.posKm, Math.hypot(pos[0] - p[i * 3]!, pos[1] - p[i * 3 + 1]!, pos[2] - p[i * 3 + 2]!));
    const speed = Math.hypot(v[i * 3]!, v[i * 3 + 1]!, v[i * 3 + 2]!);
    miss.speedKmS = Math.max(miss.speedKmS, Math.abs(Math.hypot(...vel) - speed));
  }
  return miss;
}
