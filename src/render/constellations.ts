import * as THREE from "three";
import type { ConstellationData } from "../sky/constellations";
import { raDecToSceneUnit, type Vec3 } from "../sky/frames";

/**
 * Lines sit on a sphere this far from the ship: beyond the stars' sphere (100 billion km) so stars
 * draw over them, inside the Milky Way (150 billion km). Directions only, like the stars.
 */
const LINE_SPHERE_KM = 1.2e11;

export interface ConstellationFigures {
  /** The lines, to add to the scene; ship-relative directions, so it stays at the origin. */
  lines: THREE.LineSegments<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  /** Where to put each constellation's name: the mean direction of its line ends (unit, scene axes). */
  labelDirs: Vec3[];
  dispose(): void;
}

/** Builds every figure as one draw call. `color` is a CSS colour (stylised, faint). */
export function createConstellationFigures(data: ConstellationData, color: string): ConstellationFigures {
  const count = data.constellations.reduce((n, c) => n + c.segments.length / 2, 0);
  const positions = new Float32Array(count * 3);
  const dir: Vec3 = [0, 0, 0];
  const labelDirs: Vec3[] = [];
  let p = 0;
  for (const c of data.constellations) {
    const sum: Vec3 = [0, 0, 0];
    for (let i = 0; i < c.segments.length; i += 2) {
      raDecToSceneUnit(c.segments[i]!, c.segments[i + 1]!, dir);
      sum[0] += dir[0];
      sum[1] += dir[1];
      sum[2] += dir[2];
      positions[p++] = dir[0] * LINE_SPHERE_KM;
      positions[p++] = dir[1] * LINE_SPHERE_KM;
      positions[p++] = dir[2] * LINE_SPHERE_KM;
    }
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    labelDirs.push([sum[0] / len, sum[1] / len, sum[2] / len]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({ color, depthWrite: false });
  const lines = new THREE.LineSegments(geometry, material);
  lines.frustumCulled = false;
  lines.name = "constellations";
  lines.renderOrder = -2; // over the Milky Way, under the stars
  return {
    lines,
    labelDirs,
    dispose() {
      lines.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
