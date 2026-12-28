/**
 * TRIAL. Fetches one day of real cloud cover from NASA GIBS and writes it as a cloud map:
 *   public/data/earth-clouds-live.png   grey = cloud opacity, same layout as the other Earth maps
 *   public/data/earth-clouds-live.json  which day, which satellite, when fetched
 * Both are gitignored: they change daily. The page uses them with ?clouds=live.
 *
 * Run by hand (Node 24 runs TypeScript directly), for yesterday (UTC) or a given day:
 *   node scripts/fetch-live-clouds.ts [YYYY-MM-DD]
 *
 * Source: VIIRS corrected reflectance (true colour) from NOAA-20, one WMS request (~4 MB).
 * Suomi NPP's layer has no imagery after 2026-11-02, so it is not used.
 * API docs: https://nasa-gibs.github.io/gibs-api-docs/
 * Optional: set VICHARAN_CONTACT (an email or URL) to include it in the User-Agent.
 */
import { writeFileSync } from "node:fs";
import { decodePng, encodeGreyPng } from "./lib/png.ts";

const LAYER = "VIIRS_NOAA20_CorrectedReflectance_TrueColor";
const WIDTH = 2048;
const HEIGHT = 1024;

/**
 * Clouds are bright and colourless; deserts are bright but coloured, oceans and land are dark.
 * Opacity = brightness ramp on the darkest channel × colourless ramp on (max − min channel).
 * Thresholds chosen by eye on 2026-12-05 imagery. Stylised: snow and sea ice also read as cloud,
 * and the grey sun-glint stripes on the ocean read as thin haze.
 */
const BRIGHT_FROM = 120;
const BRIGHT_TO = 215;
const GREY_BELOW = 25;
const COLOURED_ABOVE = 60;

const arg = process.argv[2];
const day = arg ?? new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) {
  throw new Error(`Expected a date as YYYY-MM-DD, got "${day}"`);
}

const contact = process.env.VICHARAN_CONTACT;
const userAgent = contact ? `vicharan-data-script (${contact})` : "vicharan-data-script";

// WMS 1.3.0 with EPSG:4326 takes the bounding box as lat,lon: south, west, north, east.
const params = new URLSearchParams({
  SERVICE: "WMS",
  REQUEST: "GetMap",
  VERSION: "1.3.0",
  LAYERS: LAYER,
  STYLES: "",
  CRS: "EPSG:4326",
  BBOX: "-90,-180,90,180",
  WIDTH: String(WIDTH),
  HEIGHT: String(HEIGHT),
  FORMAT: "image/png",
  TIME: day,
});
const res = await fetch(`https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${params}`, {
  headers: { "User-Agent": userAgent },
});
if (!res.ok) throw new Error(`GIBS: HTTP ${res.status}`);
if (!res.headers.get("content-type")?.startsWith("image/png")) {
  throw new Error(`GIBS: expected a PNG, got ${res.headers.get("content-type")}\n${(await res.text()).slice(0, 500)}`);
}
const img = decodePng(Buffer.from(await res.arrayBuffer()));
if (img.width !== WIDTH || img.height !== HEIGHT || img.channels < 3) {
  throw new Error(`GIBS: unexpected image ${img.width}×${img.height}×${img.channels}`);
}

const ramp = (from: number, to: number, v: number) => Math.min(Math.max((v - from) / (to - from), 0), 1);
const grey = new Uint8Array(WIDTH * HEIGHT);
let withData = 0;
let cloudy = 0;
for (let i = 0; i < grey.length; i++) {
  const o = i * img.channels;
  const alpha = img.channels === 4 ? img.data[o + 3]! : 255;
  const r = img.data[o]!;
  const g = img.data[o + 1]!;
  const b = img.data[o + 2]!;
  if (alpha === 0 || r + g + b === 0) continue; // no imagery: night, or a gap between passes
  withData++;
  const lo = Math.min(r, g, b);
  const hi = Math.max(r, g, b);
  const opacity = ramp(BRIGHT_FROM, BRIGHT_TO, lo) * (1 - ramp(GREY_BELOW, COLOURED_ABOVE, hi - lo));
  grey[i] = Math.round(opacity * 255);
  if (opacity >= 0.5) cloudy++;
}
if (withData < grey.length * 0.5) throw new Error(`GIBS: only ${Math.round((100 * withData) / grey.length)}% of the map has imagery for ${day}; try an earlier day`);

writeFileSync(new URL("../public/data/earth-clouds-live.png", import.meta.url), encodeGreyPng(WIDTH, HEIGHT, grey));
writeFileSync(
  new URL("../public/data/earth-clouds-live.json", import.meta.url),
  `${JSON.stringify({ day, satellite: "NOAA-20", layer: LAYER, fetched: new Date().toISOString() }, null, 2)}\n`,
);
const pct = (n: number) => `${Math.round((100 * n) / grey.length)}%`;
console.log(`Wrote public/data/earth-clouds-live.png for ${day}: imagery over ${pct(withData)}, cloudy ${pct(cloudy)}`);
