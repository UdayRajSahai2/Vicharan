import { Rotation_EQJ_ECL } from "astronomy-engine";

/** A 3-vector; the unit and frame are given by the name of the variable or type alias using it. */
export type Vec3 = [x: number, y: number, z: number];
/** Kilometres. In the world frame unless the name says otherwise. */
export type Vec3Km = Vec3;

/** IAU 2012 Resolution B2: the astronomical unit, exactly 149,597,870.7 km. */
export const AU_KM = 149_597_870.7;

const DEG_TO_RAD = Math.PI / 180;
const HOURS_TO_RAD = Math.PI / 12;

/** J2000 mean equator (EQJ) → J2000 mean ecliptic (ECL), from astronomy-engine. */
const EQJ_TO_ECL = Rotation_EQJ_ECL().rot;

/**
 * Rotates a vector from EQJ (J2000 mean equator) into scene axes, which are the
 * J2000 mean ecliptic with y up: x = ecliptic x, y = ecliptic z (north), z = −ecliptic y.
 * Units pass through unchanged. Same maths as astronomy-engine's RotateVector
 * (out_i = Σ_j rot[j][i] · v_j), followed by the axis swap.
 */
export function eqjToSceneAxes(x: number, y: number, z: number, out: Vec3): Vec3 {
  const r = EQJ_TO_ECL;
  const ex = r[0]![0]! * x + r[1]![0]! * y + r[2]![0]! * z;
  const ey = r[0]![1]! * x + r[1]![1]! * y + r[2]![1]! * z;
  const ez = r[0]![2]! * x + r[1]![2]! * y + r[2]![2]! * z;
  out[0] = ex;
  out[1] = ez;
  out[2] = -ey;
  return out;
}

/** Unit direction in scene axes for a J2000 right ascension (hours) and declination (degrees). */
export function raDecToSceneUnit(raHours: number, decDeg: number, out: Vec3): Vec3 {
  const ra = raHours * HOURS_TO_RAD;
  const dec = decDeg * DEG_TO_RAD;
  const c = Math.cos(dec);
  return eqjToSceneAxes(c * Math.cos(ra), c * Math.sin(ra), Math.sin(dec), out);
}

export function distanceKm(a: Vec3Km, b: Vec3Km): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}
