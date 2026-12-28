import type { Vec3Km } from "./frames";

/** One regular wobble: (re + i·im)·exp(i·rate·t), rate in rad/day, t in days from the elements' epoch. */
type Term = readonly number[];

/** A moon's orbit around its planet, as fitted by scripts/make-moon-elements.ts. */
export interface MoonElements {
  name: string;
  /** Pole of the plane the orbit is described in, J2000 equator. */
  poleRaDeg: number;
  poleDecDeg: number;
  aKm: number;
  /** Wobbles of the size, as a share of the mean size. */
  aTerms: readonly Term[];
  /** Mean longitude: rad, rad/day and, for Phobos, rad/day². */
  lambda: readonly number[];
  lambdaTerms: readonly Term[];
  /** e·exp(iϖ). */
  zTerms: readonly Term[];
  /** sin(i/2)·exp(iΩ). */
  zetaTerms: readonly Term[];
  /** Largest error against Horizons, 2000 to 2050, at positions kept out of the fit. */
  maxErrorKm: number;
  /** A small inner moon of this planet, drawn only as a dot when all of its planet's moons are shown. */
  smallMoonOf?: string;
  /** Measured from the centre of mass of Pluto and Charon, not from Pluto's centre. */
  aroundSystem?: boolean;
}

const DEG = Math.PI / 180;
let sumRe = 0;
let sumIm = 0;

/** Adds the terms up at `tDays` into sumRe and sumIm: no allocation in the frame loop. */
function sumTerms(terms: readonly Term[], tDays: number): void {
  sumRe = 0;
  sumIm = 0;
  for (const term of terms) {
    const c = Math.cos(term[0]! * tDays);
    const s = Math.sin(term[0]! * tDays);
    sumRe += term[1]! * c - term[2]! * s;
    sumIm += term[1]! * s + term[2]! * c;
  }
}

/**
 * Where a moon is from its planet's centre, km, J2000 equator axes (EQJ), `tDays` (TDB) after the elements' epoch;
 * or, turned on by `aheadRad`, another point of the orbit it is on then.
 */
export function moonOffsetEqjKm(m: MoonElements, tDays: number, out: Vec3Km, aheadRad = 0): Vec3Km {
  sumTerms(m.aTerms, tDays);
  const a = m.aKm * (1 + sumRe);
  sumTerms(m.lambdaTerms, tDays);
  const lambda = m.lambda[0]! + m.lambda[1]! * tDays + (m.lambda[2] ?? 0) * tDays * tDays + sumRe + aheadRad;
  sumTerms(m.zTerms, tDays);
  const k = sumRe;
  const h = sumIm;
  sumTerms(m.zetaTerms, tDays);
  // F: eccentric longitude, from Kepler's equation λ = F + h·cos F − k·sin F.
  let F = lambda;
  for (let i = 0; i < 30; i++) {
    const step = (F + h * Math.cos(F) - k * Math.sin(F) - lambda) / (1 - h * Math.sin(F) - k * Math.cos(F));
    F -= step;
    if (Math.abs(step) < 1e-11) break;
  }
  const b = 1 / (1 + Math.sqrt(1 - h * h - k * k));
  const c = Math.cos(F);
  const s = Math.sin(F);
  const X = a * ((1 - h * h * b) * c + h * k * b * s - k);
  const Y = a * ((1 - k * k * b) * s + h * k * b * c - h);
  return toEqj(m, X, Y, out);
}

/** Unit vector (EQJ) from the planet to the moon's average place on its orbit, turned on by `aheadRad`. */
export function orbitDirectionEqj(m: MoonElements, tDays: number, aheadRad: number, out: Vec3Km): Vec3Km {
  sumTerms(m.lambdaTerms, tDays);
  const lambda = m.lambda[0]! + m.lambda[1]! * tDays + (m.lambda[2] ?? 0) * tDays * tDays + sumRe + aheadRad;
  sumTerms(m.zetaTerms, tDays);
  return toEqj(m, Math.cos(lambda), Math.sin(lambda), out);
}

/** From the orbit's own axes to EQJ, for the tilt ζ left in sumRe and sumIm. */
function toEqj(m: MoonElements, X: number, Y: number, out: Vec3Km): Vec3Km {
  // P = tan(i/2)·sin Ω, Q = tan(i/2)·cos Ω give the orbit's axes f and g in the plane's frame.
  const cosHalf = Math.sqrt(1 - sumRe * sumRe - sumIm * sumIm);
  const P = sumIm / cosHalf;
  const Q = sumRe / cosHalf;
  const d = 1 + P * P + Q * Q;
  const x = (X * (1 - P * P + Q * Q) + Y * 2 * P * Q) / d;
  const y = (X * 2 * P * Q + Y * (1 + P * P - Q * Q)) / d;
  const z = (Y * 2 * Q - X * 2 * P) / d;
  // The plane's frame: x at its ascending node on the J2000 equator, z along its pole.
  const ra = m.poleRaDeg * DEG;
  const dec = m.poleDecDeg * DEG;
  const sr = Math.sin(ra);
  const cr = Math.cos(ra);
  const sd = Math.sin(dec);
  const cd = Math.cos(dec);
  out[0] = -sr * x - sd * cr * y + cd * cr * z;
  out[1] = cr * x - sd * sr * y + cd * sr * z;
  out[2] = cd * y + sd * z;
  return out;
}
