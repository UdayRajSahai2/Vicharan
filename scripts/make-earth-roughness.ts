/**
 * Turns Solar System Scope's Earth specular map (2k_earth_specular_map.tif; white = water) into a
 * roughness map three.js can load (public/data/earth-roughness.png; grey = roughness).
 * Browsers can't decode TIFF, hence this step. The TIFF is not served with the site: it is cached in
 * scripts/.cache/ and downloaded once if missing (one request; licence CC BY 4.0,
 * https://www.solarsystemscope.com/textures/). Optional: VICHARAN_CONTACT for the User-Agent.
 *
 * Run by hand (Node 24 runs TypeScript directly):
 *   node scripts/make-earth-roughness.ts
 *
 * Reads only what this file uses: baseline TIFF, 8-bit chunky RGB, Deflate (compression 8),
 * optional horizontal predictor (2), in strips. Anything else stops with an error.
 * TIFF 6.0 spec: https://www.itu.int/itudoc/itu-t/com16/tiff-fx/docs/tiff6.pdf
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { encodeGreyPng } from "./lib/png.ts";

/** Roughness for dry land; the same value every untextured body uses in explorer.ts. */
const LAND_ROUGHNESS = 0.9;
/** Roughness for open water. Stylised: low enough to show a sun glint, listed in known-limits.md. */
const WATER_ROUGHNESS = 0.5;

const SOURCE_NAME = "2k_earth_specular_map.tif";
const cacheDir = new URL("./.cache/", import.meta.url);
const src = new URL(SOURCE_NAME, cacheDir);
const dst = new URL("../public/data/earth-roughness.png", import.meta.url);

if (!existsSync(src)) {
  const contact = process.env.VICHARAN_CONTACT;
  const res = await fetch(`https://www.solarsystemscope.com/textures/download/${SOURCE_NAME}`, {
    headers: { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" },
  });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || type !== "image/tiff") throw new Error(`${SOURCE_NAME}: HTTP ${res.status}, ${type}`);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  console.log(`${SOURCE_NAME}: downloaded to scripts/.cache/`);
}

const tif = readFileSync(src);
const le = tif.toString("latin1", 0, 2) === "II";
const u16 = (o: number) => (le ? tif.readUInt16LE(o) : tif.readUInt16BE(o));
const u32 = (o: number) => (le ? tif.readUInt32LE(o) : tif.readUInt32BE(o));

const tags = new Map<number, number[]>();
const ifd = u32(4);
for (let i = 0; i < u16(ifd); i++) {
  const e = ifd + 2 + i * 12;
  const type = u16(e + 2);
  const count = u32(e + 4);
  const size = type === 3 ? 2 : type === 4 ? 4 : 0;
  if (size === 0) continue; // only SHORT and LONG tags matter here
  const at = count * size <= 4 ? e + 8 : u32(e + 8);
  tags.set(
    u16(e),
    Array.from({ length: count }, (_, k) => (size === 2 ? u16(at + k * 2) : u32(at + k * 4))),
  );
}
const tag = (id: number, fallback?: number) => {
  const v = tags.get(id)?.[0] ?? fallback;
  if (v === undefined) throw new Error(`TIFF tag ${id} missing`);
  return v;
};

const width = tag(256);
const height = tag(257);
const samples = tag(277);
const predictor = tag(317, 1);
if (tag(259) !== 8 || tag(262) !== 2 || samples !== 3 || tag(284, 1) !== 1 || ![1, 2].includes(predictor)) {
  throw new Error("Unsupported TIFF: expected Deflate, chunky 8-bit RGB");
}
if (!(tags.get(258) ?? []).every((b) => b === 8)) throw new Error("Unsupported TIFF: expected 8 bits per sample");

const rowsPerStrip = tag(278, height);
const offsets = tags.get(273) ?? [];
const counts = tags.get(279) ?? [];
const rgb = Buffer.alloc(width * height * samples);
let filled = 0;
offsets.forEach((offset, i) => {
  const strip = inflateSync(tif.subarray(offset, offset + (counts[i] ?? 0)));
  strip.copy(rgb, filled);
  filled += strip.length;
});
if (filled !== rgb.length || offsets.length !== Math.ceil(height / rowsPerStrip)) {
  throw new Error(`TIFF decoded to ${filled} bytes, expected ${rgb.length}`);
}
if (predictor === 2) {
  const rowBytes = width * samples;
  for (let y = 0; y < height; y++) {
    for (let x = samples; x < rowBytes; x++) {
      const i = y * rowBytes + x;
      rgb[i] = (rgb[i]! + rgb[i - samples]!) & 0xff;
    }
  }
}

// Water fraction = red channel / 255.
const grey = new Uint8Array(width * height);
let min = 255;
let max = 0;
for (let i = 0; i < grey.length; i++) {
  const water = rgb[i * samples]! / 255;
  const v = Math.round(255 * (LAND_ROUGHNESS + (WATER_ROUGHNESS - LAND_ROUGHNESS) * water));
  grey[i] = v;
  min = Math.min(min, v);
  max = Math.max(max, v);
}
writeFileSync(dst, encodeGreyPng(width, height, grey));
console.log(`Wrote public/data/earth-roughness.png, ${width}×${height}, grey ${min}–${max}`);
