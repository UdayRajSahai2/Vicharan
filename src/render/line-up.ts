import * as THREE from "three";
import type { Vec3Km } from "../sky/frames";

/** The most worlds one line can join. */
const MAX_POINTS = 4;

export interface LineUp {
  readonly line: THREE.Line;
  /** Which worlds to join, as heliocentric positions, km, scene axes (kept by the caller, read every frame). Fewer than two hides it. */
  join(centresKm: readonly Vec3Km[]): void;
  update(shipKm: Vec3Km): void;
  dispose(): void;
}

/** A thin line from world to world, to show how an event lines them up. An aid, not something in space. */
export function createLineUp(color: THREE.ColorRepresentation): LineUp {
  const positions = new Float32Array(MAX_POINTS * 3);
  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", attribute);
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7, depthWrite: false });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false; // its points move every frame
  line.renderOrder = -1;
  line.visible = false;
  let joined: readonly Vec3Km[] = [];
  return {
    line,
    join(centresKm) {
      joined = centresKm.slice(0, MAX_POINTS);
      geometry.setDrawRange(0, joined.length);
    },
    update(shipKm) {
      if (joined.length < 2) return;
      for (let i = 0; i < joined.length; i++) for (const k of [0, 1, 2] as const) positions[i * 3 + k] = joined[i]![k] - shipKm[k];
      attribute.needsUpdate = true;
    },
    dispose() {
      line.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
