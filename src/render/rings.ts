import * as THREE from "three";
import { SUNLIGHT_GLSL, type SunlightUniforms } from "./sunlight";

/**
 * Radii (km from Saturn's centre) at the left and right edges of Solar System Scope's ring map.
 * Fitted to two sharp edges in the map: the B ring outer edge (117,507 km, pixel 1375.5) and the
 * A ring outer edge (136,780 km, pixel 1925.5), from NASA's Saturnian Rings Fact Sheet
 * (https://nssdc.gsfc.nasa.gov/planetary/factsheet/satringfact.html). The fit puts the C ring's
 * inner edge and the B ring's inner edge within about 1,000 km of the fact sheet.
 */
const MAP_INNER_KM = 69_300;
export const MAP_OUTER_KM = 141_100;
const SEGMENTS = 192;

/**
 * Overall brightness of the ring ice. Stylised: chosen so the B ring is about as bright as the
 * planet, as in photographs. How it varies with angle and thickness is computed.
 */
const RING_BRIGHTNESS = 6;
/**
 * Light left on the rings inside Saturn's shadow, as a share of sunlight. Stylised, like the faint fill
 * light on every night side: without it the rings seem to be cut off where the shadow falls.
 */
const RING_FILL = 0.015;

/** Uniforms shared by the rings and by the shadow they cast on Saturn. View space, km. */
export interface RingUniforms {
  uRingMap: THREE.IUniform<THREE.Texture | null>;
  uRingInnerKm: THREE.IUniform<number>;
  uRingOuterKm: THREE.IUniform<number>;
  uPlanetView: THREE.IUniform<THREE.Vector3>;
  /** Saturn's north pole, unit vector, view space. */
  uPoleView: THREE.IUniform<THREE.Vector3>;
  uEquatorialKm: THREE.IUniform<number>;
  uFlattening: THREE.IUniform<number>;
  [name: string]: THREE.IUniform;
}

export function createRingUniforms(equatorialKm: number, polarKm: number): RingUniforms {
  return {
    uRingMap: { value: null },
    uRingInnerKm: { value: MAP_INNER_KM },
    uRingOuterKm: { value: MAP_OUTER_KM },
    uPlanetView: { value: new THREE.Vector3() },
    uPoleView: { value: new THREE.Vector3(0, 1, 0) },
    uEquatorialKm: { value: equatorialKm },
    uFlattening: { value: equatorialKm / polarKm },
  };
}

const RING_DECLARATIONS = /* glsl */ `
uniform sampler2D uRingMap;
uniform float uRingInnerKm;
uniform float uRingOuterKm;
uniform vec3 uPlanetView;
uniform vec3 uPoleView;
uniform float uEquatorialKm;
uniform float uFlattening;

// Colour and optical depth at a distance from Saturn's centre. The map's opacity is read as the
// share of light a ring stops when seen face-on: opacity = 1 - exp( -depth ).
vec4 ringAt( float radiusKm ) {
  float u = ( radiusKm - uRingInnerKm ) / ( uRingOuterKm - uRingInnerKm );
  // Read before leaving: a pixel beside one that skipped the read gets a blurred copy of the map (a bright line).
  vec4 t = texture2D( uRingMap, vec2( u, 0.5 ) );
  if ( u <= 0.0 || u >= 1.0 ) return vec4( 0.0 );
  // The map's clear pixels are stored white, and smoothing mixes them into the edges; real ring colours stay below this.
  t.rgb = min( t.rgb, vec3( 0.3 * t.a ) );
  // Where the map is nearly clear its colour is a bluish leftover; use a neutral ice grey there.
  vec3 ice = dot( t.rgb, vec3( 0.2126, 0.7152, 0.0722 ) ) * vec3( 1.06, 1.0, 0.9 );
  return vec4( mix( ice, t.rgb, smoothstep( 0.35, 0.8, t.a ) ), -log( 1.0 - min( t.a, 0.985 ) ) );
}
`;

/**
 * For applySunlight on Saturn: the shadow the rings cast on the planet, thinner where they are thinner.
 * Its night side also darkens towards the edge, so it reads as a ball, not a flat disc (stylised).
 */
export function ringShadowPatch(uniforms: RingUniforms) {
  return {
    uniforms,
    declarations: RING_DECLARATIONS,
    code: /* glsl */ `
      vec3 toSunDir = normalize( uSunView - pointView );
      float climb = dot( toSunDir, uPoleView );
      float toPlane = dot( uPlanetView - pointView, uPoleView ) / ( abs( climb ) < 1e-4 ? 1e-4 : climb );
      float depth = ringAt( length( pointView + toSunDir * toPlane - uPlanetView ) ).a;
      if ( toPlane > 0.0 ) sunLeft *= exp( -depth / max( abs( climb ), 0.01 ) );
      irradiance *= 1.5 * max( dot( normal, normalize( vViewPosition ) ), 0.0 );`,
  };
}

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vPointView;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
  vPointView = mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

// A thin layer of separate ice pieces, not a solid sheet. Light scattered once in a layer of
// optical depth t, for a sun at sine-of-height m0 and a viewer at m (Chandrasekhar 1960,
// "Radiative Transfer", sec. 47): on the sunlit side  m0 / (m + m0) · (1 − e^(−t(1/m + 1/m0)));
// through to the other side  m0 / (m − m0) · (e^(−t/m) − e^(−t/m0)).
// This is why the rings stay bright under a low Sun, and why the thin rings glow from behind.
const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
${SUNLIGHT_GLSL}
${RING_DECLARATIONS}
varying vec3 vPointView;
void main() {
  #include <logdepthbuf_fragment>
  vec4 ring = ringAt( length( vPointView - uPlanetView ) );
  if ( ring.a < 0.003 ) discard;
  vec3 toSunDir = normalize( uSunView - vPointView );
  vec3 toShip = normalize( -vPointView );
  float sunSide = dot( toSunDir, uPoleView );
  float shipSide = dot( toShip, uPoleView );
  float m0 = max( abs( sunSide ), 0.004 );
  float m = max( abs( shipSide ), 0.004 );
  float t = ring.a;
  float light;
  if ( sunSide * shipSide > 0.0 ) {
    light = m0 / ( m + m0 ) * ( 1.0 - exp( -t * ( 1.0 / m + 1.0 / m0 ) ) );
  } else {
    float gap = m - m0;
    light = abs( gap ) < 0.002 ? t / m * exp( -t / m ) : m0 / gap * ( exp( -t / m ) - exp( -t / m0 ) );
  }
  // Saturn's shadow: stretch space along the pole until Saturn is a ball, then see how close the
  // line to the Sun passes to its centre.
  vec3 p = vPointView - uPlanetView;
  p += uPoleView * dot( p, uPoleView ) * ( uFlattening - 1.0 );
  vec3 s = normalize( toSunDir + uPoleView * sunSide * ( uFlattening - 1.0 ) );
  float ahead = -dot( p, s );
  float miss = length( p + s * ahead );
  float lit = ahead > 0.0 ? smoothstep( uEquatorialKm - 250.0, uEquatorialKm + 250.0, miss ) : 1.0;
  float opacity = 1.0 - exp( -t / m );
  gl_FragColor = vec4( ring.rgb * ( light * ${RING_BRIGHTNESS.toFixed(2)} * mix( ${RING_FILL}, 1.0, lit * sunVisible( vPointView ) ) ), opacity );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Saturn's rings, in units of Saturn's equatorial radius (local +y = north), so adding them as a child
 * of Saturn's oriented mesh puts them in Saturn's equator plane.
 */
export function createSaturnRings(
  uniforms: RingUniforms,
  sunlight: SunlightUniforms,
): THREE.Mesh<THREE.RingGeometry, THREE.ShaderMaterial> {
  const equatorialKm = uniforms.uEquatorialKm.value;
  const geometry = new THREE.RingGeometry(MAP_INNER_KM / equatorialKm, MAP_OUTER_KM / equatorialKm, SEGMENTS, 1);
  geometry.rotateX(-Math.PI / 2); // from the XY plane into XZ, Saturn's equator
  const material = new THREE.ShaderMaterial({
    uniforms: { ...uniforms, ...sunlight },
    vertexShader,
    fragmentShader,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    // The shader's colour is light already scattered to the ship, so it is added, not blended by opacity.
    premultipliedAlpha: true,
  });
  return new THREE.Mesh(geometry, material);
}
