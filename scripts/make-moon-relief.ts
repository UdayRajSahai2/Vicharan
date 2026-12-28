/**
 * Turns NASA's Moon elevation map (LRO LOLA, from the SVS "CGI Moon Kit", https://svs.gsfc.nasa.gov/4720)
 * into a normal map, public/data/moon-relief.png, so craters catch the light along the day–night line
 * as they really do. Real slopes, not exaggerated.
 *
 * Run by hand (Node 24 runs TypeScript directly):
 *   node scripts/make-moon-relief.ts
 *
 * The source (ldem_16_uint.tif, 33 MB: 5760×2880, 16-bit, half-metres above a 1,727,400 m radius, plate
 * carrée, longitude 0° in the centre) is downloaded once into scripts/.cache/. Optional: VICHARAN_CONTACT.
 * Output: 1440×720. Red and green hold the eastward and northward components of the surface normal
 * times SLOPE_GAIN; three.js undoes the gain with normalScale = 1 / SLOPE_GAIN (render/moon-map.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { encodePng } from "./lib/png.ts";

const SOURCE_NAME = "ldem_16_uint.tif";
const SOURCE_URL = `https://assets.science.nasa.gov/content/dam/science/cds/svs/a000000/a004700/a004720/${SOURCE_NAME}`;
const WIDTH = 5760;
const HEIGHT = 2880;
/** Pixels averaged on each side. */
const BIN = 4;
const HALF_METRE_KM = 0.0005;
const MOON_RADIUS_KM = 1_737.4;
/** Keep equal to MOON_SLOPE_GAIN in src/render/moon-map.ts. */
const SLOPE_GAIN = 3;

const cacheDir = new URL("./.cache/", import.meta.url);
const src = new URL(SOURCE_NAME, cacheDir);
if (!existsSync(src)) {
  const contact = process.env.VICHARAN_CONTACT;
  const res = await fetch(SOURCE_URL, {
    headers: { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" },
  });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || type !== "image/tiff") throw new Error(`${SOURCE_NAME}: HTTP ${res.status}, ${type}`);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(src, Buffer.from(await res.arrayBuffer()));
}

// Baseline little-endian TIFF, one 16-bit sample, uncompressed strips (TIFF 6.0); anything else stops.
const tif = readFileSync(src);
if (tif.toString("latin1", 0, 2) !== "II") throw new Error("expected a little-endian TIFF");
const ifd = tif.readUInt32LE(4);
const tags = new Map<number, number[]>();
for (let i = 0; i < tif.readUInt16LE(ifd); i++) {
  const e = ifd + 2 + i * 12;
  const size = { 3: 2, 4: 4 }[tif.readUInt16LE(e + 2)];
  if (!size) continue;
  const count = tif.readUInt32LE(e + 4);
  const at = count * size <= 4 ? e + 8 : tif.readUInt32LE(e + 8);
  tags.set(tif.readUInt16LE(e), Array.from({ length: count }, (_, k) => (size === 2 ? tif.readUInt16LE(at + k * 2) : tif.readUInt32LE(at + k * 4))));
}
const one = (id: number) => tags.get(id)?.[0];
if (one(256) !== WIDTH || one(257) !== HEIGHT || one(258) !== 16 || (one(259) ?? 1) !== 1) throw new Error("unexpected TIFF layout");
const pixels = Buffer.concat(tags.get(273)!.map((o, i) => tif.subarray(o, o + tags.get(279)![i]!)));

const w = WIDTH / BIN;
const h = HEIGHT / BIN;
const heightKm = new Float64Array(w * h);
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    heightKm[Math.floor(y / BIN) * w + Math.floor(x / BIN)]! += (pixels.readUInt16LE((y * WIDTH + x) * 2) * HALF_METRE_KM) / BIN ** 2;
  }
}
const out = Buffer.alloc(w * h * 3);
const stepKm = (Math.PI * MOON_RADIUS_KM) / h;
const encode = (v: number) => Math.round((Math.min(Math.max(v * SLOPE_GAIN, -1), 1) * 0.5 + 0.5) * 255);
let steepest = 0;
for (let y = 0; y < h; y++) {
  const cosLat = Math.max(Math.cos(((y + 0.5) / h - 0.5) * Math.PI), 0.05);
  for (let x = 0; x < w; x++) {
    const east = heightKm[y * w + ((x + 1) % w)]! - heightKm[y * w + ((x + w - 1) % w)]!;
    const north = heightKm[Math.max(y - 1, 0) * w + x]! - heightKm[Math.min(y + 1, h - 1) * w + x]!;
    const sx = east / (2 * stepKm * cosLat);
    const sy = north / (2 * stepKm);
    steepest = Math.max(steepest, Math.hypot(sx, sy));
    const o = (y * w + x) * 3;
    out[o] = encode(-sx);
    out[o + 1] = encode(-sy);
    out[o + 2] = 255;
  }
}
const png = encodePng({ width: w, height: h, channels: 3, data: out });
writeFileSync(new URL("../public/data/moon-relief.png", import.meta.url), png);
console.log(`moon-relief.png: ${w}×${h}, ${Math.round(png.length / 1024)} KB, steepest slope ${((Math.atan(steepest) * 180) / Math.PI).toFixed(1)}°`);
