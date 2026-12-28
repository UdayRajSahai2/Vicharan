import * as THREE from "three";

/**
 * A thin glowing haze around a planet: brightest at the limb, fading outwards, and only on the
 * day side. Stylised: the haze height, colour and strength are chosen to read on screen, not
 * computed from scattering (docs/known-limits.md, "Atmospheres").
 */
export interface AtmosphereSpec {
  /**
   * Height over which the haze outside the limb fades by a factor of e, km. Roughly the height of
   * the visible haze layer, several times the true scale height (cited per body by the caller).
   */
  hazeHeightKm: number;
  /** Haze colour, sRGB hex. */
  color: number;
  /** Brightness at the limb, 0 to 1. */
  strength: number;
}

/**
 * The planets with a stylised haze, by name as in BODIES (Earth's air is computed: earth-sky.ts). For comparison, the true scale heights
 * (NASA NSSDC planetary fact sheets) are Venus 15.9 km and Mars 11.1 km; the
 * visible haze reaches several scale heights (Venus's haze tops near 70 to
 * 90 km, Mars's dust haze), and a thinner layer would be under a pixel in most views.
 */
export const ATMOSPHERES: Readonly<Record<string, AtmosphereSpec>> = {
  Venus: { hazeHeightKm: 40, color: 0xf2e3b8, strength: 0.3 },
  Mars: { hazeHeightKm: 20, color: 0xe2b58f, strength: 0.25 },
  // The detached haze layer, about 500 km up (Porco et al. 2005, Nature 434): why Titan's edge looks blue and soft.
  Titan: { hazeHeightKm: 110, color: 0x9db4e8, strength: 0.32 },
};

/** The shell reaches this many haze heights above the surface, where the haze is under 0.3%. */
const SHELL_HAZE_HEIGHTS = 6;
/** How sharply the haze over the disc rises towards the limb (exponent of b / R). */
const DISC_HAZE_EXPONENT = 24;

export interface Atmosphere {
  /** Direction from the planet to the Sun in view space; set every frame after the camera moves. */
  readonly sunDirView: THREE.Vector3;
  dispose(): void;
}

const vertexShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vNormalView;
varying vec3 vToCamera;
void main() {
  vNormalView = normalize( normalMatrix * normal );
  vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 );
  vToCamera = -mvPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <logdepthbuf_vertex>
}
`;

// For a point on the shell's front face with normal n, seen along v, the view ray passes the
// planet's centre at b = shellRadius × |n × v|. That gives the haze along the ray: rising towards
// the limb over the disc (b < R) and falling off as exp(−(b − R) / H) above it.
const fragmentShader = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor;
uniform float uStrength;
uniform vec3 uSunDirView;
uniform float uShellOverRadius;
uniform float uHazeOverRadius;
varying vec3 vNormalView;
varying vec3 vToCamera;
void main() {
  #include <logdepthbuf_fragment>
  vec3 n = normalize( vNormalView );
  vec3 v = normalize( vToCamera );
  float c = clamp( dot( n, v ), 0.0, 1.0 );
  float b = uShellOverRadius * sqrt( 1.0 - c * c );
  float haze = b < 1.0 ? pow( b, ${DISC_HAZE_EXPONENT.toFixed(1)} ) : exp( -( b - 1.0 ) / uHazeOverRadius );
  float day = smoothstep( -0.15, 0.25, dot( n, uSunDirView ) );
  gl_FragColor = vec4( uColor * ( uStrength * haze * day ), 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/**
 * Adds the haze shell as a child of `planet` (a unit sphere scaled to `radiusKm`), so it follows
 * the planet's position. The shell is drawn from outside only: from inside it (lower than
 * SHELL_HAZE_HEIGHTS × hazeHeightKm), there is no haze.
 */
export function createAtmosphere(
  planet: THREE.Mesh,
  geometry: THREE.BufferGeometry,
  radiusKm: number,
  spec: AtmosphereSpec,
): Atmosphere {
  const shellOverRadius = 1 + (SHELL_HAZE_HEIGHTS * spec.hazeHeightKm) / radiusKm;
  const sunDirView = new THREE.Vector3(1, 0, 0);
  // https://threejs.org/docs/pages/ShaderMaterial.html
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(spec.color) }, // converted to the linear working space
      uStrength: { value: spec.strength },
      uSunDirView: { value: sunDirView },
      uShellOverRadius: { value: shellOverRadius },
      uHazeOverRadius: { value: spec.hazeHeightKm / radiusKm },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shell = new THREE.Mesh(geometry, material);
  shell.scale.setScalar(shellOverRadius);
  // After the cloud layer, so the haze lies over the clouds.
  shell.renderOrder = 1;
  planet.add(shell);
  return {
    sunDirView,
    dispose() {
      shell.removeFromParent();
      material.dispose();
    },
  };
}
