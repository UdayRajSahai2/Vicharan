import {
  Body,
  CALLISTO_RADIUS_KM,
  EUROPA_RADIUS_KM,
  GANYMEDE_RADIUS_KM,
  GeoVector,
  HelioVector,
  IO_RADIUS_KM,
  JupiterMoons,
  type JupiterMoonsInfo,
} from "astronomy-engine";
import type { MoonElements } from "./moon-orbit";
import { moonAxesScene, moonDays, moonElements, moonOffsetSceneKm } from "./moons";
import { bodyAxesScene, type BodyAxes, galileanAxesScene } from "./rotation";
import { AU_KM, eqjToSceneAxes, type Vec3Km } from "./frames";

export { AU_KM, type Vec3Km } from "./frames";

/** Where a body's position comes from in astronomy-engine. */
type Ephemeris =
  /** `HelioVector(body)`: heliocentric, EQJ, AU. */
  | { kind: "helio"; body: Body }
  /** `JupiterMoons()`: jovicentric, EQJ, AU; added to Jupiter's heliocentric position. */
  | { kind: "jovian"; moon: keyof Pick<JupiterMoonsInfo, "io" | "europa" | "ganymede" | "callisto"> }
  /** Orbits fitted to JPL Horizons (moons.ts), added to the parent's position. */
  | {
      kind: "fitted";
      elements: MoonElements;
      /** Its IAU north pole is the one it turns clockwise under. */
      northFlipped?: true;
    };

export interface BodyInfo {
  name: string;
  ephemeris: Ephemeris;
  /** Mean radius, km. Sources in the BODIES comment. */
  radiusKm: number;
  /**
   * Equatorial and polar radii, km, for the giant planets, whose spin flattens them visibly
   * (1.7% to 10%), and for lumpy small moons, as the best-fitting ellipsoid: `equatorialKm` points at
   * the planet, `sideKm` along the orbit. Absent: drawn as a sphere of radiusKm (Earth and Mars are 0.3%
   * and 0.6% flat).
   */
  shape?: { equatorialKm: number; sideKm?: number; polarKm: number };
  /** Display colour only; not a measured colour. */
  color: number;
  kind: "star" | "planet" | "dwarf" | "moon";
  /** For moons: the name of the body they orbit. */
  parent?: string;
}

/**
 * Radii: NASA planetary fact sheets (https://nssdc.gsfc.nasa.gov/planetary/factsheet/), mean radius;
 * Sun 695,700 km (IAU 2015 Resolution B3 nominal radius); Moon 1,737.4 km (NASA Moon fact sheet);
 * Galilean moons from astronomy-engine's constants, which match the NASA Jovian satellite fact sheet.
 * Equatorial and polar radii: the same fact sheets (the giants' at the 1 bar level). Pluto: Pluto Fact Sheet.
 * Other moons: mean radii from JPL, Planetary Satellite Physical Parameters (https://ssd.jpl.nasa.gov/sats/phys_par/);
 * Puck 81 km from the NASA Uranian Satellite Fact Sheet; ellipsoids from the IAU report's values in NAIF pck00011.tpc.
 * Moons follow their parent, so "Go to" lists them in a sensible order.
 */
export const BODIES: readonly BodyInfo[] = [
  { name: "Sun", ephemeris: { kind: "helio", body: Body.Sun }, radiusKm: 695_700, color: 0xffd27a, kind: "star" },
  { name: "Mercury", ephemeris: { kind: "helio", body: Body.Mercury }, radiusKm: 2_439.7, color: 0x9c948c, kind: "planet" },
  { name: "Venus", ephemeris: { kind: "helio", body: Body.Venus }, radiusKm: 6_051.8, color: 0xe3cfa0, kind: "planet" },
  { name: "Earth", ephemeris: { kind: "helio", body: Body.Earth }, radiusKm: 6_371.0, color: 0x4f7fbf, kind: "planet" },
  { name: "Moon", ephemeris: { kind: "helio", body: Body.Moon }, radiusKm: 1_737.4, color: 0xa7a39b, kind: "moon", parent: "Earth" },
  { name: "Mars", ephemeris: { kind: "helio", body: Body.Mars }, radiusKm: 3_389.5, color: 0xc1603a, kind: "planet" },
  { name: "Phobos", ephemeris: { kind: "fitted", elements: moonElements("Phobos") }, radiusKm: 11.08, shape: { equatorialKm: 13, sideKm: 11.4, polarKm: 9.1 }, color: 0x8a7f74, kind: "moon", parent: "Mars" },
  { name: "Deimos", ephemeris: { kind: "fitted", elements: moonElements("Deimos") }, radiusKm: 6.2, shape: { equatorialKm: 7.8, sideKm: 6, polarKm: 5.1 }, color: 0x9c9080, kind: "moon", parent: "Mars" },
  { name: "Jupiter", ephemeris: { kind: "helio", body: Body.Jupiter }, radiusKm: 69_911, shape: { equatorialKm: 71_492, polarKm: 66_854 }, color: 0xd2b48c, kind: "planet" },
  { name: "Amalthea", ephemeris: { kind: "fitted", elements: moonElements("Amalthea") }, radiusKm: 83.5, shape: { equatorialKm: 125, sideKm: 73, polarKm: 64 }, color: 0x8f5a42, kind: "moon", parent: "Jupiter" },
  { name: "Io", ephemeris: { kind: "jovian", moon: "io" }, radiusKm: IO_RADIUS_KM, color: 0xd8c76a, kind: "moon", parent: "Jupiter" },
  { name: "Europa", ephemeris: { kind: "jovian", moon: "europa" }, radiusKm: EUROPA_RADIUS_KM, color: 0xcdbfa3, kind: "moon", parent: "Jupiter" },
  { name: "Ganymede", ephemeris: { kind: "jovian", moon: "ganymede" }, radiusKm: GANYMEDE_RADIUS_KM, color: 0x9a8f80, kind: "moon", parent: "Jupiter" },
  { name: "Callisto", ephemeris: { kind: "jovian", moon: "callisto" }, radiusKm: CALLISTO_RADIUS_KM, color: 0x6f655a, kind: "moon", parent: "Jupiter" },
  { name: "Saturn", ephemeris: { kind: "helio", body: Body.Saturn }, radiusKm: 58_232, shape: { equatorialKm: 60_268, polarKm: 54_364 }, color: 0xe6d29c, kind: "planet" },
  { name: "Mimas", ephemeris: { kind: "fitted", elements: moonElements("Mimas") }, radiusKm: 198.2, color: 0xb9b9b9, kind: "moon", parent: "Saturn" },
  { name: "Enceladus", ephemeris: { kind: "fitted", elements: moonElements("Enceladus") }, radiusKm: 252.1, color: 0xe9edf0, kind: "moon", parent: "Saturn" },
  { name: "Tethys", ephemeris: { kind: "fitted", elements: moonElements("Tethys") }, radiusKm: 531.1, color: 0xcfcfcc, kind: "moon", parent: "Saturn" },
  { name: "Dione", ephemeris: { kind: "fitted", elements: moonElements("Dione") }, radiusKm: 561.4, color: 0xc0bfbc, kind: "moon", parent: "Saturn" },
  { name: "Rhea", ephemeris: { kind: "fitted", elements: moonElements("Rhea") }, radiusKm: 763.5, color: 0xb7b3ac, kind: "moon", parent: "Saturn" },
  { name: "Titan", ephemeris: { kind: "fitted", elements: moonElements("Titan") }, radiusKm: 2574.76, color: 0xd9a04e, kind: "moon", parent: "Saturn" },
  { name: "Hyperion", ephemeris: { kind: "fitted", elements: moonElements("Hyperion") }, radiusKm: 135, shape: { equatorialKm: 180.1, sideKm: 133, polarKm: 102.7 }, color: 0xa48d76, kind: "moon", parent: "Saturn" },
  { name: "Iapetus", ephemeris: { kind: "fitted", elements: moonElements("Iapetus") }, radiusKm: 734.3, color: 0x9b8e7e, kind: "moon", parent: "Saturn" },
  { name: "Phoebe", ephemeris: { kind: "fitted", elements: moonElements("Phoebe") }, radiusKm: 106.5, color: 0x5e5a56, kind: "moon", parent: "Saturn" },
  { name: "Uranus", ephemeris: { kind: "helio", body: Body.Uranus }, radiusKm: 25_362, shape: { equatorialKm: 25_559, polarKm: 24_973 }, color: 0x9fd6dc, kind: "planet" },
  { name: "Puck", ephemeris: { kind: "fitted", elements: moonElements("Puck"), northFlipped: true }, radiusKm: 81, color: 0x6b6966, kind: "moon", parent: "Uranus" },
  { name: "Miranda", ephemeris: { kind: "fitted", elements: moonElements("Miranda"), northFlipped: true }, radiusKm: 235.8, color: 0xa7a7a7, kind: "moon", parent: "Uranus" },
  { name: "Ariel", ephemeris: { kind: "fitted", elements: moonElements("Ariel"), northFlipped: true }, radiusKm: 578.9, color: 0xb8b4ad, kind: "moon", parent: "Uranus" },
  { name: "Umbriel", ephemeris: { kind: "fitted", elements: moonElements("Umbriel"), northFlipped: true }, radiusKm: 584.7, color: 0x6f6d6b, kind: "moon", parent: "Uranus" },
  { name: "Titania", ephemeris: { kind: "fitted", elements: moonElements("Titania"), northFlipped: true }, radiusKm: 788.9, color: 0xa39d95, kind: "moon", parent: "Uranus" },
  { name: "Oberon", ephemeris: { kind: "fitted", elements: moonElements("Oberon"), northFlipped: true }, radiusKm: 761.4, color: 0x948a82, kind: "moon", parent: "Uranus" },
  { name: "Neptune", ephemeris: { kind: "helio", body: Body.Neptune }, radiusKm: 24_622, shape: { equatorialKm: 24_764, polarKm: 24_341 }, color: 0x5b7fd6, kind: "planet" },
  { name: "Proteus", ephemeris: { kind: "fitted", elements: moonElements("Proteus") }, radiusKm: 208, color: 0x5c5854, kind: "moon", parent: "Neptune" },
  { name: "Triton", ephemeris: { kind: "fitted", elements: moonElements("Triton"), northFlipped: true }, radiusKm: 1352.6, color: 0xcdbfb2, kind: "moon", parent: "Neptune" },
  { name: "Nereid", ephemeris: { kind: "fitted", elements: moonElements("Nereid") }, radiusKm: 170, color: 0x7d7a76, kind: "moon", parent: "Neptune" },
  { name: "Pluto", ephemeris: { kind: "helio", body: Body.Pluto }, radiusKm: 1_188, color: 0xb9a48c, kind: "dwarf" },
  { name: "Charon", ephemeris: { kind: "fitted", elements: moonElements("Charon") }, radiusKm: 606, color: 0x9a928a, kind: "moon", parent: "Pluto" },
  { name: "Styx", ephemeris: { kind: "fitted", elements: moonElements("Styx") }, radiusKm: 5.2, color: 0xb0aca6, kind: "moon", parent: "Pluto" },
  { name: "Nix", ephemeris: { kind: "fitted", elements: moonElements("Nix") }, radiusKm: 18, color: 0xb8b2aa, kind: "moon", parent: "Pluto" },
  { name: "Kerberos", ephemeris: { kind: "fitted", elements: moonElements("Kerberos") }, radiusKm: 6, color: 0xaea9a3, kind: "moon", parent: "Pluto" },
  { name: "Hydra", ephemeris: { kind: "fitted", elements: moonElements("Hydra") }, radiusKm: 18.5, color: 0xb9b6b2, kind: "moon", parent: "Pluto" },
];

/** Largest radius of a body, km: what a shadow, a disc on screen or a parking distance is measured by. */
export function outerRadiusKm(body: BodyInfo): number {
  return body.shape?.equatorialKm ?? body.radiusKm;
}

/**
 * Distance from a body's centre to its surface, km, below a point at `sinLat` (the sine of its
 * planetocentric latitude): the radius of the ellipsoid in that direction.
 */
export function surfaceRadiusKm(body: BodyInfo, sinLat: number): number {
  if (!body.shape) return body.radiusKm;
  const { equatorialKm: a, polarKm: b } = body.shape;
  const s2 = Math.min(sinLat * sinLat, 1);
  return (a * b) / Math.sqrt(b * b * (1 - s2) + a * a * s2);
}

/**
 * Heliocentric position of a Sun/planet/Moon body, km, in scene axes (J2000 ecliptic, y = north).
 * Geometric: no light-time or aberration (astronomy-engine HelioVector).
 */
export function helioPositionKm(body: Body, date: Date, out: Vec3Km = [0, 0, 0]): Vec3Km {
  const v = HelioVector(body, date);
  return eqjToSceneAxes(v.x * AU_KM, v.y * AU_KM, v.z * AU_KM, out);
}

/** Per body: the index of the body it orbits, or −1. Parents always come first in BODIES. */
const PARENT_INDEX = BODIES.map((b) => (b.parent ? BODIES.findIndex((p) => p.name === b.parent) : -1));

/** Speed of light, km/s (exact, SI definition of the metre). */
export const LIGHT_KM_S = 299_792.458;
const EARTH_INDEX = BODIES.findIndex((b) => b.name === "Earth");

/**
 * Rewrites `out` (every body's place at `date`, from helioPositionsKm) to where each one appears from Earth's centre:
 * where its light left it, shifted by aberration as Earth moves. Still heliocentric km in scene axes, with
 * Earth itself where it is. This is what eclipses, transits and pairings seen from Earth are timed by.
 * `lightMs` gets how long each one's light has been on its way.
 * https://github.com/cosinekitty/astronomy/tree/master/source/js#GeoVector (it leaves the Moon as it is: 1.3 s)
 */
export function seenFromEarthKm(date: Date, out: Vec3Km[], lightMs: Float64Array): void {
  const earth = out[EARTH_INDEX]!;
  for (let i = 0; i < BODIES.length; i++) {
    const eph = BODIES[i]!.ephemeris;
    const p = out[i]!;
    lightMs[i] = 0;
    if (i === EARTH_INDEX) continue;
    if (eph.kind === "helio") {
      const v = GeoVector(eph.body, date, true);
      eqjToSceneAxes(v.x * AU_KM, v.y * AU_KM, v.z * AU_KM, p);
      lightMs[i] = (Math.hypot(...p) / LIGHT_KM_S) * 1000;
      for (const k of [0, 1, 2] as const) p[k] += earth[k];
      continue;
    }
    // Moons with their planet, as both were when the planet's light left.
    const parentIndex = PARENT_INDEX[i]!;
    const parent = out[parentIndex]!;
    lightMs[i] = lightMs[parentIndex]!;
    const then = new Date(date.getTime() - lightMs[i]!);
    if (eph.kind === "jovian") {
      const m = JupiterMoons(then)[eph.moon];
      eqjToSceneAxes(m.x * AU_KM, m.y * AU_KM, m.z * AU_KM, p);
    } else moonOffsetSceneKm(eph.elements, moonDays(then), p);
    for (const k of [0, 1, 2] as const) p[k] += parent[k];
  }
}

/**
 * Writes the heliocentric position (km, scene axes) of every body in BODIES into `out`,
 * index for index. `out` is reused across frames, so nothing is allocated per body.
 */
export function helioPositionsKm(date: Date, out: Vec3Km[]): void {
  const tDays = moonDays(date);
  let moons: JupiterMoonsInfo | undefined;
  for (let i = 0; i < BODIES.length; i++) {
    const eph = BODIES[i]!.ephemeris;
    const p = out[i]!;
    if (eph.kind === "helio") {
      helioPositionKm(eph.body, date, p);
      continue;
    }
    if (eph.kind === "jovian") {
      moons ??= JupiterMoons(date);
      const m = moons[eph.moon];
      eqjToSceneAxes(m.x * AU_KM, m.y * AU_KM, m.z * AU_KM, p);
    } else moonOffsetSceneKm(eph.elements, tDays, p);
    const parent = out[PARENT_INDEX[i]!]!;
    p[0] += parent[0];
    p[1] += parent[1];
    p[2] += parent[2];
  }
}

/** Body-fixed axes of any body in BODIES at `date` (UTC), in scene axes. */
export function orientationScene(body: BodyInfo, date: Date, out: BodyAxes): BodyAxes {
  const eph = body.ephemeris;
  if (eph.kind === "helio") return bodyAxesScene(eph.body, date, out);
  if (eph.kind === "jovian") return galileanAxesScene(eph.moon, date, out);
  return moonAxesScene(eph.elements, moonDays(date), eph.northFlipped ?? false, out);
}
