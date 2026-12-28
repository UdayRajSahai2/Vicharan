import * as THREE from "three";
import { raDecToSceneUnit, type Vec3 } from "../sky/frames";
import { colourAt, type ColourTable } from "../sky/blackbody";
import { colourTemperatureK, STAR_STRIDE, type StarCatalogue } from "../sky/star-catalogue";

/**
 * Star colours are really very pale, too pale to tell the classes apart in a dot a few pixels wide.
 * Raising each linear channel to this power deepens them and keeps their order. Stylised.
 */
const COLOUR_DEPTH = 2.2;

/**
 * A star's display colour (linear sRGB, brightest channel 1) into `out`: the blackbody colour of its
 * temperature within its spectral class (colourTemperatureK), deepened by COLOUR_DEPTH; else white.
 */
export function starColour(table: ColourTable, tempK: number, classCode: number, out: [number, number, number]) {
  const t = colourTemperatureK(tempK, classCode);
  if (t === undefined) {
    out[0] = out[1] = out[2] = 1;
    return out;
  }
  colourAt(table, t, out);
  for (let c = 0; c < 3; c++) out[c] = out[c]! ** COLOUR_DEPTH;
  return out;
}

/** CSS colour (sRGB hex) of a spectral class's typical temperature, for the legend. */
export function classSwatchCss(table: ColourTable, classCode: number): string {
  const rgb = starColour(table, 0, classCode, [0, 0, 0]);
  return `#${new THREE.Color().setRGB(rgb[0], rgb[1], rgb[2], THREE.LinearSRGBColorSpace).getHexString()}`;
}

/**
 * Stars sit on a sphere this far from the ship: inside the camera's far plane, beyond Voyager 1.
 * They are directions only (no parallax), so the ship's position does not move them.
 */
const STAR_SPHERE_KM = 1e11;

/**
 * A star's light follows Pogson's law: each magnitude is a factor of 10^0.4 (about 2.5) in brightness.
 * A screen can't show the 1,600-fold range to magnitude 6.5, so the range is compressed (the light is
 * raised to this power) and shared between a dot's size and its brightness. Stylised.
 */
const COMPRESSION = 0.42;
/** Dot size, CSS px, of a magnitude 0 star and the smallest dot. */
const SIZE_AT_MAG0_PX = 10;
const MIN_SIZE_PX = 2.4;
const MAX_SIZE_PX = 18;

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 starColor;
attribute vec2 starLook;
uniform float uPixelRatio;
varying vec3 vColor;
void main() {
  vColor = starColor * starLook.y;
  vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = starLook.x * uPixelRatio;
  #include <logdepthbuf_vertex>
}
`;

// A round dot with a tight, slightly whitened core and a soft coloured skirt, like a star on a camera sensor.
// No twinkling: that is Earth's air, and there is none out here.
const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vColor;
void main() {
  #include <logdepthbuf_fragment>
  float r = length( gl_PointCoord - 0.5 ) * 2.0;
  if ( r >= 1.0 ) discard;
  float core = exp( -r * r * 14.0 );
  float skirt = exp( -r * r * 4.0 ) * ( 1.0 - r );
  gl_FragColor = vec4( vColor * ( core + 0.6 * skirt ) + core * core * core * 0.2 * vColor.g, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** Builds the star field, one draw call. Positions are ship-relative directions, so it stays at the origin. */
export function createStarField(catalogue: StarCatalogue, pixelRatio: number): THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const dir: Vec3 = [0, 0, 0];
  const rgb: [number, number, number] = [0, 0, 0];
  const s = catalogue.stars;
  const n = catalogue.count;
  const positions = new Float32Array(n * 3);
  const colors = new Float32Array(n * 3);
  const looks = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const o = i * STAR_STRIDE;
    raDecToSceneUnit(s[o]!, s[o + 1]!, dir);
    for (let k = 0; k < 3; k++) positions[i * 3 + k] = dir[k]! * STAR_SPHERE_KM;
    // Linear sRGB, the working colour space.
    starColour(catalogue.colours, s[o + 4]!, s[o + 3]!, rgb);
    colors.set(rgb, i * 3);
    const light = 10 ** (-0.4 * s[o + 2]! * COMPRESSION);
    const sizePx = SIZE_AT_MAG0_PX * Math.sqrt(light);
    looks[i * 2] = Math.min(Math.max(sizePx, MIN_SIZE_PX), MAX_SIZE_PX);
    // Below the smallest dot, the rest of the dimming is in brightness.
    looks[i * 2 + 1] = Math.min(1, (sizePx / MIN_SIZE_PX) ** 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("starColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("starLook", new THREE.BufferAttribute(looks, 2));
  const material = new THREE.ShaderMaterial({
    uniforms: { uPixelRatio: { value: pixelRatio } },
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.name = "stars";
  points.renderOrder = -1; // behind everything see-through (rings, clouds, air)
  return points;
}

export type StarField = ReturnType<typeof createStarField>;

export function disposeStarField(stars: StarField): void {
  stars.geometry.dispose();
  stars.material.dispose();
  stars.removeFromParent();
}
