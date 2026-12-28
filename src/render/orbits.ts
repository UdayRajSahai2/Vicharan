import { type Body, PlanetOrbitalPeriod } from "astronomy-engine";
import * as THREE from "three";
import { helioPositionKm } from "../sky/bodies";
import type { Vec3Km } from "../sky/frames";

/** Points per orbit. Between points the line is a chord, off the true path by at most r·(1 − cos(π/N)) ≈ 0.0075% of r. */
const SAMPLES = 256;
const MS_PER_DAY = 86_400_000;

interface Orbit {
  body: Body;
  stepMs: number;
  /** Sample time of sample 0; samples are at epochMs + k·stepMs for k = 1..SAMPLES. */
  epochMs: number;
  /** Heliocentric samples, km, scene axes, float64. */
  samplesKm: Float64Array;
  positions: Float32Array;
  line: THREE.Line;
}

/**
 * One period of each planet's real path (sampled from astronomy-engine), drawn as a line that
 * starts exactly at the planet. Samples stay float64 on the CPU; every frame they are written
 * relative to the ship into a float32 buffer (floating origin).
 */
export function createOrbitLines(bodies: readonly Body[], color: THREE.ColorRepresentation) {
  const material = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false });
  const group = new THREE.Group();
  group.name = "orbits";
  const tmp: Vec3Km = [0, 0, 0];

  const orbits: Orbit[] = bodies.map((body) => {
    const positions = new Float32Array((SAMPLES + 1) * 3);
    const geometry = new THREE.BufferGeometry();
    const attr = new THREE.BufferAttribute(positions, 3);
    attr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute("position", attr);
    const line = new THREE.Line(geometry, material);
    line.renderOrder = -1; // under see-through things (rings, air), which don't write depth
    line.frustumCulled = false; // vertices move every frame; the bounding sphere would be stale
    group.add(line);
    return {
      body,
      stepMs: (PlanetOrbitalPeriod(body) * MS_PER_DAY) / SAMPLES,
      epochMs: Number.NaN,
      samplesKm: new Float64Array(SAMPLES * 3),
      positions,
      line,
    };
  });

  function resample(o: Orbit, simMs: number) {
    o.epochMs = simMs;
    for (let k = 1; k <= SAMPLES; k++) {
      helioPositionKm(o.body, new Date(simMs + k * o.stepMs), tmp);
      o.samplesKm.set(tmp, (k - 1) * 3);
    }
  }

  return {
    group,
    /**
     * @param simMs simulated time
     * @param currentKm each body's heliocentric position at simMs, same order as `bodies`
     * @param shipKm the ship's heliocentric position
     */
    update(simMs: number, currentKm: readonly Vec3Km[], shipKm: Vec3Km) {
      for (let i = 0; i < orbits.length; i++) {
        const o = orbits[i]!;
        // Vertex 0 is the planet itself; it must stay before sample 1 in time.
        if (!(simMs >= o.epochMs && simMs < o.epochMs + o.stepMs)) resample(o, simMs);
        const now = currentKm[i]!;
        const p = o.positions;
        p[0] = now[0] - shipKm[0];
        p[1] = now[1] - shipKm[1];
        p[2] = now[2] - shipKm[2];
        for (let k = 0; k < SAMPLES; k++) {
          p[(k + 1) * 3] = o.samplesKm[k * 3]! - shipKm[0];
          p[(k + 1) * 3 + 1] = o.samplesKm[k * 3 + 1]! - shipKm[1];
          p[(k + 1) * 3 + 2] = o.samplesKm[k * 3 + 2]! - shipKm[2];
        }
        o.line.geometry.getAttribute("position").needsUpdate = true;
      }
    },
    dispose() {
      for (const o of orbits) o.line.geometry.dispose();
      material.dispose();
      group.removeFromParent();
    },
  };
}
