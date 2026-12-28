import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BODIES, helioPositionsKm, outerRadiusKm } from "../sky/bodies";
import type { Vec3Km } from "../sky/frames";
import { framingDistanceKm, lookAlong, parkingPlace, placeFromOffset, placeOffsetKm, tripBow, tripFraction, tripPointKm } from "./travel";

describe("tripFraction", () => {
  it("starts at 0, ends at 1, is half-way at half time and never goes backwards", () => {
    for (const lengthKm of [1e4, 4e5, 4.5e9, 2.5e10]) {
      expect(tripFraction(0, lengthKm, 4e4)).toBe(0);
      expect(tripFraction(1, lengthKm, 4e4)).toBe(1);
      expect(tripFraction(0.5, lengthKm, 4e4)).toBeCloseTo(0.5, 9);
      let last = 0;
      for (let u = 0; u <= 1; u += 0.01) {
        const x = tripFraction(u, lengthKm, 4e4);
        expect(x).toBeGreaterThanOrEqual(last);
        last = x;
      }
    }
  });
  it("leaves slowly: a tenth of the way through a trip to Neptune the ship is still near home", () => {
    expect(tripFraction(0.1, 4.5e9, 4e4) * 4.5e9).toBeLessThan(5e5);
  });
});

describe("parking", () => {
  it("puts the asked angle between the Sun and the ship", () => {
    const toSun: Vec3Km = [-3, 0, 5];
    const o = placeOffsetKm(parkingPlace({ phaseDeg: 50, elevationDeg: 0 }, toSun, 1000), [0, 0, 0]);
    const cos = (o[0] * toSun[0] + o[2] * toSun[2]) / (Math.hypot(...o) * Math.hypot(...toSun));
    expect((Math.acos(cos) * 180) / Math.PI).toBeCloseTo(50, 9);
  });
  it("round-trips a place through its offset", () => {
    const p = { azimuthRad: 1.2, elevationRad: -0.4, distanceKm: 5e4 };
    const q = placeFromOffset(placeOffsetKm(p, [0, 0, 0]));
    expect(q.azimuthRad).toBeCloseTo(p.azimuthRad, 12);
    expect(q.elevationRad).toBeCloseTo(p.elevationRad, 12);
    expect(q.distanceKm).toBeCloseTo(p.distanceKm, 6);
  });
  it("frames a ball to the asked share of the narrower side", () => {
    const d = framingDistanceKm(1000, 0.5, Math.PI / 3, 0.5);
    expect(Math.tan(Math.asin(1000 / d)) / (Math.tan(Math.PI / 6) * 0.5)).toBeCloseTo(0.5, 9);
  });
});

describe("lookAlong", () => {
  it("points the camera's −z axis along the direction", () => {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(lookAlong([3e9, 4e8, -2e9], new THREE.Quaternion()));
    const d = new THREE.Vector3(3e9, 4e8, -2e9).normalize();
    expect(f.distanceTo(d)).toBeLessThan(1e-9);
  });
});

describe("trips between parked places", () => {
  it.each(["2026-12-28T12:00:00Z", "2027-08-02T10:00:00Z"])("never pass through a body, for every pair at %s", (iso) => {
    const view = { phaseDeg: 50, elevationDeg: 8 };
    const pos: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
    helioPositionsKm(new Date(iso), pos);
    const parked = BODIES.map((b, i): Vec3Km => {
      const c = pos[i]!;
      const toSun: Vec3Km = b.kind === "star" ? [0, 0, 1] : [-c[0], -c[1], -c[2]];
      const o = placeOffsetKm(parkingPlace(view, toSun, outerRadiusKm(b) * 5), [0, 0, 0]);
      return [c[0] + o[0], c[1] + o[1], c[2] + o[2]];
    });
    const radii = BODIES.map(outerRadiusKm);
    const p: Vec3Km = [0, 0, 0];
    for (let a = 0; a < BODIES.length; a++) {
      for (let b = 0; b < BODIES.length; b++) {
        if (a === b) continue;
        const length = Math.hypot(...[0, 1, 2].map((k) => parked[b]![k]! - parked[a]![k]!));
        const bow = tripBow(parked[a]!, parked[b]!, 4e4, 4e4, pos, radii);
        for (let u = 0; u <= 1; u += 0.004) {
          tripPointKm(parked[a]!, parked[b]!, tripFraction(u, length, 4e4), bow, p);
          for (let i = 0; i < BODIES.length; i++) {
            const c = pos[i]!;
            const d2 = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
            if (d2 < radii[i]! ** 2) throw new Error(`${BODIES[a]!.name} → ${BODIES[b]!.name} hits ${BODIES[i]!.name} at u=${u.toFixed(3)}, ${iso}`);
          }
        }
      }
    }
  }, 30_000); // every pair against every body: seconds of arithmetic
});
