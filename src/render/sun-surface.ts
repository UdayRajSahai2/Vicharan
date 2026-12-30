import * as THREE from "three";

/**
 * The Sun as a camera with a dark filter sees it: white, dimmer and warmer towards the edge. The edge
 * darkening is real: I(m) / I(1) = 1 − u (1 − m), m = cosine of the angle from the vertical, with a
 * larger u in blue than in red. Linear coefficients u for 700, 550 and 450 nm, rounded from the solar
 * limb-darkening table in Cox (ed., 2000), "Allen's Astrophysical Quantities", 4th ed.
 */
const LIMB_DARKENING = [0.49, 0.64, 0.8] as const;
/** The filter's tint and exposure at disc centre, linear RGB. Stylised: the Sun is white in space. */
const FILTER_TINT = [1.3, 0.92, 0.42] as const;
/**
 * The filter comes on as the ship gets close: below the first angular radius (rad) the Sun is plain
 * white glare, as to the eye; above the second the surface shows. Stylised.
 */
const FILTER_FROM_RAD = [0.03, 0.2] as const;
/** A telescope for the Sun has a dark filter, so magnifying brings it on sooner than coming close does. Stylised. */
const FILTER_MAGNIFY_POWER = 1.4;
/** How much of the fixed map's light and dark is kept: the real visible surface has low contrast. Stylised. */
const DETAIL = 0.22;
/** Mean linear luminance of 2k_sun.jpg, so the detail brightens and darkens around 1. */
const MAP_MEAN = 0.26;

const vec3Glsl = (v: readonly number[]) => `vec3( ${v.map((x) => x.toFixed(3)).join(", ")} )`;

/**
 * Gives a MeshBasicMaterial on the Sun its filter tint and edge darkening. `detail`: soften the map's contrast.
 * `magnify`: how many times a telescope enlarges the view, which brings the filter on (FILTER_MAGNIFY_POWER).
 */
export function applySunSurface(material: THREE.MeshBasicMaterial, sunRadiusKm: number, detail: boolean, magnify: { value: number }): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uMagnify = magnify;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSunNormal;\nvarying vec3 vSunView;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvSunNormal = normalMatrix * normal;\nvSunView = -mvPosition.xyz;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uMagnify;\nvarying vec3 vSunNormal;\nvarying vec3 vSunView;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        {
          float m = clamp( dot( normalize( vSunNormal ), normalize( vSunView ) ), 0.0, 1.0 );
          vec3 edge = 1.0 - ${vec3Glsl(LIMB_DARKENING)} * ( 1.0 - m );
          float grain = 1.0;
          #ifdef USE_MAP
            float lum = dot( sampledDiffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
            grain = ${detail ? `mix( 1.0, clamp( lum / ${MAP_MEAN.toFixed(2)}, 0.0, 2.2 ), ${DETAIL.toFixed(2)} )` : "lum * 1.6"};
          #endif
          float filtered = smoothstep( ${FILTER_FROM_RAD[0].toFixed(3)}, ${FILTER_FROM_RAD[1].toFixed(3)}, pow( uMagnify, ${FILTER_MAGNIFY_POWER.toFixed(1)} ) * ${sunRadiusKm.toFixed(1)} / length( vSunView ) );
          diffuseColor.rgb = mix( vec3( 1.0 ), ${vec3Glsl(FILTER_TINT)} * edge * grain, filtered );
        }`,
      );
  };
  material.customProgramCacheKey = () => `sun-surface:${detail}`;
}
