import * as THREE from "three";
import type { Vec3Km } from "../sky/frames";

/**
 * Ship state. Position is kept in km as float64 on the CPU; the GPU only ever
 * sees positions relative to the ship (floating origin), so precision holds
 * from a few km out to Neptune.
 */
export interface Ship {
  /** Heliocentric, scene axes, km. */
  positionKm: Vec3Km;
  orientation: THREE.Quaternion;
  /** -1..1, set by the keys; actual speed scales with distance to the nearest surface. */
  throttle: number;
  speedKmS: number;
}

/** Keys currently held, by `KeyboardEvent.code`. One set per explorer. */
export type HeldKeys = ReadonlySet<string>;

const CAPTURED_KEYS = new Set(["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export function attachFlightKeys(target: HTMLElement): { keys: HeldKeys; detach: () => void } {
  const keys = new Set<string>();
  const down = (e: KeyboardEvent) => {
    if (e.target !== target) return; // only while the explorer itself has focus
    keys.add(e.code);
    if (CAPTURED_KEYS.has(e.code)) e.preventDefault();
  };
  const up = (e: KeyboardEvent) => keys.delete(e.code);
  const clear = () => keys.clear();
  target.addEventListener("keydown", down);
  target.addEventListener("keyup", up);
  target.addEventListener("blur", clear);
  window.addEventListener("blur", clear);
  return {
    keys,
    detach() {
      target.removeEventListener("keydown", down);
      target.removeEventListener("keyup", up);
      target.removeEventListener("blur", clear);
      window.removeEventListener("blur", clear);
    },
  };
}

const TURN_RAD_S = 0.9;
const DRAG_RAD_PER_PX = 0.003;
/** Game speed at full throttle, as a fraction of the distance to the nearest surface per second. */
const SPEED_PER_S = 0.8;
/** Speed never scales below this distance, so the ship can still move right at a surface. */
const MIN_SPEED_DISTANCE_KM = 50;
/** Closest approach to a surface: this fraction of the body's radius, but at least MIN_ALTITUDE_KM. */
const MIN_ALTITUDE_FRACTION = 0.002;
const MIN_ALTITUDE_KM = 5;

const _q = new THREE.Quaternion();
const _axis = new THREE.Vector3();
const _fwd = new THREE.Vector3();

export function steerByDrag(ship: Ship, dxPx: number, dyPx: number): void {
  rotateLocal(ship, 0, 1, 0, -dxPx * DRAG_RAD_PER_PX);
  rotateLocal(ship, 1, 0, 0, -dyPx * DRAG_RAD_PER_PX);
}

function rotateLocal(ship: Ship, x: number, y: number, z: number, angleRad: number) {
  _axis.set(x, y, z);
  _q.setFromAxisAngle(_axis, angleRad);
  ship.orientation.multiply(_q).normalize();
}

/**
 * W/S throttle, A/D or ←/→ turn, ↑/↓ pitch, Q/E roll, B brake.
 * Speed = throttle × max(distance to nearest surface, 50 km) × 0.8 per second, so the same
 * keys work for a 1,000 km hop to the Moon and a 4 billion km trip to Neptune. With dt
 * clamped to 0.1 s, one frame moves at most 8% of the distance to the nearest surface.
 * This is a game speed, not a physical one; the HUD says so.
 */
export function stepFlight(ship: Ship, keys: HeldKeys, dtS: number, nearestSurfaceKm: number): void {
  const turnRad = TURN_RAD_S * dtS;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) rotateLocal(ship, 0, 1, 0, turnRad);
  if (keys.has("KeyD") || keys.has("ArrowRight")) rotateLocal(ship, 0, 1, 0, -turnRad);
  if (keys.has("ArrowUp")) rotateLocal(ship, 1, 0, 0, turnRad);
  if (keys.has("ArrowDown")) rotateLocal(ship, 1, 0, 0, -turnRad);
  if (keys.has("KeyQ")) rotateLocal(ship, 0, 0, 1, turnRad);
  if (keys.has("KeyE")) rotateLocal(ship, 0, 0, 1, -turnRad);

  if (keys.has("KeyW")) ship.throttle = Math.min(1, ship.throttle + dtS * 0.6);
  if (keys.has("KeyS")) ship.throttle = Math.max(-1, ship.throttle - dtS * 0.6);
  if (keys.has("KeyB")) ship.throttle *= Math.max(0, 1 - dtS * 4);
  if (Math.abs(ship.throttle) < 1e-3) ship.throttle = 0;

  ship.speedKmS = ship.throttle * Math.max(nearestSurfaceKm, MIN_SPEED_DISTANCE_KM) * SPEED_PER_S;
  _fwd.set(0, 0, -1).applyQuaternion(ship.orientation);
  const stepKm = ship.speedKmS * dtS;
  ship.positionKm[0] += _fwd.x * stepKm;
  ship.positionKm[1] += _fwd.y * stepKm;
  ship.positionKm[2] += _fwd.z * stepKm;
}

/** Closest the ship may get to the centre of a body of this radius, km. */
export function minDistanceFromCentreKm(radiusKm: number): number {
  return radiusKm + Math.max(radiusKm * MIN_ALTITUDE_FRACTION, MIN_ALTITUDE_KM);
}

/**
 * Stops the ship at a body's surface: if it is closer than the minimum altitude,
 * it is moved straight out to that altitude and the throttle is cut.
 * Returns true if the ship was stopped.
 */
export function keepAboveSurface(ship: Ship, bodyCentreKm: Vec3Km, radiusKm: number): boolean {
  const dx = ship.positionKm[0] - bodyCentreKm[0];
  const dy = ship.positionKm[1] - bodyCentreKm[1];
  const dz = ship.positionKm[2] - bodyCentreKm[2];
  const dKm = Math.hypot(dx, dy, dz);
  const minKm = minDistanceFromCentreKm(radiusKm);
  if (dKm >= minKm) return false;
  // At the exact centre there is no "out"; push out along ecliptic north.
  const k = dKm > 0 ? minKm / dKm : 0;
  ship.positionKm[0] = bodyCentreKm[0] + (dKm > 0 ? dx * k : 0);
  ship.positionKm[1] = bodyCentreKm[1] + (dKm > 0 ? dy * k : minKm);
  ship.positionKm[2] = bodyCentreKm[2] + (dKm > 0 ? dz * k : 0);
  ship.throttle = 0;
  ship.speedKmS = 0;
  return true;
}
