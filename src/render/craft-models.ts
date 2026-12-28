import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { applySunlight, type SunlightUniforms } from "./sunlight";

/**
 * Simplified models of four craft at their true size, built from boxes and cylinders in metres. Real:
 * overall sizes, where the main parts sit, how each is turned to the Sun and to its path. Stylised:
 * colours, the number and shape of small parts, and a faint fill light so the shaded side can be made out.
 *
 * Sizes. ISS: 109 m across the solar wings (nasa.gov, Space Station Facts and Figures), wings about 35 × 12 m.
 * Hubble: 13.2 m long, 4.2 m wide, solar panels 7.1 × 2.6 m (science.nasa.gov, Hubble's design).
 * Webb: sunshield 21.2 × 14.2 m, mirror 6.5 m in 18 hexagons of 1.32 m (science.nasa.gov, Webb).
 * Tiangong: Tianhe 16.6 m, Wentian and Mengtian 17.9 m each, all 4.2 m wide, wings spanning 55 m (CMSA).
 *
 * Local axes: x along the craft's path (or a telescope's line of sight), y away from Earth (or from the Sun), z to the right.
 */
const KM_PER_M = 1e-3;
/** Share of a part's colour shown with no light on it. */
const FILL = 0.07;

const WHITE = 0xe6e7e8;
const GREY = 0xa9adb2;
const DARK = 0x3a3d42;
const FOIL = 0xc9b27c;
const WING = 0x9c6a38;
const WING_ALT = 0x875a2e;
const BLUE_WING = 0x27375c;
const BLUE_WING_ALT = 0x31446f;
const GOLD = 0xffc65c;
const SHIELD = 0xd9c9d6;

type At = [number, number, number];

/** Gathers coloured parts into one geometry, so a craft is one or two draw calls. */
class Parts {
  private readonly list: THREE.BufferGeometry[] = [];

  private add(g: THREE.BufferGeometry, color: number): this {
    const c = new THREE.Color(color);
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    const n = flat.getAttribute("position").count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.list.push(flat);
    return this;
  }
  box(size: At, at: At, color: number): this {
    return this.add(new THREE.BoxGeometry(...size).translate(...at), color);
  }
  /** A cylinder along x, y or z. */
  tube(axis: "x" | "y" | "z", radius: number, length: number, at: At, color: number, endRadius = radius): this {
    const g = new THREE.CylinderGeometry(endRadius, radius, length, 28);
    if (axis === "x") g.rotateZ(-Math.PI / 2);
    if (axis === "z") g.rotateX(Math.PI / 2);
    return this.add(g.translate(...at), color);
  }
  /** A thin wing of solar cells in the x–z plane, `along` x, in stripes. */
  wing(along: number, across: number, at: At, colors: [number, number]): this {
    const n = Math.round(along / 2.4);
    for (let i = 0; i < n; i++) {
      const x = at[0] - along / 2 + ((i + 0.5) * along) / n;
      this.box([along / n - 0.12, 0.05, across], [x, at[1], at[2]], colors[i % 2]!);
    }
    return this;
  }
  /** Any flat outline in the x–z plane, `thick` metres deep. */
  plate(outline: readonly (readonly [number, number])[], thick: number, y: number, color: number): this {
    const shape = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
    return this.add(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y, 0), color);
  }
  hexagon(flatToFlat: number, thick: number, at: At, color: number): this {
    // A six-sided cylinder facing +x, flat sides up and down.
    return this.add(new THREE.CylinderGeometry(flatToFlat / Math.sqrt(3), flatToFlat / Math.sqrt(3), thick, 6).rotateY(Math.PI / 6).rotateZ(-Math.PI / 2).translate(...at), color);
  }
  /** A straight strut between two points. */
  beam(from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number): this {
    const along = to.clone().sub(from);
    const g = new THREE.CylinderGeometry(radius, radius, along.length(), 8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize()));
    return this.add(g.translate(...from.clone().add(to).multiplyScalar(0.5).toArray()), color);
  }
  build(): THREE.BufferGeometry {
    const merged = mergeGeometries(this.list);
    for (const g of this.list) g.dispose();
    return merged;
  }
}

interface Blueprint {
  /** Half its longest side, m: how far the ship keeps away, and how it is framed. */
  halfSizeM: number;
  body: () => THREE.BufferGeometry;
  /** Solar wings that turn about z to follow the Sun, if they move. */
  wings?: () => THREE.BufferGeometry;
}

const BLUEPRINTS: Readonly<Record<string, Blueprint>> = {
  "International Space Station": {
    halfSizeM: 54.5,
    body: () => {
      const p = new Parts();
      // The truss, above the modules, with its bays.
      p.box([3, 3, 98], [2, 5, 0], GREY);
      for (let z = -46; z <= 46; z += 4) p.box([3.3, 3.3, 0.4], [2, 5, z], WHITE);
      // Cooling panels, behind the truss.
      for (const side of [-1, 1]) for (const k of [-1, 0, 1]) p.box([22, 0.15, 3.1], [-11, 5, side * 13 + k * 3.6], 0xf4f4f2);
      // Modules from front to back: Harmony, Destiny, Unity, Zarya, Zvezda.
      p.tube("x", 2.2, 6.7, [17, 0, 0], WHITE).tube("x", 2.15, 8.5, [9, 0, 0], WHITE).tube("x", 2.25, 5.5, [1.6, 0, 0], WHITE);
      p.tube("x", 1.3, 1.6, [-2, 0, 0], DARK).tube("x", 2.05, 12, [-8.8, 0, 0], 0xd8d6cf).tube("x", 1.6, 5, [-17.2, 0, 0], 0xd8d6cf, 1.6).tube("x", 2.1, 8, [-23.6, 0, 0], 0xd8d6cf);
      // Columbus to the right, Kibo and its open porch to the left; Quest and Tranquility on Unity.
      p.tube("z", 2.25, 6.9, [17, 0, 5.6], WHITE).tube("z", 2.2, 11.2, [17, 0, -7.8], WHITE).box([4, 1.6, 5], [17, 0, -16], GREY).tube("y", 2.2, 3.9, [17, 3.8, -8], WHITE);
      p.tube("z", 2, 5.5, [1.6, 0, 5], WHITE).tube("z", 2.2, 6.7, [1.6, 0, -5.6], WHITE).tube("y", 1.5, 1.4, [1.6, -2.7, -5.6], DARK, 1.1);
      // Ships docked in front, behind and below.
      p.tube("x", 2, 4.6, [23, 0, 0], WHITE, 1.4).tube("x", 1.35, 7, [-31.2, 0, 0], 0x8b9187).tube("y", 1.35, 7, [-13.5, -5.4, 0], 0x8b9187);
      p.box([2, 0.1, 24], [-24, 0, 0], BLUE_WING);
      return p.build();
    },
    wings: () => {
      const p = new Parts();
      for (const z of [-48.6, -33.6, 33.6, 48.6]) {
        for (const x of [-1, 1]) {
          for (const half of [-1, 1]) p.wing(32, 4.9, [x * 19, 0, z + half * 2.9], [WING, WING_ALT]);
          p.box([35, 0.35, 0.35], [x * 18.5, 0, z], GREY);
        }
        p.box([5, 1.2, 4], [0, 0, z], WHITE);
      }
      return p.build();
    },
  },
  "Tiangong space station": {
    halfSizeM: 28,
    body: () => {
      const p = new Parts();
      // Tianhe: a wide part, a narrow part and the docking hub, with a cargo ship behind and a crew ship in front.
      p.tube("x", 2.1, 7, [-8.6, 0, 0], WHITE).tube("x", 1.4, 6, [-2, 0, 0], WHITE).tube("x", 1.4, 3.4, [3, 0, 0], WHITE);
      p.tube("x", 1.65, 10, [-17.6, 0, 0], GREY).tube("x", 1.4, 8.5, [9.4, 0, 0], GREY).box([1.6, 0.08, 17], [12, 0, 0], BLUE_WING);
      p.box([2.4, 0.08, 18], [-3.4, 0, 0], BLUE_WING_ALT);
      // Wentian and Mengtian, one on each side.
      for (const side of [-1, 1]) {
        p.tube("z", 2.1, 11, [3, 0, side * 8.4], WHITE).tube("z", 1.4, 5, [3, 0, side * 16.4], GREY).box([2, 2, 2], [3, 0, side * 19.4], GREY);
      }
      return p.build();
    },
    wings: () => {
      const p = new Parts();
      for (const z of [-20.4, 20.4]) for (const x of [-1, 1]) p.wing(25.5, 4.2, [3 + x * 15, 0, z], [BLUE_WING, BLUE_WING_ALT]).box([27, 0.25, 0.25], [3 + x * 14, 0, z], GREY);
      return p.build();
    },
  },
  "Hubble Space Telescope": {
    halfSizeM: 6.9,
    body: () => {
      const p = new Parts();
      p.tube("x", 2.1, 3.6, [-4.8, 0, 0], 0xd3d6da).tube("x", 1.55, 9.2, [1.6, 0, 0], 0xdfe2e6).tube("x", 1.4, 0.1, [6.21, 0, 0], 0x08090b);
      for (const x of [-2.9, -0.5, 2, 4.4, 6.1]) p.tube("x", 1.6, 0.12, [x, 0, 0], GREY);
      // The open door, hinged at the top of the tube.
      p.box([3, 0.12, 2.9], [7.6, 1.95, 0], 0xdfe2e6);
      for (const side of [-1, 1]) {
        p.box([0.2, 0.2, 2.4], [0.6, 0, side * 2.6], GREY);
        p.wing(7.1, 2.6, [0.6, 0, side * 4.9], [BLUE_WING, BLUE_WING_ALT]);
      }
      p.tube("y", 0.06, 3.6, [-1.4, 3.2, 0], GREY).tube("y", 0.65, 0.12, [-1.4, 5, 0], WHITE).tube("y", 0.06, 3.6, [-1.4, -3.2, 0], GREY).tube("y", 0.65, 0.12, [-1.4, -5, 0], WHITE);
      return p.build();
    },
  },
  "James Webb Space Telescope": {
    halfSizeM: 10.6,
    body: () => {
      const p = new Parts();
      // Five layers of sunshield, each a little smaller than the one nearer the Sun.
      for (let i = 0; i < 5; i++) {
        const k = 1 - i * 0.03;
        const outline = [[10.6, 1.4], [3.5, 7.1], [-4.5, 7.1], [-10.6, 1.4], [-10.6, -1.4], [-4.5, -7.1], [3.5, -7.1], [10.6, -1.4]] as const;
        p.plate(outline.map(([x, z]) => [x * k, z * k] as const), 0.04, i * 0.32, i === 0 ? 0xe9dfe6 : SHIELD);
      }
      // On the sunlit side: the spacecraft itself, its solar panel and antenna.
      p.box([3, 1.4, 3], [-0.6, -1, 0], FOIL).box([5.6, 0.08, 2.2], [-6.6, -1.1, 0], BLUE_WING);
      // On the cold side: the tower, the instruments, the mirror's frame, 18 gold hexagons and the small mirror in front.
      p.box([1, 3, 1.4], [-0.9, 2.6, 0], DARK).box([2, 2.6, 2.6], [-1.9, 5.4, 0], 0x54585f).box([0.5, 5.4, 4.6], [-0.5, 5.6, 0], DARK);
      const pitch = 1.34;
      for (let q = -2; q <= 2; q++) {
        for (let r = Math.max(-2, -q - 2); r <= Math.min(2, -q + 2); r++) {
          if (q === 0 && r === 0) continue;
          const across = (pitch * Math.sqrt(3) * q) / 2;
          const up = pitch * (r + q / 2);
          p.hexagon(1.3, 0.08, [0.05 * (across * across + up * up) * 0.6, 5.6 + up, across], GOLD);
        }
      }
      p.tube("x", 0.37, 0.12, [7.1, 5.6, 0], GOLD);
      for (const [y, z] of [[8.7, 0], [3.6, 2.6], [3.6, -2.6]] as const) {
        p.beam(new THREE.Vector3(0.6, y, z), new THREE.Vector3(7.1, 5.6, 0), 0.05, DARK);
      }
      return p.build();
    },
  },
};

export interface CraftModel {
  /** In km; set its position every frame. */
  readonly group: THREE.Group;
  /**
   * Turns it. Unit vectors in scene axes: `toSun`; `up`, away from Earth's centre (for a telescope, away from
   * the Sun); `ahead`, along its path (for a telescope, where it looks).
   */
  turn(way: { toSun: THREE.Vector3; up: THREE.Vector3; ahead: THREE.Vector3 }): void;
  dispose(): void;
}

export const hasModel = (name: string): boolean => name in BLUEPRINTS;

/** Half the longest side of the model called `name` (see hasModel). */
export const modelHalfSizeKm = (name: string): number => (BLUEPRINTS[name]?.halfSizeM ?? 0) * KM_PER_M;

export function createCraftModel(name: string, sunlight: SunlightUniforms): CraftModel {
  const plan = BLUEPRINTS[name];
  if (!plan) throw new Error(`No model of ${name}`);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  applySunlight(material, sunlight, { uniforms: {}, declarations: "", code: `reflectedLight.indirectDiffuse += diffuseColor.rgb * ${FILL.toFixed(3)};` });
  const group = new THREE.Group();
  group.name = name;
  group.scale.setScalar(KM_PER_M);
  group.visible = false;
  const body = new THREE.Mesh(plan.body(), material);
  group.add(body);
  const wings = plan.wings && new THREE.Mesh(plan.wings(), material);
  if (wings) {
    if (name === "International Space Station") wings.position.set(2, 5, 0);
    group.add(wings);
  }
  const x = new THREE.Vector3();
  const y = new THREE.Vector3();
  const z = new THREE.Vector3();
  const m = new THREE.Matrix4();
  return {
    group,
    turn({ toSun, up, ahead }) {
      if (name === "Hubble Space Telescope") {
        // Its real aim isn't known here: panels to the Sun, looking at right angles to it, along the ecliptic.
        y.copy(toSun);
        x.set(0, 1, 0).cross(y);
      } else {
        y.copy(up);
        x.copy(ahead);
      }
      x.addScaledVector(y, -x.dot(y)).normalize();
      z.crossVectors(x, y);
      group.quaternion.setFromRotationMatrix(m.makeBasis(x, y, z));
      if (wings) wings.rotation.z = Math.atan2(-toSun.dot(x), toSun.dot(y));
    },
    dispose() {
      group.removeFromParent();
      body.geometry.dispose();
      wings?.geometry.dispose();
      material.dispose();
    },
  };
}
