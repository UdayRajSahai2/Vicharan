import * as THREE from "three";

/**
 * Earth's air, computed: sunlight scattered once by air molecules (Rayleigh) and haze (Mie) along
 * each line of sight. The blue limb, the pale veil over the day side and the red of the day–night
 * line all come out of it. Not stylised, but simplified: single scattering, no ozone.
 *
 * Coefficients at sea level, per km, for red, green and blue (680, 550, 440 nm), and scale heights:
 * Hillaire (2020), "A Scalable and Production Ready Sky and Atmosphere Rendering Technique", table 1.
 */
const RAYLEIGH_PER_KM = [5.802e-3, 13.558e-3, 33.1e-3] as const;
const MIE_SCATTER_PER_KM = 3.996e-3;
const MIE_EXTINCTION_PER_KM = 8.396e-3;
const RAYLEIGH_HEIGHT_KM = 8;
const MIE_HEIGHT_KM = 1.2;
/** Top of the air that is drawn. Above it is under 0.06% of the air. */
const TOP_KM = 60;
/** Even samples along a line of sight that starts inside the air. */
const STEPS_INSIDE = 12;
/**
 * From outside, four samples to the ground, or four each way from the lowest point of a line past the edge, at
 * Gauss–Legendre points (NIST DLMF §3.5(v)), here from 0 to 1. Checked against 1,500 even samples: 5% off on average
 * to the ground and 11% at the edge, closer than 12 even samples (6% and 15%).
 */
const SAMPLE_AT = [0.0694318, 0.3300095, 0.6699905, 0.9305682];
const SAMPLE_SHARE = [0.1739274, 0.3260726, 0.3260726, 0.1739274];

/** The table of sunlight left after the air above a point: texels across (the Sun's height) and down (altitude). */
const TABLE_WIDTH = 128;
const TABLE_HEIGHT = 64;

const vec2Glsl = (x: number, y: number) => `vec2( ${x.toFixed(1)}, ${y.toFixed(1)} )`;
const vec3Glsl = (v: readonly number[]) => `vec3( ${v.map((x) => x.toExponential(4)).join(", ")} )`;

/**
 * `airTo( height, up )`: air crossed on the way to the Sun, as a multiple of what is straight
 * overhead at sea level ("air mass"), for a scale height `H`. Schüler (2012), "An Approximation to
 * the Chapman Grazing-Incidence Function", GPU Pro 3.
 */
const AIR_GLSL = /* glsl */ `
float chapman( float x, float up ) {
  float c = sqrt( 1.57079633 * x );
  if ( up >= 0.0 ) return c / ( ( c - 1.0 ) * up + 1.0 );
  float x0 = sqrt( max( 1.0 - up * up, 0.0 ) ) * x;
  float c0 = sqrt( 1.57079633 * x0 );
  return 2.0 * c0 * exp( min( x - x0, 60.0 ) ) - c / ( ( c - 1.0 ) * -up + 1.0 );
}
`;

/**
 * GLSL for applySunlight on Earth and its clouds: sunlight reddened by the air it crossed on the way
 * down, so the clouds along the day–night line turn orange as they really do. `normalView` is the
 * smooth surface normal.
 */
export function sunsetPatch(radiusKm: number) {
  return {
    uniforms: {},
    declarations: AIR_GLSL,
    code: /* glsl */ `
      float up = dot( normalize( vNormal ), normalize( uSunView - pointView ) );
      float air = min( chapman( ${(radiusKm / RAYLEIGH_HEIGHT_KM).toFixed(2)}, max( up, -0.06 ) ), 90.0 );
      sunLeft *= exp( -${vec3Glsl(RAYLEIGH_PER_KM.map((b) => b * RAYLEIGH_HEIGHT_KM))} * air );`,
  };
}

/** `chapman` above, for the table. */
function airMass(x: number, up: number): number {
  const c = Math.sqrt((Math.PI / 2) * x);
  if (up >= 0) return c / ((c - 1) * up + 1);
  const x0 = Math.sqrt(1 - up * up) * x;
  return 2 * Math.sqrt((Math.PI / 2) * x0) * Math.exp(Math.min(x - x0, 60)) - c / ((c - 1) * -up + 1);
}

/** Share of sunlight (red, green, blue) that reaches a point `heightKm` up where the Sun stands at `up` (the cosine of its angle from overhead). */
export function sunThroughAir(radiusKm: number, heightKm: number, up: number): [number, number, number] {
  const r = radiusKm + heightKm;
  const rayleighKm = RAYLEIGH_HEIGHT_KM * Math.exp(-heightKm / RAYLEIGH_HEIGHT_KM) * airMass(r / RAYLEIGH_HEIGHT_KM, up);
  const mieKm = MIE_HEIGHT_KM * Math.exp(-heightKm / MIE_HEIGHT_KM) * airMass(r / MIE_HEIGHT_KM, up);
  const [red, green, blue] = RAYLEIGH_PER_KM;
  const left = (rayleigh: number) => Math.exp(-rayleigh * rayleighKm - MIE_EXTINCTION_PER_KM * mieKm);
  return [left(red), left(green), left(blue)];
}

/** What a table texel stands for, from its place (0 to 1 each way): finest near the ground and near the horizon, where the light changes fastest. */
export function tablePlace(radiusKm: number, across: number, down: number): { heightKm: number; up: number } {
  const heightKm = down * down * TOP_KM;
  const horizon = -Math.sqrt(1 - (radiusKm / (radiusKm + heightKm)) ** 2);
  return { heightKm, up: horizon + across * across * (1 - horizon) };
}

/** `sunThroughAir` worked out once for every height and Sun angle, so the shader looks it up instead of computing it at each step. */
function createAirTable(radiusKm: number): THREE.DataTexture {
  const data = new Uint16Array(TABLE_WIDTH * TABLE_HEIGHT * 4);
  for (let j = 0; j < TABLE_HEIGHT; j++) {
    for (let i = 0; i < TABLE_WIDTH; i++) {
      const { heightKm, up } = tablePlace(radiusKm, i / (TABLE_WIDTH - 1), j / (TABLE_HEIGHT - 1));
      const at = (j * TABLE_WIDTH + i) * 4;
      sunThroughAir(radiusKm, heightKm, up).forEach((v, k) => (data[at + k] = THREE.DataUtils.toHalfFloat(v)));
    }
  }
  const table = new THREE.DataTexture(data, TABLE_WIDTH, TABLE_HEIGHT, THREE.RGBAFormat, THREE.HalfFloatType);
  table.minFilter = THREE.LinearFilter;
  table.magFilter = THREE.LinearFilter;
  table.needsUpdate = true;
  return table;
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

const TABLE_GLSL = /* glsl */ `
uniform sampler2D uAirTable;
// Cosine, from overhead, of the ground's edge as seen from r km from the centre.
float horizonFrom( float r ) {
  return -sqrt( max( 1.0 - R * R / ( r * r ), 0.0 ) );
}
// Light left after the air from a point out to space, towards a direction: tablePlace, the other way round.
vec3 throughAir( float height, float up, float horizon ) {
  vec2 place = vec2( sqrt( max( up - horizon, 0.0 ) / ( 1.0 - horizon ) ), sqrt( min( height / ${TOP_KM.toFixed(1)}, 1.0 ) ) );
  // At a fixed level: an ordinary lookup makes the card work out both sides of every branch around it.
  return textureLod( uAirTable, ( place * ${vec2Glsl(TABLE_WIDTH - 1, TABLE_HEIGHT - 1)} + 0.5 ) / ${vec2Glsl(TABLE_WIDTH, TABLE_HEIGHT)}, 0.0 ).rgb;
}
`;

/** Adds the light scattered at one point of a line of sight: `t` km along `d` from its point `nearest` Earth's centre. */
const SAMPLE_GLSL = /* glsl */ `
void addSample( vec3 nearest, vec3 d, float t, float stepKm, inout vec3 rayleigh, inout vec3 mie ) {
  vec3 x = nearest + d * t;
  float r = length( x );
  float up = dot( x, uSunDirView ) / r;
  float horizon = horizonFrom( r );
  float height = max( r - R, 0.0 );
  // Nothing in Earth's own shadow, where the Sun is below the ground's edge.
  vec3 through = step( horizon, up ) * stepKm * throughAir( height, up, horizon ) * throughAir( height, -t / r, horizon );
  rayleigh += through * exp( -height / ${RAYLEIGH_HEIGHT_KM.toFixed(1)} );
  mie += through * exp( -height / ${MIE_HEIGHT_KM.toFixed(1)} );
}
`;

/** From outside the air, the way back to the ship is looked up like the way to the Sun. Written out sample by sample: a loop over an array is slow on many cards. */
const SUM_OUTSIDE = /* glsl */ `
  vec3 rayleigh = vec3( 0.0 );
  vec3 mie = vec3( 0.0 );
  // Samples crowd together (squared) where the air is thickest: at the ground, or at the line's lowest point.
  if ( toGround ) {
    float len = end - start;
${SAMPLE_AT.map((s, i) => `    addSample( nearest, d, end - len * ${(s * s).toFixed(7)}, len * ${(2 * s * SAMPLE_SHARE[i]!).toFixed(7)}, rayleigh, mie );`).join("\n")}
  } else {
${SAMPLE_AT.flatMap((s, i) => ["-", ""].map((side) => `    addSample( nearest, d, ${side}end * ${(s * s).toFixed(7)}, end * ${(2 * s * SAMPLE_SHARE[i]!).toFixed(7)}, rayleigh, mie );`)).join("\n")}
  }
  vec3 kept;
  if ( toGround ) {
    kept = throughAir( 0.0, -end / R, 0.0 );
  } else {
    float lowest = sqrt( b2 );
    kept = throughAir( lowest - R, 0.0, horizonFrom( lowest ) );
    kept *= kept; // in and out again
  }
`;

const SUM_INSIDE = /* glsl */ `
  float share = 1.0 / ${STEPS_INSIDE.toFixed(1)};
  vec3 rayleigh = vec3( 0.0 );
  vec3 mie = vec3( 0.0 );
  float airR = 0.0;
  float airM = 0.0;
  for ( int i = 0; i < ${STEPS_INSIDE}; i ++ ) {
    // Towards the ground the samples crowd together where the air is thick; through the edge they are even.
    float s = ( float( i ) + 0.5 ) * share;
    float left = 1.0 - s;
    float t = toGround ? end - ( end - start ) * left * left : start + ( end - start ) * s;
    float stepKm = ( end - start ) * share * ( toGround ? 2.0 * left : 1.0 );
    vec3 x = nearest + d * t;
    float r = length( x );
    float height = max( r - R, 0.0 );
    float densityR = exp( -height / ${RAYLEIGH_HEIGHT_KM.toFixed(1)} );
    float densityM = exp( -height / ${MIE_HEIGHT_KM.toFixed(1)} );
    airR += densityR * stepKm;
    airM += densityM * stepKm;
    float up = dot( x, uSunDirView ) / r;
    float horizon = horizonFrom( r );
    if ( up < horizon ) continue; // in Earth's own shadow
    vec3 through = throughAir( height, up, horizon ) * exp( -${vec3Glsl(RAYLEIGH_PER_KM)} * airR - ${MIE_EXTINCTION_PER_KM.toExponential(4)} * airM );
    rayleigh += through * densityR * stepKm;
    mie += through * densityM * stepKm;
  }
  vec3 kept = exp( -${vec3Glsl(RAYLEIGH_PER_KM)} * airR - ${MIE_EXTINCTION_PER_KM.toExponential(4)} * airM );
`;

const fragmentShader = (radiusKm: number, sunIntensity: number, inside: boolean) => /* glsl */ `
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCentreView;
uniform vec3 uSunDirView;
varying vec3 vPointView;
const float R = ${radiusKm.toFixed(1)};
const float TOP = ${(radiusKm + TOP_KM).toFixed(1)};
${TABLE_GLSL}
${inside ? "" : SAMPLE_GLSL}
void main() {
  #include <logdepthbuf_fragment>
  vec3 d = normalize( vPointView );
  float along = dot( uCentreView, d );
  // Nearest point of the line of sight to Earth's centre, from the centre. Measuring from here
  // keeps metres of precision however far the ship is.
  vec3 nearest = d * along - uCentreView;
  float b2 = dot( nearest, nearest );
  if ( b2 >= TOP * TOP ) discard;
  float halfPath = sqrt( TOP * TOP - b2 );
  float start = max( -halfPath, -along );
  float end = halfPath;
  bool toGround = false;
  if ( b2 < R * R ) {
    float ground = -sqrt( R * R - b2 );
    if ( ground > -along ) {
      end = ground;
      toGround = true;
    }
  }
  if ( end <= start ) discard;
${inside ? SUM_INSIDE : SUM_OUTSIDE}
  float mu = dot( d, uSunDirView );
  float phaseR = 0.0596831 * ( 1.0 + mu * mu );
  // Henyey–Greenstein, g = 0.8 (Hillaire 2020).
  float phaseM = 0.0795775 * 0.36 / pow( 1.64 - 1.6 * mu, 1.5 );
  vec3 light = ${sunIntensity.toFixed(2)} * ( rayleigh * ${vec3Glsl(RAYLEIGH_PER_KM)} * phaseR + mie * ${MIE_SCATTER_PER_KM.toExponential(4)} * phaseM );
  gl_FragColor = vec4( light, 1.0 - dot( kept, vec3( 1.0 / 3.0 ) ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export interface EarthSky {
  /** Call every frame with Earth's ship-relative position (km, scene axes) and the Sun's. */
  update(earth: THREE.Vector3, sun: THREE.Vector3, viewMatrix: THREE.Matrix4): void;
  /** Leaves the air out of this frame; call after `update`. */
  hide(): void;
  dispose(): void;
}

/** Adds the air as its own shell in `scene`. `sunIntensity`: the scene's sunlight, as for the ground. */
export function createEarthSky(scene: THREE.Scene, geometry: THREE.BufferGeometry, radiusKm: number, sunIntensity: number): EarthSky {
  const centreView = new THREE.Vector3();
  const sunDirView = new THREE.Vector3(1, 0, 0);
  const table = createAirTable(radiusKm);
  const uniforms = { uAirTable: { value: table }, uCentreView: { value: centreView }, uSunDirView: { value: sunDirView } };
  // The 96-segment sphere's faces dip 0.05% inside it, so the shell is drawn a little larger.
  const shellKm = (radiusKm + TOP_KM) * 1.001;
  const createShell = (fragment: string, params: THREE.ShaderMaterialParameters) => {
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: fragment,
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true, // colour is light already scattered to the ship
      ...params,
    });
    const shell = new THREE.Mesh(geometry, material);
    shell.scale.setScalar(shellKm);
    shell.renderOrder = 1; // after the clouds
    scene.add(shell);
    return shell;
  };
  // One shows at a time. From inside the air, the shell's far side is drawn; everything it could hide is beyond the air.
  const outside = createShell(fragmentShader(radiusKm, sunIntensity, false), {});
  const inside = createShell(fragmentShader(radiusKm, sunIntensity, true), { depthTest: false, side: THREE.BackSide });
  const shells = [outside, inside];
  return {
    hide() {
      for (const shell of shells) shell.visible = false;
    },
    update(earth, sun, viewMatrix) {
      const shown = earth.length() < shellKm ? inside : outside;
      for (const shell of shells) shell.visible = shell === shown;
      shown.position.copy(earth);
      centreView.copy(earth).applyMatrix4(viewMatrix);
      sunDirView.copy(sun).sub(earth).transformDirection(viewMatrix);
    },
    dispose() {
      table.dispose();
      for (const shell of shells) {
        shell.removeFromParent();
        shell.material.dispose();
      }
    },
  };
}
