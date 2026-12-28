import * as THREE from "three";
import { eqjToSceneAxes, type Vec3 } from "../sky/frames";

/**
 * The Milky Way sits on a sphere this far from the ship: behind the stars (100 billion km), inside
 * the camera's far plane (200 billion km). Like the stars it is directions only (no parallax).
 */
const SKY_SPHERE_KM = 1.5e11;

/**
 * The Milky Way's glow, drawn first and behind everything (scripts/make-milky-way.ts writes the map).
 * `texture`: plate carrée in J2000 RA/Dec, RA 0h in the centre increasing to the left, north up.
 * Positions are ship-relative directions, so the mesh stays at the origin like the star field.
 */
export function createMilkyWay(texture: THREE.Texture): THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> {
  const geometry = new THREE.SphereGeometry(SKY_SPHERE_KM, 96, 48);
  // SphereGeometry's u runs from local −x through +z (u = 0.25) to +x (u = 0.5). Mirroring it
  // (u → 1 − u) puts RA increasing to the left as seen from inside, as the map has it.
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));

  // With the mirror, local +x = RA 0h, +y = north celestial pole, +z = RA 18h (−EQJ y).
  const x: Vec3 = eqjToSceneAxes(1, 0, 0, [0, 0, 0]);
  const y: Vec3 = eqjToSceneAxes(0, 0, 1, [0, 0, 0]);
  const z: Vec3 = eqjToSceneAxes(0, -1, 0, [0, 0, 0]);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z));

  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: texture, side: THREE.BackSide, depthTest: false, depthWrite: false });
  // The map's darkest levels are mostly rounding noise; a soft toe keeps empty sky black (stylised).
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb *= diffuseColor.rgb / ( diffuseColor.rgb + vec3( 0.035 ) ) * 1.25;")
      // Drawn first, so it needs no depth; working that out per pixel costs a quarter of its time.
      .replace("#include <logdepthbuf_fragment>", "");
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.quaternion.setFromRotationMatrix(basis);
  mesh.renderOrder = -3; // before the stars and bodies, which draw over it
  mesh.frustumCulled = false;
  mesh.name = "milky-way";
  return mesh;
}
