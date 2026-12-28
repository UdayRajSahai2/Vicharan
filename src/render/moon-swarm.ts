import * as THREE from "three";
import type { Vec3Km } from "../sky/frames";
import type { MoonElements } from "../sky/moon-orbit";
import { moonOffsetSceneKm } from "../sky/moons";

const ORBIT_POINTS = 96;
const DOT_PX = 3.6;
/** Orbits are drawn as they are when shown, and again after this long, days: the Sun slowly reshapes them. */
const REDRAW_DAYS = 200;

export interface MoonSwarm {
  readonly names: readonly string[];
  /** Add to the scene and keep at the planet's place relative to the ship. */
  readonly group: THREE.Group;
  /** Each moon's place, km from the planet's centre, scene axes: x, y, z per name. */
  readonly offsetsKm: Float32Array;
  update(tDays: number): void;
  /** Keeps the dots the same size on screen. */
  setPixelRatio(pixelRatio: number): void;
  dispose(): void;
}

/**
 * All of a planet's small moons at once: a dot where each one is and a line along its orbit. Positions are
 * relative to the planet, so 32-bit floats hold them to a few km. Dots are far larger than the moons.
 */
export function createMoonSwarm(moons: readonly MoonElements[], colors: { with: THREE.ColorRepresentation; against: THREE.ColorRepresentation }, pixelRatio: number): MoonSwarm {
  const group = new THREE.Group();
  const offsetsKm = new Float32Array(moons.length * 3);
  const dots = new THREE.BufferGeometry();
  const dotPositions = new THREE.BufferAttribute(offsetsKm, 3).setUsage(THREE.DynamicDrawUsage);
  dots.setAttribute("position", dotPositions);
  const linePositions = new Float32Array(moons.length * ORBIT_POINTS * 2 * 3);
  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
  const dotColors = new Float32Array(moons.length * 3);
  const lineColors = new Float32Array(linePositions.length);
  dots.setAttribute("color", new THREE.BufferAttribute(dotColors, 3));
  lines.setAttribute("color", new THREE.BufferAttribute(lineColors, 3));

  const dotMaterial = new THREE.PointsMaterial({ size: DOT_PX * pixelRatio, sizeAttenuation: false, vertexColors: true, depthWrite: false });
  const lineMaterial = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.2, depthWrite: false });
  const points = new THREE.Points(dots, dotMaterial);
  const orbits = new THREE.LineSegments(lines, lineMaterial);
  orbits.renderOrder = -1;
  // Their bounds change with time; there is one of each, so culling would save nothing.
  points.frustumCulled = false;
  orbits.frustumCulled = false;
  group.add(orbits, points);

  const withColor = new THREE.Color(colors.with);
  const againstColor = new THREE.Color(colors.against);
  const p: Vec3Km = [0, 0, 0];
  let drawnAt = Number.NaN;

  function drawOrbits(tDays: number) {
    drawnAt = tDays;
    moons.forEach((m, i) => {
      const at = (k: number) => moonOffsetSceneKm(m, tDays, p, (2 * Math.PI * k) / ORBIT_POINTS);
      // Which way round, seen from ecliptic north: the y part of (place × place a little later).
      const [x0, , z0] = at(0);
      const [x1, , z1] = at(1);
      const color = z0 * x1 - x0 * z1 > 0 ? withColor : againstColor;
      color.toArray(dotColors, i * 3);
      for (let k = 0; k < ORBIT_POINTS; k++) {
        const o = (i * ORBIT_POINTS + k) * 6;
        linePositions.set(at(k), o);
        linePositions.set(at(k + 1), o + 3);
        color.toArray(lineColors, o);
        color.toArray(lineColors, o + 3);
      }
    });
    for (const g of [dots, lines]) for (const a of Object.values(g.attributes)) (a as THREE.BufferAttribute).needsUpdate = true;
  }

  return {
    names: moons.map((m) => m.name),
    group,
    offsetsKm,
    update(tDays) {
      if (!(Math.abs(tDays - drawnAt) < REDRAW_DAYS)) drawOrbits(tDays);
      for (let i = 0; i < moons.length; i++) offsetsKm.set(moonOffsetSceneKm(moons[i]!, tDays, p), i * 3);
      dotPositions.needsUpdate = true;
    },
    setPixelRatio(ratio) {
      dotMaterial.size = DOT_PX * ratio;
    },
    dispose() {
      group.removeFromParent();
      dots.dispose();
      lines.dispose();
      dotMaterial.dispose();
      lineMaterial.dispose();
    },
  };
}
