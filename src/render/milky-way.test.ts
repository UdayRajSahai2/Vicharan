import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { raDecToSceneUnit, type Vec3 } from "../sky/frames";
import { createMilkyWay } from "./milky-way";

describe("createMilkyWay", () => {
  it("puts each map pixel in its J2000 direction (NASA SVS layout: RA 0h centred, increasing left)", () => {
    const mesh = createMilkyWay(new THREE.Texture());
    mesh.updateMatrixWorld();
    const pos = mesh.geometry.getAttribute("position");
    const uv = mesh.geometry.getAttribute("uv");
    const v = new THREE.Vector3();
    const expected: Vec3 = [0, 0, 0];
    let worstDeg = 0;
    for (let i = 0; i < pos.count; i += 7) {
      const decDeg = (uv.getY(i) - 0.5) * 180;
      if (Math.abs(decDeg) > 89) continue; // RA is meaningless at the poles
      const raDeg = (0.5 - uv.getX(i)) * 360;
      raDecToSceneUnit(raDeg / 15, decDeg, expected);
      v.fromBufferAttribute(pos, i).normalize().applyQuaternion(mesh.quaternion);
      worstDeg = Math.max(worstDeg, THREE.MathUtils.radToDeg(v.angleTo(new THREE.Vector3(...expected))));
    }
    // Float32 vertices at 1.5e10 km round to about 0.00002°; one map pixel is 0.18°.
    expect(worstDeg).toBeLessThan(0.001);
  });
});
