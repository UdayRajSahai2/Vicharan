import * as THREE from "three";

/** What the maps in public/data need besides being wrapped on: where they start, their tint and their gaps. */
export interface MapSpec {
  /** Longitude at the map's centre, degrees: most maps have 0 there, some 180. */
  centreLonDeg: 0 | 180;
  /**
   * For grey mosaics: tint, sRGB hex. Stylised, chosen to resemble the moon's colour in NASA's
   * colour-composite photographs; the light and dark pattern is measured.
   */
  tint?: number;
  /** Linear grey shown where the map is black because no spacecraft photographed it well. */
  gapGrey?: number;
  /** Share of the map's colour kept, where it was printed far stronger than the eye would see it. */
  colourKept?: number;
  /**
   * Brighter or darker than printed: the mosaics are stretched for detail, not for true brightness. Stylised, set by
   * eye so that Saturn's icy moons shine, Enceladus most of all, and Phobos is dark as coal, as measured.
   */
  gain?: number;
}

export const MAP_SPECS: Readonly<Record<string, MapSpec>> = {
  Io: { centreLonDeg: 0 },
  Europa: { centreLonDeg: 180, tint: 0xfff0dc, gapGrey: 0.36 },
  Ganymede: { centreLonDeg: 0, tint: 0xf3e6d6, gapGrey: 0.2 },
  Callisto: { centreLonDeg: 0, tint: 0xf5dfc4, gapGrey: 0.05 },
  Pluto: { centreLonDeg: 180, tint: 0xffe4c8, gapGrey: 0.3 },
  Phobos: { centreLonDeg: 0, tint: 0xd9c8b8, gain: 0.4 },
  Mimas: { centreLonDeg: 0, gain: 1.9 },
  Enceladus: { centreLonDeg: 0, tint: 0xf6fbff, gain: 3.2 },
  Tethys: { centreLonDeg: 0, gain: 2 },
  Dione: { centreLonDeg: 0, gain: 1.7 },
  Rhea: { centreLonDeg: 0, tint: 0xfaf4ec, gain: 1.8 },
  Iapetus: { centreLonDeg: 0, tint: 0xf7ead9 },
  Triton: { centreLonDeg: 0, gapGrey: 0.42, colourKept: 0.35 },
  Charon: { centreLonDeg: 180, tint: 0xf3ebe2, gapGrey: 0.2 },
};

/** Applies a body's MapSpec to its material and freshly loaded map. */
export function applyMapSpec(material: THREE.MeshStandardMaterial, map: THREE.Texture, spec: MapSpec): void {
  if (spec.centreLonDeg === 180) {
    map.wrapS = THREE.RepeatWrapping;
    map.offset.x = 0.5;
  }
  if (spec.tint !== undefined) material.color.set(spec.tint);
  if (spec.gain !== undefined) material.color.multiplyScalar(spec.gain);
  const { gapGrey: gap, colourKept } = spec;
  if (gap === undefined && colourKept === undefined) return;
  const before = material.onBeforeCompile;
  const keyBefore = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    // Blend, not a hard edge: JPEG leaves the black areas slightly noisy.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      ${colourKept === undefined ? "" : `diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) ), diffuseColor.rgb, ${colourKept.toFixed(3)} );`}
      ${gap === undefined ? "" : `diffuseColor.rgb = mix( diffuse * ${gap.toFixed(3)}, diffuseColor.rgb, smoothstep( 0.0015, 0.006, sampledDiffuseColor.g ) );`}`,
    );
  };
  material.customProgramCacheKey = () => `${keyBefore}:gap${gap}:${colourKept}`;
}

/** Slopes in moon-relief.png are stored this many times too steep, for precision (scripts/make-moon-relief.ts). */
const MOON_SLOPE_GAIN = 3;

/** Lights the Moon by its measured slopes. */
export function applyMoonRelief(material: THREE.MeshStandardMaterial, relief: THREE.Texture): void {
  material.normalMap = relief; // data, not colour: stays linear
  material.normalScale.setScalar(1 / MOON_SLOPE_GAIN);
}
