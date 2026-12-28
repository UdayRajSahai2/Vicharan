/**
 * Builds public/data/milky-way.png, the Milky Way's glow behind the catalogue stars, from NASA
 * SVS "Deep Star Maps 2020" (https://svs.gsfc.nasa.gov/4851): the "Milky Way background" map, made
 * from 1.7 billion stars in Hipparcos-2, Tycho-2 and Gaia DR2 with the Hipparcos and Tycho stars
 * taken out, so it adds no star twice to the HYG points.
 *
 *   node scripts/make-milky-way.ts
 *
 * Downloads milkyway_2020_4k.exr (35 MB) once into scripts/.cache/ (gitignored), then works offline.
 * Input: plate carrée, ICRF/J2000 right ascension and declination, centred at RA 0h with RA
 * increasing to the left, linear half-float RGB. Output: 2048×1024 sRGB PNG, same layout.
 * Decoded with three.js's EXRLoader (already a dependency).
 * Optional: set VICHARAN_CONTACT (an email or URL) to include it in the User-Agent.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { FloatType } from "three";
import { EXRLoader } from "three/addons/loaders/EXRLoader.js";
import { encodePng } from "./lib/png.ts";

const SOURCE_URL = "https://svs.gsfc.nasa.gov/vis/a000000/a004800/a004851/milkyway_2020_4k.exr";
const CACHE = new URL("./.cache/milkyway_2020_4k.exr", import.meta.url);
const OUT = new URL("../public/data/milky-way.png", import.meta.url);
const OUT_WIDTH = 2048;
const OUT_HEIGHT = 1024;
/**
 * Linear brightness scale before sRGB encoding. Stylised: chosen so the glow sits under the stars,
 * as the Milky Way looks to the eye from a dark site, rather than as a long-exposure photo.
 */
const EXPOSURE = 0.5;
/** Galactic centre (Sgr A*), J2000: RA 266.417°, Dec −29.008° (IAU/Reid & Brunthaler 2004). */
const GALACTIC_CENTRE = { raDeg: 266.417, decDeg: -29.008 };

if (!existsSync(CACHE)) {
  const contact = process.env.VICHARAN_CONTACT;
  const res = await fetch(SOURCE_URL, {
    headers: { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" },
  });
  if (!res.ok) throw new Error(`NASA SVS: HTTP ${res.status}`);
  mkdirSync(new URL("./.cache/", import.meta.url), { recursive: true });
  writeFileSync(CACHE, Buffer.from(await res.arrayBuffer()));
}

const file = readFileSync(CACHE);
const loader = new EXRLoader();
loader.setDataType(FloatType);
// https://threejs.org/docs/pages/EXRLoader.html — parse() returns RGBA float data, bottom row first
// (WebGL texture order; checked by the galactic-centre test below).
const exr = loader.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer);
const { width, height } = exr;
const src = exr.data;
if (width !== OUT_WIDTH * 2 || height !== OUT_HEIGHT * 2 || !(src instanceof Float32Array)) {
  throw new Error(`Unexpected EXR: ${width}×${height}`);
}

/**
 * Where the glow is faint the source is grainy: single stars just too faint for the catalogues. There the
 * map is smoothed (Gaussian, SMOOTH_PX) so it reads as a glow; bright, detailed parts stay sharp. Stylised.
 */
const SMOOTH_PX = 3;
/** Linear brightness (after EXPOSURE) at which half the smoothing applies. */
const SHARP_FROM = 0.05;

// Average 2×2 blocks in linear light, scale, smooth the faint parts, then encode as sRGB.
const linear = new Float32Array(OUT_WIDTH * OUT_HEIGHT * 3);
const out = Buffer.alloc(OUT_WIDTH * OUT_HEIGHT * 3);
const lum = new Float64Array(OUT_WIDTH * OUT_HEIGHT);
for (let y = 0; y < OUT_HEIGHT; y++) {
  for (let x = 0; x < OUT_WIDTH; x++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) sum += src[((height - 1 - 2 * y - dy) * width + 2 * x + dx) * 4 + c]!;
      linear[(y * OUT_WIDTH + x) * 3 + c] = (sum / 4) * EXPOSURE;
      lum[y * OUT_WIDTH + x]! += sum / 12;
    }
  }
}
const smooth = blur(linear);
for (let i = 0; i < OUT_WIDTH * OUT_HEIGHT; i++) {
  const level = (smooth[i * 3]! + smooth[i * 3 + 1]! + smooth[i * 3 + 2]!) / 3;
  const sharp = level ** 2 / (level ** 2 + SHARP_FROM ** 2);
  for (let c = 0; c < 3; c++) {
    const v = smooth[i * 3 + c]! + (linear[i * 3 + c]! - smooth[i * 3 + c]!) * sharp;
    // A little noise before rounding, so slow gradients don't show as bands.
    out[i * 3 + c] = Math.min(Math.max(Math.floor(srgb(v) * 255 + ditherAt(i % OUT_WIDTH, Math.floor(i / OUT_WIDTH))), 0), 255);
  }
}
writeFileSync(OUT, encodePng({ width: OUT_WIDTH, height: OUT_HEIGHT, channels: 3, data: out }, true));

// Check the layout: the brightest 8°×8° patch should be at the galactic centre.
const CELL = Math.round((8 / 360) * OUT_WIDTH);
let best = { sum: -1, x: 0, y: 0 };
for (let y0 = 0; y0 + CELL <= OUT_HEIGHT; y0 += CELL / 2) {
  for (let x0 = 0; x0 + CELL <= OUT_WIDTH; x0 += CELL / 2) {
    let sum = 0;
    for (let y = y0; y < y0 + CELL; y++) for (let x = x0; x < x0 + CELL; x++) sum += lum[y * OUT_WIDTH + x]!;
    if (sum > best.sum) best = { sum, x: x0 + CELL / 2, y: y0 + CELL / 2 };
  }
}
const raDeg = (((0.5 - best.x / OUT_WIDTH) * 360) % 360 + 360) % 360;
const decDeg = 90 - (best.y / OUT_HEIGHT) * 180;
const offDeg = angleDeg(raDeg, decDeg, GALACTIC_CENTRE.raDeg, GALACTIC_CENTRE.decDeg);
if (offDeg > 10) throw new Error(`Brightest patch at RA ${raDeg.toFixed(1)}°, Dec ${decDeg.toFixed(1)}°: not the galactic centre`);
console.log(
  `Wrote public/data/milky-way.png, ${OUT_WIDTH}×${OUT_HEIGHT}; brightest 8° patch at RA ${raDeg.toFixed(1)}°, ` +
    `Dec ${decDeg.toFixed(1)}°, ${offDeg.toFixed(1)}° from the galactic centre`,
);

/** Gaussian blur, separable; wraps in right ascension, stops at the poles. */
function blur(src: Float32Array): Float32Array {
  const reach = SMOOTH_PX * 3;
  const weights = Array.from({ length: 2 * reach + 1 }, (_, k) => Math.exp(-((k - reach) ** 2) / (2 * SMOOTH_PX ** 2)));
  const total = weights.reduce((a, b) => a + b, 0);
  const pass = (from: Float32Array, dx: number, dy: number) => {
    const to = new Float32Array(from.length);
    for (let y = 0; y < OUT_HEIGHT; y++) {
      for (let x = 0; x < OUT_WIDTH; x++) {
        for (let k = -reach; k <= reach; k++) {
          const px = (x + dx * k + OUT_WIDTH) % OUT_WIDTH;
          const py = Math.min(Math.max(y + dy * k, 0), OUT_HEIGHT - 1);
          const w = weights[k + reach]! / total;
          for (let c = 0; c < 3; c++) to[(y * OUT_WIDTH + x) * 3 + c]! += from[(py * OUT_WIDTH + px) * 3 + c]! * w;
        }
      }
    }
    return to;
  };
  return pass(pass(src, 1, 0), 0, 1);
}

/** Interleaved gradient noise, 0 to 1 (Jimenez 2014, "Next Generation Post Processing in Call of Duty"). */
function ditherAt(x: number, y: number): number {
  return (52.9829189 * ((0.06711056 * x + 0.00583715 * y) % 1)) % 1;
}

/** Linear to sRGB transfer (IEC 61966-2-1), clamped to [0, 1]. */
function srgb(linear: number) {
  const v = Math.min(Math.max(linear, 0), 1);
  return v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
}

function angleDeg(ra1: number, dec1: number, ra2: number, dec2: number) {
  const r = Math.PI / 180;
  const cos = Math.sin(dec1 * r) * Math.sin(dec2 * r) + Math.cos(dec1 * r) * Math.cos(dec2 * r) * Math.cos((ra1 - ra2) * r);
  return Math.acos(Math.min(Math.max(cos, -1), 1)) / r;
}
