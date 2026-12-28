import * as THREE from "three";
import { distanceKm, type Vec3, type Vec3Km } from "../sky/frames";
import { type Spacecraft, spacecraftStateAt } from "../sky/spacecraft";
import { type EarthFrame, earthFrame, type Station, stationPresent, stationStateAt } from "../sky/stations";

/** Points along one lap of a station; its first is the station itself. */
const LAP_POINTS = 180;
/** Earth's axes are worked out again after this long: they turn by under a millimetre at a station's height meanwhile. */
const FRAME_MS = 600_000;
/** A path isn't drawn from closer than this, km: it would cut through the craft it belongs to. */
const PATH_HIDE_KM = 30;

export interface SpacecraftView {
  /** Names of the spacecraft (one per track) and then of the stations around Earth: the index used below. */
  readonly names: readonly string[];
  /** Path lines; add to the scene. */
  readonly group: THREE.Group;
  /** Heliocentric position this frame, km, scene axes, one per name (valid where `present`). */
  readonly positionsKm: readonly Vec3Km[];
  /** 1 where the time shown lies within the track (or the station's elements still mean something), else 0. */
  readonly present: Uint8Array;
  /** Draws the path of `index` only, or none for −1: fourteen at once hide the sky they cross. */
  showPath(index: number): void;
  /** Moves everything for simulated time `simMs`, given the ship's and Earth's heliocentric positions (floating origin). */
  update(simMs: number, shipKm: Vec3Km, earthKm: Vec3Km): void;
  dispose(): void;
}

interface Path {
  track: Spacecraft;
  /** First state index of the predicted part (states after the fetch time), or the count if none. */
  splitAt: number;
  past: THREE.Line;
  predicted: THREE.LineSegments;
}

/**
 * Each track's path through its daily states, solid up to the time Horizons was asked and dashed
 * after it, where it is a prediction (Kaksha's convention). Dashes are alternate days, so they
 * stretch with speed. States stay float64 on the CPU; every frame they are written relative to the
 * ship into float32 buffers. Hidden while the time shown is outside the track.
 *
 * A station's path is the lap around Earth it is on now.
 */
export function createSpacecraftView(tracks: readonly Spacecraft[], stations: readonly Station[], color: THREE.ColorRepresentation): SpacecraftView {
  const group = new THREE.Group();
  group.name = "spacecraft";
  const pastMaterial = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.6, depthWrite: false });
  const predictedMaterial = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.4, depthWrite: false });
  const names = [...tracks, ...stations].map((c) => c.name);
  const positionsKm: Vec3Km[] = names.map(() => [0, 0, 0]);
  const present = new Uint8Array(names.length);

  const paths: Path[] = tracks.map((track) => {
    const n = track.posKm.length / 3;
    const firstPredicted = Math.floor((track.fetchedUtcMs - track.startUtcMs) / track.stepMs) + 1;
    const splitAt = Math.min(Math.max(firstPredicted, 0), n);
    // The past line ends at the first predicted state, so the two parts meet.
    const pastCount = Math.min(splitAt + 1, n);
    const past = new THREE.Line(dynamicGeometry(pastCount), pastMaterial);
    // Dashes: states (k, k + 1) for every other k from the last past state.
    const dashCount = Math.max(Math.ceil((n - Math.max(splitAt - 1, 0) - 1) / 2), 0);
    const predicted = new THREE.LineSegments(dynamicGeometry(dashCount * 2), predictedMaterial);
    for (const line of [past, predicted]) {
      line.renderOrder = -1; // under see-through things (rings, air), which don't write depth
      line.frustumCulled = false; // vertices move every frame; the bounding sphere would be stale
      group.add(line);
    }
    return { track, splitAt, past, predicted };
  });

  const lap = new THREE.LineLoop(dynamicGeometry(LAP_POINTS), pastMaterial);
  lap.renderOrder = -1;
  lap.frustumCulled = false;
  lap.visible = false;
  group.add(lap);
  let frame: EarthFrame | null = null;
  let frameMs = 0;
  const offsetKm: Vec3Km = [0, 0, 0];
  const velKmS: Vec3 = [0, 0, 0];

  function updateStations(simMs: number, shipKm: Vec3Km, earthKm: Vec3Km) {
    if (!frame || Math.abs(simMs - frameMs) > FRAME_MS) {
      frame = earthFrame(new Date(simMs));
      frameMs = simMs;
    }
    lap.visible = false;
    for (let i = 0; i < stations.length; i++) {
      const s = stations[i]!;
      const index = tracks.length + i;
      const on = stationPresent(s, simMs);
      present[index] = on ? 1 : 0;
      if (!on) continue;
      stationStateAt(s, simMs, frame, offsetKm, velKmS);
      const p = positionsKm[index]!;
      for (const k of [0, 1, 2] as const) p[k] = earthKm[k] + offsetKm[k];
      if (index !== shownPath || distanceKm(p, shipKm) < PATH_HIDE_KM) continue;
      lap.visible = true;
      const a = lap.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let k = 0; k < LAP_POINTS; k++) {
        stationStateAt(s, simMs + (k * s.periodMs) / LAP_POINTS, frame, offsetKm, velKmS);
        a.setXYZ(k, earthKm[0] - shipKm[0] + offsetKm[0], earthKm[1] - shipKm[1] + offsetKm[1], earthKm[2] - shipKm[2] + offsetKm[2]);
      }
      a.needsUpdate = true;
    }
  }

  let shownPath = -1;

  return {
    group,
    names,
    positionsKm,
    present,
    showPath(index) {
      shownPath = index;
    },
    update(simMs, shipKm, earthKm) {
      updateStations(simMs, shipKm, earthKm);
      for (let i = 0; i < paths.length; i++) {
        const { track, splitAt, past, predicted } = paths[i]!;
        const on = spacecraftStateAt(track, simMs, positionsKm[i]!);
        present[i] = on ? 1 : 0;
        const drawn = on && i === shownPath && distanceKm(positionsKm[i]!, shipKm) >= PATH_HIDE_KM;
        past.visible = drawn;
        predicted.visible = drawn;
        if (!drawn) continue;
        const p = track.posKm;
        const a = past.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let k = 0; k < a.count; k++) {
          a.setXYZ(k, p[k * 3]! - shipKm[0], p[k * 3 + 1]! - shipKm[1], p[k * 3 + 2]! - shipKm[2]);
        }
        a.needsUpdate = true;
        const b = predicted.geometry.getAttribute("position") as THREE.BufferAttribute;
        let v = 0;
        for (let k = Math.max(splitAt - 1, 0); v < b.count; k += 2) {
          b.setXYZ(v++, p[k * 3]! - shipKm[0], p[k * 3 + 1]! - shipKm[1], p[k * 3 + 2]! - shipKm[2]);
          b.setXYZ(v++, p[k * 3 + 3]! - shipKm[0], p[k * 3 + 4]! - shipKm[1], p[k * 3 + 5]! - shipKm[2]);
        }
        b.needsUpdate = true;
      }
    },
    dispose() {
      lap.geometry.dispose();
      for (const { past, predicted } of paths) {
        past.geometry.dispose();
        predicted.geometry.dispose();
      }
      pastMaterial.dispose();
      predictedMaterial.dispose();
      group.removeFromParent();
    },
  };
}

function dynamicGeometry(vertices: number): THREE.BufferGeometry {
  const attr = new THREE.BufferAttribute(new Float32Array(vertices * 3), 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", attr);
  return geometry;
}
