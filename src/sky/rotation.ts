import { Body, RotationAxis, Rotation_EQD_EQJ, SiderealTime } from "astronomy-engine";
import { eqjToSceneAxes, type Vec3 } from "./frames";

/** A body's body-fixed axes as dimensionless unit vectors in scene axes. Right-handed: prime × east90 = north. */
export interface BodyAxes {
  /** Towards latitude 0°, longitude 0° (the prime meridian on the equator). */
  prime: Vec3;
  /** Towards latitude 0°, longitude 90° east. */
  east90: Vec3;
  /** Towards the north pole (IAU: the pole on the north side of the invariable plane). */
  north: Vec3;
}

/** Bodies with a rotation model in astronomy-engine `RotationAxis` (Earth handled separately). */
const ROTATING = new Set<Body>([
  Body.Sun,
  Body.Mercury,
  Body.Venus,
  Body.Earth,
  Body.Moon,
  Body.Mars,
  Body.Jupiter,
  Body.Saturn,
  Body.Uranus,
  Body.Neptune,
  Body.Pluto,
]);

const HOURS_TO_RAD = Math.PI / 12;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Body-fixed axes of `body` at `date` (UTC), in scene axes (J2000 ecliptic, y = north).
 * Earth: see `earthAxesScene`. Others: IAU WGCCRE 2015 rotational elements (pole α0, δ0 and
 * prime-meridian angle W) from astronomy-engine `RotationAxis`; W is measured from the
 * ascending node of the body's equator on the J2000 equator, at right ascension α0 + 90°.
 * Throws for bodies without a model.
 */
export function bodyAxesScene(body: Body, date: Date, out: BodyAxes): BodyAxes {
  if (body === Body.Earth) return earthAxesScene(date, out);
  if (!ROTATING.has(body)) throw new Error(`No rotation model for ${body}`);
  const axis = RotationAxis(body, date);
  return axesFromPole(axis.ra * HOURS_TO_RAD, axis.dec * DEG_TO_RAD, axis.spin * DEG_TO_RAD, out);
}

/** IAU convention: pole at right ascension `raRad`, declination `decRad` (J2000 equator), prime meridian at angle `wRad`. */
export function axesFromPole(raRad: number, decRad: number, wRad: number, out: BodyAxes): BodyAxes {
  // EQJ unit vectors: node n, pole p, and q = p × n (in the body's equator, 90° past the node).
  const nx = -Math.sin(raRad);
  const ny = Math.cos(raRad);
  const px = Math.cos(decRad) * Math.cos(raRad);
  const py = Math.cos(decRad) * Math.sin(raRad);
  const pz = Math.sin(decRad);
  const qx = -pz * ny;
  const qy = pz * nx;
  const qz = px * ny - py * nx;
  const c = Math.cos(wRad);
  const s = Math.sin(wRad);
  eqjToSceneAxes(c * nx + s * qx, c * ny + s * qy, s * qz, out.prime);
  eqjToSceneAxes(-s * nx + c * qx, -s * ny + c * qy, c * qz, out.east90);
  eqjToSceneAxes(px, py, pz, out.north);
  return out;
}

/** The Galilean moons, as named in astronomy-engine's JupiterMoonsInfo. */
export type GalileanMoon = "io" | "europa" | "ganymede" | "callisto";

const J2000_UTC_MS = Date.UTC(2000, 0, 1, 12);
/** TT − UTC, s: 32.184 + 37 leap seconds (fixed since 2017). Io turns 0.0024° a second, so an old date's few seconds of difference stay under 0.1°. */
const TT_MINUS_UTC_S = 69.184;

/**
 * Body-fixed axes of a Galilean moon at `date` (UTC), in scene axes. IAU WGCCRE 2015 rotational
 * elements (Archinal et al. 2018, Celest. Mech. Dyn. Astron. 130:22, table 2); angles J3 to J8 are the
 * report's own names. All four keep one face to Jupiter.
 */
export function galileanAxesScene(moon: GalileanMoon, date: Date, out: BodyAxes): BodyAxes {
  const d = (date.getTime() - J2000_UTC_MS + TT_MINUS_UTC_S * 1000) / 86_400_000;
  const T = d / 36_525;
  const J3 = (283.9 + 4850.7 * T) * DEG_TO_RAD;
  const J4 = (355.8 + 1191.3 * T) * DEG_TO_RAD;
  const J5 = (119.9 + 262.1 * T) * DEG_TO_RAD;
  const J6 = (229.8 + 64.3 * T) * DEG_TO_RAD;
  const J7 = (352.25 + 2382.6 * T) * DEG_TO_RAD;
  const J8 = (113.35 + 6070.0 * T) * DEG_TO_RAD;
  const { sin, cos } = Math;
  let ra: number;
  let dec: number;
  let w: number;
  if (moon === "io") {
    ra = 268.05 - 0.009 * T + 0.094 * sin(J3) + 0.024 * sin(J4);
    dec = 64.5 + 0.003 * T + 0.04 * cos(J3) + 0.011 * cos(J4);
    w = 200.39 + 203.4889538 * d - 0.085 * sin(J3) - 0.022 * sin(J4);
  } else if (moon === "europa") {
    ra = 268.08 - 0.009 * T + 1.086 * sin(J4) + 0.06 * sin(J5) + 0.015 * sin(J6) + 0.009 * sin(J7);
    dec = 64.51 + 0.003 * T + 0.468 * cos(J4) + 0.026 * cos(J5) + 0.007 * cos(J6) + 0.002 * cos(J7);
    w = 36.022 + 101.3747235 * d - 0.98 * sin(J4) - 0.054 * sin(J5) - 0.014 * sin(J6) - 0.008 * sin(J7);
  } else if (moon === "ganymede") {
    ra = 268.2 - 0.009 * T - 0.037 * sin(J4) + 0.431 * sin(J5) + 0.091 * sin(J6);
    dec = 64.57 + 0.003 * T - 0.016 * cos(J4) + 0.186 * cos(J5) + 0.039 * cos(J6);
    w = 44.064 + 50.3176081 * d + 0.033 * sin(J4) - 0.389 * sin(J5) - 0.082 * sin(J6);
  } else {
    ra = 268.72 - 0.009 * T - 0.068 * sin(J5) + 0.59 * sin(J6) + 0.01 * sin(J8);
    dec = 64.83 + 0.003 * T - 0.029 * cos(J5) + 0.254 * cos(J6) - 0.004 * cos(J8);
    w = 259.51 + 21.5710715 * d + 0.061 * sin(J5) - 0.533 * sin(J6) - 0.009 * sin(J8);
  }
  return axesFromPole(ra * DEG_TO_RAD, dec * DEG_TO_RAD, (w % 360) * DEG_TO_RAD, out);
}

/**
 * Earth-fixed axes at `date` (UTC), in scene axes.
 *
 * Model, from astronomy-engine: true equator and equinox of date via precession and nutation
 * (`Rotation_EQD_EQJ`), turned by Greenwich apparent sidereal time (`SiderealTime`). This is
 * the chain astronomy-engine uses for observers on Earth. It treats UTC as UT1
 * (|UT1 − UTC| < 0.9 s, under 0.004°) and ignores polar motion (under 1″).
 *
 * `RotationAxis(Body.Earth).spin` is not used: checked against JPL Horizons it put the prime
 * meridian 0.55° to 0.67° off in 2026, because it doesn't account for where the equator of date
 * crosses the J2000 equator.
 */
export function earthAxesScene(date: Date, out: BodyAxes): BodyAxes {
  const r = Rotation_EQD_EQJ(date).rot;
  const gastRad = SiderealTime(date) * HOURS_TO_RAD;
  const c = Math.cos(gastRad);
  const s = Math.sin(gastRad);
  // In the true equator of date, the prime meridian sits at angle GAST east of the equinox.
  eqdToScene(r, c, s, 0, out.prime);
  eqdToScene(r, -s, c, 0, out.east90);
  eqdToScene(r, 0, 0, 1, out.north);
  return out;
}

/** EQD vector → EQJ (astronomy-engine's convention: out_i = Σ_j rot[j][i] · v_j) → scene axes. */
function eqdToScene(r: number[][], x: number, y: number, z: number, out: Vec3): Vec3 {
  return eqjToSceneAxes(
    r[0]![0]! * x + r[1]![0]! * y + r[2]![0]! * z,
    r[0]![1]! * x + r[1]![1]! * y + r[2]![1]! * z,
    r[0]![2]! * x + r[1]![2]! * y + r[2]![2]! * z,
    out,
  );
}
