import * as THREE from "three";
import type { Vec3, Vec3Km } from "../sky/frames";

/**
 * How the ship goes somewhere by itself: a path between two parking places, and circling a place
 * once there. Pure maths, no DOM. Like all flight here it is game motion, not a physical trajectory.
 */

/** Where to park, seen from the target's centre. Angles are in scene axes (J2000 ecliptic, y = north). */
export interface ParkingView {
  /** Angle at the target between the Sun and the ship, degrees: 0 = full face, 90 = half lit, 180 = night side. */
  phaseDeg: number;
  /** Height of the ship above the ecliptic plane as seen from the target, degrees. */
  elevationDeg: number;
}

/** A ship's place around a target: angles in scene axes and distance from the target's centre. */
export interface OrbitPlace {
  azimuthRad: number;
  elevationRad: number;
  distanceKm: number;
}

const DEG_TO_RAD = Math.PI / 180;
/** Keeps "up" defined: the ship never sits straight above or below what it circles. */
const MAX_ELEVATION_RAD = 85 * DEG_TO_RAD;

/** The parking place for `view`. `toSun`: direction from the target to the Sun, scene axes, any length. */
export function parkingPlace(view: ParkingView, toSun: Vec3, distanceKm: number): OrbitPlace {
  const sunAzimuth = Math.atan2(toSun[0], toSun[2]);
  return {
    azimuthRad: sunAzimuth + view.phaseDeg * DEG_TO_RAD,
    elevationRad: clampElevation(view.elevationDeg * DEG_TO_RAD),
    distanceKm,
  };
}

export function clampElevation(rad: number): number {
  return Math.min(Math.max(rad, -MAX_ELEVATION_RAD), MAX_ELEVATION_RAD);
}

/** Offset from the target's centre, km, scene axes. */
export function placeOffsetKm(p: OrbitPlace, out: Vec3Km): Vec3Km {
  const c = Math.cos(p.elevationRad) * p.distanceKm;
  out[0] = Math.sin(p.azimuthRad) * c;
  out[1] = Math.sin(p.elevationRad) * p.distanceKm;
  out[2] = Math.cos(p.azimuthRad) * c;
  return out;
}

/** The place an offset from the target corresponds to. */
export function placeFromOffset(offset: Vec3Km): OrbitPlace {
  const distanceKm = Math.hypot(...offset);
  return {
    azimuthRad: Math.atan2(offset[0], offset[2]),
    elevationRad: clampElevation(Math.asin(distanceKm > 0 ? offset[1] / distanceKm : 0)),
    distanceKm,
  };
}

/**
 * Distance at which a ball of `radiusKm` fills `fraction` of the narrower side of the view.
 * `fovRad` is the vertical field of view, `aspect` width over height.
 */
export function framingDistanceKm(radiusKm: number, fraction: number, fovRad: number, aspect: number): number {
  const tanHalf = Math.tan(fovRad / 2) * Math.min(1, aspect);
  return radiusKm / Math.sin(Math.atan(tanHalf * fraction));
}

/**
 * Fraction of the way along a trip of `lengthKm` at progress `u` (0 to 1). Speed grows by a constant
 * factor per second until half-way and then shrinks the same way, so leaving one world and reaching
 * the next both take a visible part of the trip, whether it is 400,000 km or 25 billion.
 * `startScaleKm`, `endScaleKm`: the distances over which the start and the end should feel slow.
 */
export function tripFraction(u: number, lengthKm: number, startScaleKm: number, endScaleKm = startScaleKm): number {
  const t = Math.min(Math.max(u, 0), 1);
  const steepness = (scaleKm: number) => Math.max(Math.log1p(lengthKm / scaleKm), 1e-6);
  const speedUp = steepness(startScaleKm);
  const slowDown = steepness(endScaleKm);
  // Time is shared so that the two halves of the way meet at about the same speed.
  const turn = speedUp / (speedUp + slowDown);
  const half = (k: number, x: number) => (0.5 * Math.expm1(k * x)) / Math.expm1(k);
  return t <= turn ? half(speedUp, t / turn) : 1 - half(slowDown, (1 - t) / (1 - turn));
}

/** How far a trip bows towards ecliptic north unless something is in the way, as a share of its length: over the Sun and planets. */
const USUAL_BOW = 0.12;
/** Other bows to try, up and down or to either side, as shares of the trip's length. */
const BOWS = [USUAL_BOW, -USUAL_BOW, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.6, -1.6] as const;
const BOW_CHECKS = 160;
/** Trips keep at least this share of a body's radius above its surface. */
const CLEARANCE = 0.02;

/** Point on the trip from `a` to `b` (both km, scene axes, at the time shown) at path fraction `x`, bowing by `bow` (see tripBow). */
export function tripPointKm(a: Vec3Km, b: Vec3Km, x: number, bow: Vec3, out: Vec3Km): Vec3Km {
  const rise = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * 4 * x * (1 - x);
  for (const k of [0, 1, 2] as const) out[k] = a[k] + (b[k] - a[k]) * x + bow[k] * rise;
  return out;
}

/**
 * Which way a trip from `a` to `b` should bow, scene axes, as a share of its length, to pass clear of
 * every body: `centresKm` and `radiiKm`, index for index. The gentlest that works; the usual one if none does.
 */
export function tripBow(a: Vec3Km, b: Vec3Km, startScaleKm: number, endScaleKm: number, centresKm: readonly Vec3Km[], radiiKm: readonly number[]): Vec3 {
  const lengthKm = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const flat = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  const p: Vec3Km = [0, 0, 0];
  const step: Vec3Km = [0, 0, 0];
  const clear = (bow: Vec3) => {
    let [x, y, z] = a;
    for (let i = 1; i <= BOW_CHECKS; i++) {
      tripPointKm(a, b, tripFraction(i / BOW_CHECKS, lengthKm, startScaleKm, endScaleKm), bow, p);
      step[0] = p[0] - x;
      step[1] = p[1] - y;
      step[2] = p[2] - z;
      const long2 = step[0] ** 2 + step[1] ** 2 + step[2] ** 2 || 1;
      for (let k = 0; k < centresKm.length; k++) {
        // Nearest point of this stretch to the body: a small moon would slip between two separate checks.
        const c = centresKm[k]!;
        const along = Math.min(Math.max(((c[0] - x) * step[0] + (c[1] - y) * step[1] + (c[2] - z) * step[2]) / long2, 0), 1);
        const dx = x + along * step[0] - c[0];
        const dy = y + along * step[1] - c[1];
        const dz = z + along * step[2] - c[2];
        if (dx * dx + dy * dy + dz * dz < (radiiKm[k]! * (1 + CLEARANCE)) ** 2) return false;
      }
      [x, y, z] = p;
    }
    return true;
  };
  for (const share of BOWS) {
    for (const bow of [[0, share, 0], [(-share * (b[2] - a[2])) / flat, 0, (share * (b[0] - a[0])) / flat]] satisfies Vec3[]) if (clear(bow)) return bow;
  }
  return [0, USUAL_BOW, 0];
}

const _m = new THREE.Matrix4();
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

/** Orientation that looks along `dir` (scene axes, any length) with ecliptic north up. */
export function lookAlong(dir: Vec3, out: THREE.Quaternion): THREE.Quaternion {
  // Scaled to length 1 first: three.js works in doubles here, but the trip may be billions of km.
  _dir.set(dir[0], dir[1], dir[2]).normalize();
  return out.setFromRotationMatrix(_m.lookAt(_origin, _dir, _up));
}

/** Smooth 0 to 1 ramp with no jump in speed at either end. */
export function easeInOut(t: number): number {
  const x = Math.min(Math.max(t, 0), 1);
  return x * x * (3 - 2 * x);
}
