/**
 * The Milky Way's shape as measured from inside. Pure.
 *
 * Arms: Reid et al. (2019), ApJ 885, 131, table 2: log spirals fitted to radio parallaxes of about 200 young
 * stars. Azimuth β is around the galactic centre, 0 towards the Sun, growing the way the galaxy turns:
 *   ln(R / kinkKpc) = −(β − kinkDeg) · tan ψ,   ψ = pitchBelowDeg up to the kink, pitchAboveDeg past it.
 * They are measured only over fromDeg…toDeg. Beyond that they are carried on at the usual 10° pitch: a guess.
 */
export interface Arm {
  name: string;
  fromDeg: number;
  toDeg: number;
  kinkDeg: number;
  kinkKpc: number;
  pitchBelowDeg: number;
  pitchAboveDeg: number;
  /** One standard deviation across the arm at the kink, kpc; it grows by 0.042 per kpc of radius. */
  widthKpc: number;
  /** How far the arm is carried on at either end, degrees. Our choice, to join up a whole spiral. */
  extendBelowDeg: number;
  extendAboveDeg: number;
}

const arm = (name: string, fromDeg: number, toDeg: number, kinkDeg: number, kinkKpc: number, pitchBelowDeg: number, pitchAboveDeg: number, widthKpc: number, extendBelowDeg: number, extendAboveDeg: number): Arm => ({ name, fromDeg, toDeg, kinkDeg, kinkKpc, pitchBelowDeg, pitchAboveDeg, widthKpc, extendBelowDeg, extendAboveDeg });

export const ARMS: readonly Arm[] = [
  arm("Norma", 5, 54, 18, 4.46, -1, 19.5, 0.14, 200, 0),
  arm("Scutum–Centaurus", 0, 104, 23, 4.91, 14.1, 12.1, 0.23, 250, 0),
  arm("Sagittarius–Carina", 2, 97, 24, 6.04, 17.1, 1, 0.27, 190, 70),
  arm("Local", -8, 34, 9, 8.26, 11.4, 11.4, 0.31, 15, 20),
  arm("Perseus", -23, 115, 40, 8.87, 10.3, 8.7, 0.35, 100, 170),
  arm("Outer", -16, 71, 18, 12.24, 3, 9.4, 0.65, 40, 170),
];
const CARRIED_ON_PITCH_DEG = 10;
const RAD = Math.PI / 180;

/** Distance of an arm from the galactic centre at azimuth `deg`, kpc. */
export function armRadiusKpc(a: Arm, deg: number): number {
  const at = (d: number) => a.kinkKpc * Math.exp(-(d - a.kinkDeg) * RAD * Math.tan((d <= a.kinkDeg ? a.pitchBelowDeg : a.pitchAboveDeg) * RAD));
  const inside = Math.min(Math.max(deg, a.fromDeg), a.toDeg);
  return at(inside) * Math.exp(-(deg - inside) * RAD * Math.tan(CARRIED_ON_PITCH_DEG * RAD));
}

/** The Sun's distance from the galactic centre, kpc (GRAVITY Collaboration 2019), as in the journey. */
export const SUN_TO_CENTRE_KPC = 8.178;
/** The central bar: half its length, kpc, and its angle to the Sun–centre line (Bland-Hawthorn & Gerhard 2016). */
export const BAR = { halfLengthKpc: 5, angleDeg: 28 } as const;
/** The disc's light fades by e every this many kpc (Bland-Hawthorn & Gerhard 2016). */
export const DISC_SCALE_KPC = 2.6;
