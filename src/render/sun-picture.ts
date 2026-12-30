import * as THREE from "three";
import { applySunSurface } from "./sun-surface";

/** Just above the Sun's surface, so it draws over the fixed map. 0.1% of the radius is about 700 km. */
const SHELL_SCALE = 1.001;

/**
 * A shell carrying a real picture of the Sun (scripts/fetch-live-sun.ts): grey = brightness,
 * alpha = where the picture covers. It is in the Sun's body frame, so adding it as a child of the
 * Sun's oriented mesh turns it with the Sun.
 */
export function createSunPicture(
  texture: THREE.Texture,
  geometry: THREE.BufferGeometry,
  sunRadiusKm: number,
  magnify: { value: number },
): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
  });
  applySunSurface(material, sunRadiusKm, false, magnify); // the same tint and edge darkening as the fixed map, so they blend
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.setScalar(SHELL_SCALE);
  return mesh;
}
