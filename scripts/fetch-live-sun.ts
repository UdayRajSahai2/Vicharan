/**
 * TRIAL. Fetches NASA SDO's latest picture of the Sun's surface and wraps it onto the Sun's map:
 *   public/data/sun-live.png   grey + alpha, equirectangular in the Sun's IAU body frame (same
 *                              layout as the other body maps); alpha 0 on the side SDO can't see
 *   public/data/sun-live.json  capture time (UTC), instrument, when fetched
 * Both are gitignored: they change daily. The page uses them with ?sun=live.
 *
 * Run by hand (Node 24 runs TypeScript directly), for now or a given UTC time:
 *   node scripts/fetch-live-sun.ts [YYYY-MM-DDTHH:MM:SSZ]
 *
 * Source: SDO/HMI continuum intensity ("HMI Int", Helioviewer source 18), 2 requests to the
 * Helioviewer API (https://api.helioviewer.org/docs/v2/). Helioviewer renders the image with solar
 * north up and solar west to the right, centred on the Sun.
 * Optional: set VICHARAN_CONTACT (an email or URL) to include it in the User-Agent.
 */
import { Body, HelioVector, RotationAxis } from "astronomy-engine";
import { writeFileSync } from "node:fs";
import { decodePng, encodePng } from "./lib/png.ts";

const API = "https://api.helioviewer.org/v2";
const SOURCE_ID = 18; // SDO HMI continuum intensity
/** Requested picture: 1024 px square at 2 arcsec/px, so the disc (about 1,950 arcsec across) fits. */
const IMAGE_PX = 1024;
const IMAGE_SCALE_ARCSEC = 2;
/** Output map, the same size as the other 2k body maps. */
const MAP_WIDTH = 2048;
const MAP_HEIGHT = 1024;
/** IAU 2015 Resolution B3 nominal solar radius (as in src/sky/bodies.ts). */
const SUN_RADIUS_KM = 695_700;
const LIGHT_KM_S = 299_792.458;
const AU_KM = 149_597_870.7;
/** The measured disc must match the radius expected from SDO's distance to within this. */
const RADIUS_TOLERANCE = 0.03;
/** Pixels brighter than this fraction of the brightest are on the disc. */
const DISC_THRESHOLD = 0.1;
/** Limb darkening is measured as the median brightness in this many rings of equal μ. */
const MU_BINS = 64;
/**
 * Near the limb one picture pixel spreads over many map pixels, so the picture fades out between
 * these μ (cosine of the angle from disc centre) and the fixed map shows through. Stylised.
 */
const MU_FADE_FROM = 0.15;
const MU_FADE_TO = 0.35;
/** Grey level for quiet Sun (brightness 1 after limb correction); leaves room for brighter faculae. */
const GREY_QUIET_SUN = 220;

const arg = process.argv[2];
const wanted = arg ?? new Date().toISOString().slice(0, 19) + "Z";
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(wanted) || Number.isNaN(Date.parse(wanted))) {
  throw new Error(`Expected a UTC time as YYYY-MM-DDTHH:MM:SSZ, got "${wanted}"`);
}

const contact = process.env.VICHARAN_CONTACT;
const headers = { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" };

// 1. Which picture is closest to the wanted time, and how far SDO was from the Sun.
const closestRes = await fetch(`${API}/getClosestImage/?${new URLSearchParams({ date: wanted, sourceId: String(SOURCE_ID) })}`, {
  headers,
});
if (!closestRes.ok) throw new Error(`Helioviewer getClosestImage: HTTP ${closestRes.status}`);
const closest: unknown = await closestRes.json();
if (
  typeof closest !== "object" ||
  closest === null ||
  typeof (closest as Record<string, unknown>).date !== "string" ||
  typeof (closest as Record<string, unknown>).dsun !== "number"
) {
  throw new Error(`Helioviewer getClosestImage: unexpected reply ${JSON.stringify(closest).slice(0, 300)}`);
}
const { date: captureText, dsun: dsunM } = closest as { date: string; dsun: number };
const captureIso = `${captureText.replace(" ", "T")}Z`;
const capture = new Date(captureIso);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(captureIso) || Number.isNaN(capture.getTime())) {
  throw new Error(`Helioviewer getClosestImage: unexpected date "${captureText}"`);
}
if (Math.abs(capture.getTime() - Date.parse(wanted)) > 3 * 86_400_000) {
  throw new Error(`Helioviewer: the closest picture (${captureIso}) is over 3 days from ${wanted}`);
}
const dsunKm = dsunM / 1000;
if (!(dsunKm > 0.95 * AU_KM && dsunKm < 1.05 * AU_KM)) throw new Error(`Helioviewer: odd distance ${dsunM} m`);

// 2. The picture itself.
const shotParams = new URLSearchParams({
  date: captureIso,
  imageScale: String(IMAGE_SCALE_ARCSEC),
  layers: `[${SOURCE_ID},1,100]`,
  x0: "0",
  y0: "0",
  width: String(IMAGE_PX),
  height: String(IMAGE_PX),
  display: "true",
  watermark: "false",
});
const shotRes = await fetch(`${API}/takeScreenshot/?${shotParams}`, { headers });
if (!shotRes.ok) throw new Error(`Helioviewer takeScreenshot: HTTP ${shotRes.status}`);
if (!shotRes.headers.get("content-type")?.startsWith("image/png")) {
  throw new Error(`Helioviewer: expected a PNG, got ${shotRes.headers.get("content-type")}`);
}
const img = decodePng(Buffer.from(await shotRes.arrayBuffer()));
if (img.width !== IMAGE_PX || img.height !== IMAGE_PX) throw new Error(`Helioviewer: unexpected size ${img.width}×${img.height}`);

// 3. Brightness, and where the disc is (centroid and area of the bright pixels).
const lum = new Float32Array(IMAGE_PX * IMAGE_PX);
const colourChannels = img.channels >= 3 ? 3 : 1; // ignore alpha
let maxLum = 0;
for (let i = 0; i < lum.length; i++) {
  let sum = 0;
  for (let c = 0; c < colourChannels; c++) sum += img.data[i * img.channels + c]!;
  lum[i] = sum / colourChannels;
  maxLum = Math.max(maxLum, lum[i]!);
}
let count = 0;
let sumX = 0;
let sumY = 0;
for (let y = 0; y < IMAGE_PX; y++) {
  for (let x = 0; x < IMAGE_PX; x++) {
    if (lum[y * IMAGE_PX + x]! <= DISC_THRESHOLD * maxLum) continue;
    count++;
    sumX += x + 0.5;
    sumY += y + 0.5;
  }
}
const cx = sumX / count;
const cy = sumY / count;
const radiusPx = Math.sqrt(count / Math.PI);
const expectedPx = (Math.asin(SUN_RADIUS_KM / dsunKm) * (180 / Math.PI) * 3600) / IMAGE_SCALE_ARCSEC;
if (Math.abs(radiusPx / expectedPx - 1) > RADIUS_TOLERANCE) {
  throw new Error(`Disc radius ${radiusPx.toFixed(1)} px, expected ${expectedPx.toFixed(1)} px; not using this picture`);
}
if (Math.hypot(cx - IMAGE_PX / 2, cy - IMAGE_PX / 2) > 0.02 * radiusPx) {
  throw new Error(`Disc centre (${cx.toFixed(1)}, ${cy.toFixed(1)}) is off the image centre; not using this picture`);
}

// 4. Remove limb darkening: divide by the median brightness at the same μ. Empirical, so it also
// undoes whatever brightness curve Helioviewer's rendering applied. Sunspots barely move a median.
const muOf = (x: number, y: number) => {
  const rho = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / radiusPx;
  return rho < 1 ? Math.sqrt(1 - rho * rho) : -1;
};
const bins: number[][] = Array.from({ length: MU_BINS }, () => []);
for (let y = 0; y < IMAGE_PX; y++) {
  for (let x = 0; x < IMAGE_PX; x++) {
    const mu = muOf(x, y);
    if (mu > 0) bins[Math.min(Math.floor(mu * MU_BINS), MU_BINS - 1)]!.push(lum[y * IMAGE_PX + x]!);
  }
}
const median = bins.map((b) => {
  if (b.length === 0) return 0;
  b.sort((p, q) => p - q);
  return b[b.length >> 1]!;
});
/** Quiet-Sun brightness at μ, interpolated between bin centres. */
const quietAt = (mu: number) => {
  const f = Math.min(Math.max(mu * MU_BINS - 0.5, 0), MU_BINS - 1);
  const i = Math.floor(f);
  const j = Math.min(i + 1, MU_BINS - 1);
  return median[i]! + (median[j]! - median[i]!) * (f - i);
};
const flat = new Float32Array(IMAGE_PX * IMAGE_PX);
for (let y = 0; y < IMAGE_PX; y++) {
  for (let x = 0; x < IMAGE_PX; x++) {
    const mu = muOf(x, y);
    const q = mu > 0 ? quietAt(mu) : 0;
    flat[y * IMAGE_PX + x] = q > 0 ? lum[y * IMAGE_PX + x]! / q : 0;
  }
}

// 5. Geometry, in J2000 equatorial (EQJ) unit vectors. The picture shows the Sun as it was one
// light-time before capture, so the Sun's orientation is taken then. SDO is treated as at Earth's
// centre (it is within about 42,000 km: 0.02° of parallax from the Sun).
const lightTimeMs = (dsunKm / LIGHT_KM_S) * 1000;
const emitted = new Date(capture.getTime() - lightTimeMs);
const earth = HelioVector(Body.Earth, capture);
const toObserver = normalize([earth.x, earth.y, earth.z]);

// The Sun's IAU body axes at `emitted`: the same construction as bodyAxesScene in
// src/sky/rotation.ts (which is tested against JPL Horizons), kept in EQJ here because Node can't
// import the app's TypeScript modules.
const axis = RotationAxis(Body.Sun, emitted);
const raRad = axis.ra * (Math.PI / 12);
const wRad = axis.spin * (Math.PI / 180);
const node = [-Math.sin(raRad), Math.cos(raRad), 0] as const; // ascending node of the equator on the ICRF equator
const north = [axis.north.x, axis.north.y, axis.north.z] as const;
const q = cross(north, node);
const prime = add(scale(node, Math.cos(wRad)), scale(q, Math.sin(wRad)));
const east90 = add(scale(node, -Math.sin(wRad)), scale(q, Math.cos(wRad)));

// Picture axes: up = solar north projected on the sky, right = solar west (= viewing direction × up).
const up = normalize(add(north, scale(toObserver, -dot(north, toObserver))));
const right = cross(scale(toObserver, -1), up);

// 6. Wrap onto the map: for each map pixel, find the surface point, and if SDO sees it, sample the picture.
const out = Buffer.alloc(MAP_WIDTH * MAP_HEIGHT * 2);
const ramp = (from: number, to: number, v: number) => Math.min(Math.max((v - from) / (to - from), 0), 1);
let seen = 0;
for (let row = 0; row < MAP_HEIGHT; row++) {
  const latRad = Math.PI / 2 - ((row + 0.5) / MAP_HEIGHT) * Math.PI;
  for (let col = 0; col < MAP_WIDTH; col++) {
    // Longitude 0° in the centre, east to the right, as the other body maps.
    const lonRad = ((col + 0.5) / MAP_WIDTH - 0.5) * 2 * Math.PI;
    const c = Math.cos(latRad);
    const p = add(add(scale(prime, c * Math.cos(lonRad)), scale(east90, c * Math.sin(lonRad))), scale(north, Math.sin(latRad)));
    const mu = dot(p, toObserver);
    const alpha = ramp(MU_FADE_FROM, MU_FADE_TO, mu);
    if (alpha === 0) continue;
    const brightness = bilinear(flat, cx - 0.5 + dot(p, right) * radiusPx, cy - 0.5 - dot(p, up) * radiusPx);
    const o = (row * MAP_WIDTH + col) * 2;
    out[o] = Math.min(Math.round(brightness * GREY_QUIET_SUN), 255);
    out[o + 1] = Math.round(alpha * 255);
    seen++;
  }
}

writeFileSync(new URL("../public/data/sun-live.png", import.meta.url), encodePng({ width: MAP_WIDTH, height: MAP_HEIGHT, channels: 2, data: out }));
writeFileSync(
  new URL("../public/data/sun-live.json", import.meta.url),
  `${JSON.stringify({ time: captureIso, instrument: "SDO/HMI continuum", via: "Helioviewer", fetched: new Date().toISOString() }, null, 2)}\n`,
);
const deg = (r: number) => (r * 180) / Math.PI;
const subLatDeg = deg(Math.asin(dot(toObserver, north)));
const subLonDeg = deg(Math.atan2(dot(toObserver, east90), dot(toObserver, prime)));
console.log(
  `Wrote public/data/sun-live.png from ${captureIso}: disc ${radiusPx.toFixed(1)} px (expected ${expectedPx.toFixed(1)}), ` +
    `centre ${cx.toFixed(1)}, ${cy.toFixed(1)}; sub-SDO point ${subLatDeg.toFixed(2)}°, ${subLonDeg.toFixed(2)}°E; ` +
    `covers ${Math.round((100 * seen) / (MAP_WIDTH * MAP_HEIGHT))}% of the map`,
);

type V3 = readonly [number, number, number];
function dot(a: V3, b: V3) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}
function add(a: V3, b: V3): V3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function scale(a: V3, k: number): V3 {
  return [a[0] * k, a[1] * k, a[2] * k];
}
function cross(a: V3, b: V3): V3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function normalize(a: V3): V3 {
  return scale(a, 1 / Math.hypot(a[0], a[1], a[2]));
}
/** Bilinear sample of the flattened picture at pixel coordinates (pixel centres at integers). */
function bilinear(src: Float32Array, x: number, y: number) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const at = (xi: number, yi: number) =>
    xi < 0 || yi < 0 || xi >= IMAGE_PX || yi >= IMAGE_PX ? 0 : src[yi * IMAGE_PX + xi]!;
  return (
    at(x0, y0) * (1 - fx) * (1 - fy) + at(x0 + 1, y0) * fx * (1 - fy) + at(x0, y0 + 1) * (1 - fx) * fy + at(x0 + 1, y0 + 1) * fx * fy
  );
}
