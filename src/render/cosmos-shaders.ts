/** Shaders for "How big?" (cosmos.ts). Every object is placed by `place`, in units of the camera's distance from what it looks at. */

/** `uShift` moves the picture aside for the words. Nothing uses depth: things are drawn back to front, so z is pinned inside the clip range. */
const PLACE = /* glsl */ `
uniform vec2 uShift;
vec4 place( vec3 p ) {
  vec4 c = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
  c.xy += uShift * c.w;
  c.z = 0.0;
  return c;
}
`;
const OUT = /* glsl */ `
#include <colorspace_fragment>
`;

export const surfaceVertex = /* glsl */ `
${PLACE}
varying vec2 vUv;
varying vec3 vAt;
void main() {
  vUv = uv;
  vAt = position;
  gl_Position = place( position );
}
`;

/** A photograph of the ground, soft at its edges so it melts into the wider one under it. */
export const groundFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
uniform float uFill;
uniform vec3 uGain;
uniform float uEdge;
varying vec2 vUv;
void main() {
  vec3 c = texture2D( uMap, vUv ).rgb;
  // Landsat's yearly picture has black specks where every pass was in shadow: they take the colour around them.
  float hole = uFill * ( 1.0 - smoothstep( 0.004, 0.02, max( c.r, max( c.g, c.b ) ) ) );
  if ( hole > 0.0 ) c = mix( c, textureLod( uMap, vUv, 4.5 ).rgb, hole );
  vec2 e = smoothstep( 0.0, uEdge, vUv ) * smoothstep( 0.0, uEdge, 1.0 - vUv );
  gl_FragColor = vec4( c * uGain, uAlpha * e.x * e.y );
  ${OUT}
}
`;

export const earthFragment = /* glsl */ `
uniform sampler2D uDay;
uniform sampler2D uNight;
uniform sampler2D uClouds;
uniform float uCloudy;
uniform vec3 uSun;
uniform vec3 uEye;
varying vec2 vUv;
varying vec3 vAt;
void main() {
  vec3 n = normalize( vAt );
  float up = dot( n, uSun );
  float light = smoothstep( -0.1, 0.35, up ) * ( 0.35 + 0.65 * max( up, 0.0 ) ) * 1.35;
  float cloud = texture2D( uClouds, vUv ).r * uCloudy;
  vec3 c = mix( texture2D( uDay, vUv ).rgb, vec3( 0.92 ), cloud ) * light;
  c += texture2D( uNight, vUv ).rgb * ( 1.0 - smoothstep( -0.18, 0.02, up ) ) * ( 1.0 - 0.7 * cloud ) * 1.4;
  float rim = pow( 1.0 - max( dot( n, normalize( uEye - vAt ) ), 0.0 ), 3.0 );
  c += vec3( 0.16, 0.38, 0.95 ) * rim * smoothstep( -0.15, 0.4, up ) * 0.9;
  gl_FragColor = vec4( c, 1.0 );
  ${OUT}
}
`;

/** The air's edge: brightness falls with how high above the ground the line of sight passes. */
export const airFragment = /* glsl */ `
uniform vec3 uSun;
uniform vec3 uEye;
varying vec3 vAt;
void main() {
  vec3 ray = normalize( vAt - uEye );
  vec3 low = uEye - ray * dot( uEye, ray );
  float height = max( length( low ) - 1.0, 0.0 );
  float lit = smoothstep( -0.25, 0.35, dot( normalize( low ), uSun ) );
  gl_FragColor = vec4( vec3( 0.24, 0.5, 1.0 ) * exp( -height * 150.0 ) * lit * 0.85, 1.0 );
  ${OUT}
}
`;

export const skyFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec3 c = texture2D( uMap, vUv ).rgb;
  c *= c / ( c + 0.035 ) * 1.25;
  gl_FragColor = vec4( c * uAlpha, 1.0 );
  ${OUT}
}
`;

export const lineVertex = /* glsl */ `
${PLACE}
void main() { gl_Position = place( position ); }
`;
export const lineFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
void main() {
  gl_FragColor = vec4( uColor, uAlpha );
  ${OUT}
}
`;

/** Round soft dots, for everything made of points. */
export const dotFragment = /* glsl */ `
varying vec4 vColor;
void main() {
  float r = length( gl_PointCoord - 0.5 ) * 2.0;
  if ( r >= 1.0 ) discard;
  float glow = exp( -r * r * 4.0 ) * ( 1.0 - r * r );
  gl_FragColor = vec4( vColor.rgb * vColor.a * glow, 1.0 );
  ${OUT}
}
`;

/** Worlds and nearby galaxies: true size on screen, or a dot of `look.y` pixels if that is smaller. look = radius (object units), least px, brightness. */
export const discVertex = /* glsl */ `
${PLACE}
uniform float uAlpha;
uniform float uPxPerTan;
uniform float uUnit;
attribute vec3 tint;
attribute vec3 look;
varying vec4 vColor;
void main() {
  gl_Position = place( position );
  float px = 2.0 * look.x * uUnit * uPxPerTan / max( gl_Position.w, 1e-9 );
  gl_PointSize = clamp( px * 1.6, look.y, 420.0 );
  vColor = vec4( tint, look.z * uAlpha );
}
`;

/** Real stars: how bright each looks from where the camera is (Pogson's law), compressed as in stars.ts. */
export const starVertex = /* glsl */ `
${PLACE}
uniform float uAlpha;
uniform float uPixelRatio;
uniform float uBoost;
uniform vec3 uEye;
attribute vec3 tint;
attribute float absMag;
varying vec4 vColor;
void main() {
  gl_Position = place( position );
  float pc = max( distance( position, uEye ), 1e-4 );
  float mag = absMag + 5.0 * log( pc ) / 2.302585 - 5.0 - uBoost;
  float px = 10.0 * pow( 10.0, -0.084 * mag );
  gl_PointSize = clamp( px, 2.0, 20.0 ) * uPixelRatio;
  float faint = min( 1.0, px * px / 4.0 );
  vColor = vec4( tint, faint * uAlpha * 1.3 );
  if ( faint < 0.03 ) gl_Position = vec4( 2.0, 2.0, 0.0, 1.0 );
}
`;

/** Surveyed galaxies: one dot each, a little dimmer the farther behind. */
export const surveyVertex = /* glsl */ `
${PLACE}
uniform float uAlpha;
uniform float uPx;
uniform vec3 uColor;
varying vec4 vColor;
void main() {
  gl_Position = place( position );
  float near = clamp( 1.0 / max( gl_Position.w, 0.05 ), 0.35, 2.2 );
  gl_PointSize = uPx * mix( 0.8, 1.0, near );
  vColor = vec4( uColor, uAlpha * near );
}
`;

export const flatVertex = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }
`;

/**
 * The Milky Way from above, drawn once into a texture. x points from the centre to the Sun, y the way the
 * Sun moves, kpc. Arms, bar and disc are placed as measured (sky/milky-way-arms.ts); the clumps, dust lanes and
 * colours are drawn from what other spirals look like.
 */
export const galaxyBakeFragment = (arms: number) => /* glsl */ `
#define ARMS ${arms}
uniform vec4 uShape[ ARMS ];
uniform vec4 uPitch[ ARMS ];
uniform vec2 uEnds[ ARMS ];
uniform float uHalfKpc;
varying vec2 vUv;
float hash( vec2 p ) { p = fract( p * vec2( 123.34, 345.45 ) ); p += dot( p, p + 34.345 ); return fract( p.x * p.y ); }
float noise( vec2 p ) {
  vec2 i = floor( p ), f = fract( p );
  f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y );
}
float fbm( vec2 p ) { float s = 0.0, a = 0.5; for ( int i = 0; i < 5; i++ ) { s += a * noise( p ); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
const float TILT = 0.17632698; // tan 10 degrees
float armRadius( int i, float deg ) {
  vec4 s = uShape[ i ]; // from, to, kink (degrees), kink radius (kpc)
  vec4 p = uPitch[ i ]; // tan pitch below, tan pitch above, width, unused
  float inside = clamp( deg, s.x, s.y );
  float r = s.w * exp( -radians( inside - s.z ) * ( inside <= s.z ? p.x : p.y ) );
  return r * exp( -radians( deg - inside ) * TILT );
}
void main() {
  vec2 k = ( vUv * 2.0 - 1.0 ) * uHalfKpc;
  float R = length( k );
  float deg = degrees( atan( k.y, k.x ) );
  // Clouds sheared along the spin, so they trail like the arms.
  float wind = log( max( R, 0.3 ) ) * 4.6;
  mat2 spin = mat2( cos( wind ), -sin( wind ), sin( wind ), cos( wind ) );
  vec2 sheared = spin * k;
  float cloud = fbm( sheared * 0.9 );
  float fine = fbm( k * 2.6 + cloud * 2.0 );
  float wander = fbm( k * 0.55 + 9.0 );
  float arms = 0.0, dust = 0.0, pink = 0.0;
  for ( int i = 0; i < ARMS; i++ ) {
    for ( int turn = -1; turn <= 1; turn++ ) {
      float d = deg + 360.0 * float( turn );
      float ends = smoothstep( uEnds[ i ].x - 25.0, uEnds[ i ].x + 12.0, d ) * ( 1.0 - smoothstep( uEnds[ i ].y - 12.0, uEnds[ i ].y + 25.0, d ) );
      if ( ends <= 0.0 ) continue;
      float at = armRadius( i, d );
      float w = max( uPitch[ i ].z + 0.042 * ( at - uShape[ i ].w ), 0.2 ) * 2.1;
      float off = R - at + ( fine - 0.5 ) * 2.1 + ( wander - 0.5 ) * 2.4;
      arms += ends * exp( -0.5 * off * off / ( w * w ) );
      float inner = off + w * 1.1;
      dust += ends * exp( -0.5 * inner * inner / ( w * w * 0.1 ) );
      pink += ends * exp( -0.5 * off * off / ( w * w * 0.15 ) ) * smoothstep( 0.66, 0.8, noise( k * 5.0 + 3.0 ) );
    }
  }
  float edge = 1.0 - smoothstep( 13.5, 17.5, R + cloud * 2.0 );
  float disc = exp( -R / 5.2 ) * edge;
  float a = radians( 28.0 );
  vec2 bar = vec2( cos( a ) * k.x + sin( a ) * k.y, -sin( a ) * k.x + cos( a ) * k.y );
  float barLight = exp( -pow( length( bar / vec2( 3.4, 1.05 ) ), 2.0 ) * 1.1 );
  float core = exp( -length( bar / vec2( 1.3, 0.9 ) ) * 1.7 );
  float hole = smoothstep( 1.5, 4.2, R );
  vec3 c = vec3( 1.0, 0.80, 0.58 ) * ( disc * 0.5 * ( 0.45 + 1.1 * cloud * ( 0.5 + fine ) ) );
  c += vec3( 0.52, 0.69, 1.0 ) * arms * hole * edge * exp( -R / 9.0 ) * ( 0.08 + 2.6 * fine * fine * ( 0.35 + 1.3 * wander ) ) * 0.8;
  c += vec3( 1.0, 0.32, 0.42 ) * pink * hole * edge * 0.32;
  c *= 1.0 - 0.62 * clamp( dust * hole * ( 0.35 + 1.1 * fine ), 0.0, 1.0 );
  c += vec3( 1.0, 0.77, 0.5 ) * ( barLight * 0.3 + core * 0.95 );
  gl_FragColor = vec4( c, 1.0 );
}
`;

export const galaxyFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  vec3 c = texture2D( uMap, vUv ).rgb * uAlpha * 1.5;
  gl_FragColor = vec4( c / ( 1.0 + 0.35 * c ), 1.0 );
  ${OUT}
}
`;

/** Andromeda and Triangulum: a plain disc of light at the right size and tilt. */
export const plainGalaxyFragment = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
varying vec2 vUv;
void main() {
  float r = length( vUv - 0.5 ) * 2.0;
  float light = 0.55 * exp( -r * 3.0 ) * ( 0.85 + 0.15 * cos( r * 26.0 ) ) + 0.9 * exp( -r * 16.0 );
  gl_FragColor = vec4( mix( uColor, vec3( 1.0, 0.82, 0.6 ), exp( -r * 5.0 ) ) * light * ( 1.0 - smoothstep( 0.75, 1.0, r ) ) * uAlpha * 1.6, 1.0 );
  ${OUT}
}
`;

/** The oldest light on the sphere it reaches us from. uFront: how solid the near half is; its edge always glows. */
export const oldestLightFragment = /* glsl */ `
uniform sampler2D uMap;
uniform float uAlpha;
uniform float uSolid;
uniform vec3 uEye;
varying vec2 vUv;
varying vec3 vAt;
void main() {
  float t = texture2D( uMap, vUv ).r;
  vec3 cold = vec3( 0.02, 0.06, 0.24 ), cool = vec3( 0.07, 0.27, 0.5 ), mild = vec3( 0.75, 0.66, 0.46 ), warm = vec3( 0.95, 0.5, 0.14 ), hot = vec3( 0.55, 0.09, 0.03 );
  t = clamp( ( t - 0.5 ) * 1.5 + 0.5, 0.0, 1.0 );
  vec3 c = mix( cold, cool, smoothstep( 0.0, 0.32, t ) );
  c = mix( c, mild, smoothstep( 0.32, 0.55, t ) );
  c = mix( c, warm, smoothstep( 0.55, 0.78, t ) );
  c = mix( c, hot, smoothstep( 0.78, 1.0, t ) );
  float facing = abs( dot( normalize( vAt ), normalize( uEye - vAt ) ) );
  float rim = pow( 1.0 - facing, 2.5 );
  gl_FragColor = vec4( c * ( 0.55 + 0.45 * facing ) + vec3( 0.3, 0.42, 0.7 ) * rim * 0.4, uAlpha * mix( rim * 0.8, 1.0, uSolid ) );
  ${OUT}
}
`;
