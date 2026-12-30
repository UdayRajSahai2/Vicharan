import * as THREE from "three";

/**
 * Sunlight that other bodies can block: eclipses, moon shadows on a planet and planet shadows on
 * moons. For every lit point the share of the Sun's disc still visible is worked out from the real
 * positions and radii, so umbra and penumbra have their true size and place.
 */

/** The most bodies that can shade one body at once (Io: Jupiter and three other moons). */
export const MAX_OCCLUDERS = 4;

export interface SunlightUniforms {
  /** Sun's centre in view space, km (the ship is the origin). */
  uSunView: { value: THREE.Vector3 };
  uSunRadiusKm: { value: number };
  /** Each occluder: centre in view space, km, and radius, km (0 = unused). */
  uOccluders: { value: THREE.Vector4[] };
  /** Light bent into the shadow by the occluder's air, linear RGB (Earth on the Moon; else black). */
  uShadowGlow: { value: THREE.Color };
}

export function createSunlightUniforms(sunRadiusKm: number): SunlightUniforms {
  return {
    uSunView: { value: new THREE.Vector3(1, 0, 0) },
    uSunRadiusKm: { value: sunRadiusKm },
    uOccluders: { value: Array.from({ length: MAX_OCCLUDERS }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uShadowGlow: { value: new THREE.Color(0, 0, 0) },
  };
}

/** Uniforms and `sunVisible(pointView)`: the share of the Sun's disc seen from a point in view space. */
export const SUNLIGHT_GLSL = /* glsl */ `
uniform vec3 uSunView;
uniform float uSunRadiusKm;
uniform vec4 uOccluders[ ${MAX_OCCLUDERS} ];
uniform vec3 uShadowGlow;

// Share of a disc of radius 1 left uncovered by a disc of radius r whose centre is d away.
float discLeft( float r, float d ) {
  if ( d >= 1.0 + r ) return 1.0;
  if ( r >= 1.0 && d <= r - 1.0 ) return 0.0;
  if ( r < 1.0 && d <= 1.0 - r ) return 1.0 - r * r;
  if ( r > 20.0 ) {
    // The edge of a much larger disc is nearly straight; the exact formula loses precision here.
    float x = clamp( d - r, -1.0, 1.0 );
    return 0.5 + ( x * sqrt( 1.0 - x * x ) + asin( x ) ) / 3.14159265;
  }
  // Area shared by two circles.
  float a = acos( clamp( ( d * d + 1.0 - r * r ) / ( 2.0 * d ), -1.0, 1.0 ) );
  float b = acos( clamp( ( d * d + r * r - 1.0 ) / ( 2.0 * d * r ), -1.0, 1.0 ) );
  float k = sqrt( max( ( 1.0 + r - d ) * ( d + r - 1.0 ) * ( d - r + 1.0 ) * ( d + r + 1.0 ), 0.0 ) );
  return 1.0 - ( a + r * r * b - 0.5 * k ) / 3.14159265;
}

float sunVisible( vec3 pointView ) {
  vec3 toSun = uSunView - pointView;
  float sunDist = length( toSun );
  vec3 s = toSun / sunDist;
  float sunAngle = uSunRadiusKm / sunDist;
  float left = 1.0;
  for ( int i = 0; i < ${MAX_OCCLUDERS}; i ++ ) {
    float radius = uOccluders[ i ].w;
    if ( radius <= 0.0 ) break; // used ones come first
    vec3 toBody = uOccluders[ i ].xyz - pointView;
    float dist = length( toBody );
    vec3 o = toBody / dist;
    if ( dot( o, s ) <= 0.0 || dist >= sunDist ) continue;
    float sinApart = length( cross( s, o ) );
    // Clear of the Sun: sin( a + b ) <= sin( a ) + b, so this never skips one that touches it.
    if ( sinApart >= radius / dist + sunAngle ) continue;
    float apart = asin( min( sinApart, 1.0 ) );
    left *= discLeft( asin( clamp( radius / dist, 0.0, 1.0 ) ) / sunAngle, apart / sunAngle );
  }
  return left;
}
`;

/**
 * Makes a lit material obey `sunVisible`. `extra` may add declarations and further GLSL that scales
 * `sunLeft` (a vec3) before it is applied. https://threejs.org/docs/pages/Material.html#onBeforeCompile
 */
export function applySunlight(
  material: THREE.MeshStandardMaterial | THREE.MeshLambertMaterial,
  uniforms: SunlightUniforms,
  extra?: { uniforms: Record<string, THREE.IUniform>; declarations: string; code: string },
): void {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms, extra?.uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${SUNLIGHT_GLSL}\n${extra?.declarations ?? ""}`)
      // Right after the Sun (the only direct light) is added, before the faint ambient light.
      .replace(
        "#include <lights_fragment_begin>",
        `#include <lights_fragment_begin>
        {
          vec3 pointView = -vViewPosition;
          float visible = sunVisible( pointView );
          vec3 sunLeft = vec3( visible );
          #ifdef USE_NORMALMAP
          {
            // A pixel on the edge of the disc is worked out just past it, where slopes would catch sunlight from behind: dots of light around a new Moon.
            vec3 toEye = normalize( vViewPosition );
            vec3 ground = normalize( nonPerturbedNormal - toEye * min( dot( nonPerturbedNormal, toEye ), 0.0 ) );
            sunLeft *= smoothstep( -0.02, 0.01, dot( ground, normalize( uSunView - pointView ) ) );
          }
          #endif
          ${extra?.code ?? ""}
          vec3 glow = reflectedLight.directDiffuse * uShadowGlow * ( 1.0 - visible );
          reflectedLight.directDiffuse = reflectedLight.directDiffuse * sunLeft + glow;
          reflectedLight.directSpecular *= sunLeft;
        }`,
      );
  };
  // Materials with different patches must not share a compiled program.
  const key = `sunlight:${extra?.code.length ?? 0}:${before.toString().length}`;
  material.customProgramCacheKey = () => key;
}
