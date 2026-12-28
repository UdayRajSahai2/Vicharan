import * as THREE from "three";
import { sunsetPatch } from "./earth-sky";
import { applySunlight, type SunlightUniforms } from "./sunlight";
import { loadTextures } from "./textures";

/**
 * URLs of Earth's maps. All are equirectangular, north up, longitude 0° in the centre and −180°
 * at the left edge, matching three.js SphereGeometry's UVs once the mesh is oriented by
 * `earthAxesScene`.
 */
export interface EarthMapUrls {
  /** Surface colour (sRGB). */
  day: string;
  /** City lights (sRGB), drawn only on the night side. */
  night: string;
  /** Cloud cover, grey = opacity. */
  clouds: string;
  /** Roughness, grey = roughness (green channel is read). */
  roughness: string;
}

/** Cloud layer height above the mean radius. Stylised: real cloud tops range from about 1 to 12 km. */
const CLOUD_ALTITUDE_KM = 8;

/**
 * Half-width of the twilight band where city lights fade in, as the cosine of the Sun's angle
 * from the zenith (±0.1 ≈ ±6° of Sun elevation, roughly civil twilight). Stylised.
 */
const TWILIGHT_HALF_WIDTH = 0.1;

/** Changes a mesh's material once the graphics card has the changed version ready (explorer.ts). */
export type Dress = (mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, change: (material: THREE.MeshStandardMaterial) => void) => Promise<void>;
/** Adds an object to its parent once the graphics card is ready to draw it (explorer.ts). */
export type AddReady = (parent: THREE.Object3D, object: THREE.Object3D) => Promise<void>;

export interface EarthLook {
  /** Direction from Earth to the Sun in view space; set every frame after the camera moves. */
  readonly sunDirView: THREE.Vector3;
  /** Loads every map; applies the ones that load. Resolves with the names of any that failed. */
  load(urls: EarthMapUrls, dress: Dress, addReady: AddReady): Promise<(keyof EarthMapUrls)[]>;
  dispose(): void;
}

/**
 * Dresses Earth's mesh (unit sphere scaled to `radiusKm`) with its maps. The cloud shell is a child
 * of the mesh, so it follows Earth's position and rotation.
 */
export function createEarthLook(
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>,
  geometry: THREE.BufferGeometry,
  radiusKm: number,
  sunlight: SunlightUniforms,
): EarthLook {
  const { material } = mesh;
  const sunDir = { value: new THREE.Vector3(1, 0, 0) };
  const textures: THREE.Texture[] = [];
  let clouds: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial> | null = null;
  let disposed = false;

  // City lights only where the Sun is down. Injected after the emissive map is sampled;
  // `normal` is the view-space surface normal at that point in the r187 physical shader.
  // https://threejs.org/docs/pages/Material.html#onBeforeCompile
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDirView = sunDir;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uSunDirView;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\n" +
          `totalEmissiveRadiance *= smoothstep( ${TWILIGHT_HALF_WIDTH.toFixed(3)}, ${(-TWILIGHT_HALF_WIDTH).toFixed(3)}, dot( normal, uSunDirView ) );`,
      );
  };

  applySunlight(material, sunlight, sunsetPatch(radiusKm));

  async function load(urls: EarthMapUrls, dress: Dress, addReady: AddReady) {
    const { loaded, failed } = await loadTextures(urls);
    textures.push(...Object.values(loaded));
    if (disposed) {
      for (const t of textures) t.dispose();
      return failed;
    }

    // Colour textures are sRGB; data textures (roughness, cloud opacity) stay linear
    // (three.js manual, "Color management").
    if (loaded.day) loaded.day.colorSpace = THREE.SRGBColorSpace;
    if (loaded.night) loaded.night.colorSpace = THREE.SRGBColorSpace;
    await dress(mesh, (m) => {
      if (loaded.day) {
        m.map = loaded.day;
        m.color.set(0xffffff); // the map carries the colour; white leaves it unchanged
      }
      if (loaded.night) {
        m.emissiveMap = loaded.night;
        m.emissive.set(0xffffff);
      }
      if (loaded.roughness) {
        m.roughnessMap = loaded.roughness;
        m.roughness = 1; // the map holds the final value
      }
    });

    if (loaded.clouds && !disposed) {
      // Lambert: clouds have no shine, and it costs the graphics card much less than the ground's material.
      const cloudMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, alphaMap: loaded.clouds, transparent: true, depthWrite: false });
      applySunlight(cloudMaterial, sunlight, sunsetPatch(radiusKm));
      clouds = new THREE.Mesh(geometry, cloudMaterial);
      clouds.scale.setScalar((radiusKm + CLOUD_ALTITUDE_KM) / radiusKm);
      await addReady(mesh, clouds);
    }
    return failed;
  }

  return {
    sunDirView: sunDir.value,
    load,
    dispose() {
      disposed = true;
      for (const t of textures) t.dispose();
      if (clouds) {
        clouds.removeFromParent();
        clouds.material.dispose();
      }
    },
  };
}
