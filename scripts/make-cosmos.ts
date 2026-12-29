/**
 * Builds public/data/cosmos/, everything "How big?" shows beyond the solar system, and the photographs it starts from.
 *
 *   node scripts/make-cosmos.ts        (pnpm data:cosmos)
 *
 * Downloads are kept in scripts/.cache/cosmos/ and reused. Sources and licences: docs/data-sources.md.
 * - ground-*.jpg: USGS NAIP aerial photographs, then NASA GIBS (Landsat WELD, Blue Marble), centred on one place
 * - stars.bin: stars with a measured distance, from HYG v4.1 (needs scripts/.cache/hygdata_v41.csv: pnpm data:stars)
 * - galaxies.bin: 2MASS Redshift Survey (Huchra et al. 2012), and a random share of SDSS DR18 galaxies and quasars
 * - oldest-light.png: WMAP nine-year ILC map (HEALPix, galactic) turned to J2000 plate carrée
 * - cosmos.json: counts, scales, picture corners, and the galaxies of the Local Group (Local Volume Database, Pace 2024)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { comovingMpc, LIGHT_KM_S } from "../src/sky/cosmology.ts";
import { CAR_PARK, COSMOS_FORMAT, type CosmosData, type GalaxySet, type NearbyGalaxy, PLACE } from "../src/sky/cosmos-data.ts";
import { raDecToSceneUnit, type Vec3 } from "../src/sky/frames.ts";
import { encodeGreyPng } from "./lib/png.ts";

const cacheDir = new URL("./.cache/cosmos/", import.meta.url);
const outDir = new URL("../public/data/cosmos/", import.meta.url);
mkdirSync(cacheDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

/** The picture servers often answer 502 or 504 and then work: wait this long and ask again. */
const RETRY_MS = 15_000;
const TRIES = 6;

async function cached(file: string, url: string): Promise<Buffer> {
  const at = new URL(file, cacheDir);
  if (existsSync(at)) return readFileSync(at);
  const contact = process.env.VICHARAN_CONTACT;
  for (let n = 1; ; n++) {
    const res = await fetch(url, { headers: { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" } });
    if (res.ok) {
      writeFileSync(at, Buffer.from(await res.arrayBuffer()));
      console.log(`Downloaded ${file}`);
      return readFileSync(at);
    }
    if (n === TRIES || res.status < 500) throw new Error(`${file}: HTTP ${res.status}`);
    await new Promise((r) => setTimeout(r, RETRY_MS));
  }
}

// --- The ground ------------------------------------------------------------------
type Bbox = readonly [west: number, south: number, east: number, north: number];
/** Square on the ground, `km` wide, around the place. */
function square(km: number, at: { latDeg: number; lonDeg: number } = PLACE): Bbox {
  const dLat = km / 111.2 / 2;
  const dLon = dLat / Math.cos((at.latDeg * Math.PI) / 180);
  const r = (v: number) => Number(v.toFixed(4));
  return [r(at.lonDeg - dLon), r(at.latDeg - dLat), r(at.lonDeg + dLon), r(at.latDeg + dLat)];
}
const naip = (sizePx: number) => (b: Bbox) =>
  `https://imagery.nationalmap.gov/arcgis/rest/services/USGSNAIPImagery/ImageServer/exportImage?bboxSR=4326&imageSR=4326&size=${sizePx},${sizePx}&format=jpg&f=image&bbox=${b.join(",")}`;
const usgs = (b: Bbox) =>
  `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export?bboxSR=4326&imageSR=4326&size=1024,1024&format=jpg&f=image&bbox=${b.join(",")}`;
const gibs = (layer: string, time: string) => (b: Bbox) =>
  `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&CRS=EPSG:4326&FORMAT=image/jpeg&WIDTH=1024&HEIGHT=1024&LAYERS=${layer}${time}&BBOX=${b[1]},${b[0]},${b[3]},${b[2]}`;
const landsat = gibs("Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual", "&TIME=2000-12-01");
const blueMarble = gibs("BlueMarble_NextGeneration", "");
const GROUND: { km: number; url: (b: Bbox) => string; at?: typeof CAR_PARK }[] = [
  { km: 0.45, url: naip(1024), at: CAR_PARK },
  { km: 1.1, url: naip(1536), at: CAR_PARK },
  { km: 2, url: usgs },
  { km: 8, url: usgs },
  { km: 27, url: landsat },
  { km: 90, url: landsat },
  { km: 300, url: landsat },
  { km: 1_100, url: blueMarble },
  { km: 3_600, url: blueMarble },
];
const ground: CosmosData["ground"] = [];
for (const [i, { km, url, at }] of GROUND.entries()) {
  const bbox = square(km, at);
  const file = `ground-${i}.jpg`;
  const jpeg = await cached(file, url(bbox));
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error(`${file} isn't a JPEG`);
  writeFileSync(new URL(file, outDir), jpeg);
  ground.push({ file, bbox, km });
}

// --- Stars -------------------------------------------------------------------------
/** Bright enough to be seen from far off, near enough for a trustworthy distance, or visible from Earth. */
const STAR_MAX_PC = 600;
const hyg = readFileSync(new URL("../hygdata_v41.csv", cacheDir), "utf8").split(/\r?\n/);
const starRows: [number, number, number, number, number][] = [];
const column = Object.fromEntries(hyg[0]!.replaceAll('"', "").split(",").map((name, i) => [name, i]));
for (const line of hyg.slice(1)) {
  // No quoted field in this file holds a comma.
  const f = line.split(",");
  const num = (name: string) => Number.parseFloat(f[column[name]!] ?? "");
  const [pc, mag, absMag] = [num("dist"), num("mag"), num("absmag")];
  if (!(pc > 0 && pc <= STAR_MAX_PC) || !Number.isFinite(absMag)) continue;
  if (!(mag <= 6.5 || absMag <= 1 || pc <= 25)) continue;
  const at = raDecToSceneUnit(num("ra"), num("dec"), [0, 0, 0]);
  const ci = num("ci");
  starRows.push([at[0] * pc, at[1] * pc, at[2] * pc, absMag, Number.isFinite(ci) ? ci : 0.6]);
}
// Planes: xyz float32 (parsecs), absolute magnitude and B−V int8 (tenths).
const stars = Buffer.alloc(starRows.length * 14);
starRows.forEach(([x, y, z, m, ci], i) => {
  [x, y, z].forEach((v, k) => stars.writeFloatLE(v, (i * 3 + k) * 4));
  stars.writeInt8(Math.max(-128, Math.min(127, Math.round(m * 10))), starRows.length * 12 + i);
  stars.writeInt8(Math.max(-128, Math.min(127, Math.round(ci * 10))), starRows.length * 13 + i);
});
writeFileSync(new URL("stars.bin", outDir), stars);

// --- Galaxies and quasars ------------------------------------------------------------
/** The Sun's motion through the oldest light: 369.82 km/s towards RA 167.942°, Dec −6.944° (Planck 2018 I). */
const drift = raDecToSceneUnit(167.942 / 15, -6.944, [0, 0, 0]);
const DRIFT_KM_S = 369.82;
/** Place in megaparsecs, scene axes, from a redshift measured from the Solar System. */
function placeMpc(raDeg: number, decDeg: number, z: number): Vec3 | null {
  const n = raDecToSceneUnit(raDeg / 15, decDeg, [0, 0, 0]);
  const still = z + ((n[0] * drift[0] + n[1] * drift[1] + n[2] * drift[2]) * DRIFT_KM_S) / LIGHT_KM_S;
  if (still < 0.0015) return null; // nearer than this its own motion swamps the expansion
  const mpc = comovingMpc(still);
  return [n[0] * mpc, n[1] * mpc, n[2] * mpc];
}
const table = (text: string, separator: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.split(separator).map(Number))
    .filter((r) => r.length >= 3 && r.slice(0, 3).every(Number.isFinite));
const sdss = (where: string) =>
  `https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch?format=csv&cmd=${encodeURIComponent(`SELECT ra,dec,z FROM SpecObj WHERE zWarning=0 AND sciencePrimary=1 AND ${where} = 0`)}`;
/** Every nth object, picked by a hash of its id so the picture keeps its real shape. */
const SURVEYS = [
  {
    id: "nearby",
    every: 1,
    file: "2mrs.tsv",
    url: "https://vizier.cfa.harvard.edu/viz-bin/asu-tsv?-source=J/ApJS/199/26/table3&-out.max=60000&-out=RAJ2000,DEJ2000,cz,Ktmag",
    rows: (t: string) => table(t.replace(/^#.*$/gm, ""), "\t").map(([ra, dec, cz]) => [ra!, dec!, cz! / LIGHT_KM_S]).filter((r) => r[2]! < 0.1),
  },
  {
    id: "galaxies",
    every: 10,
    file: "sdss-near.csv",
    url: sdss("class='GALAXY' AND z BETWEEN 0.003 AND 0.2 AND ABS(CHECKSUM(specObjID)) % 10"),
    rows: (t: string) => table(t, ",").filter((r) => r[2]! >= 0.03),
  },
  { id: "far", every: 40, file: "sdss-far.csv", url: sdss("class='GALAXY' AND z BETWEEN 0.2 AND 1.0 AND ABS(CHECKSUM(specObjID)) % 40"), rows: (t: string) => table(t, ",") },
  { id: "quasars", every: 18, file: "sdss-quasars.csv", url: sdss("class='QSO' AND z BETWEEN 0.5 AND 7.1 AND ABS(CHECKSUM(specObjID)) % 18"), rows: (t: string) => table(t, ",") },
] as const;
const sets: GalaxySet[] = [];
const planes: Buffer[] = [];
for (const s of SURVEYS) {
  const places = s.rows((await cached(s.file, s.url)).toString("utf8")).flatMap((r) => {
    const at = placeMpc(r[0]!, r[1]!, r[2]!);
    return at ? [at] : [];
  });
  if (places.length < 1_000) throw new Error(`${s.id}: only ${places.length} rows`);
  const reachMpc = Math.ceil(places.reduce((m, p) => Math.max(m, ...p.map(Math.abs)), 0));
  const plane = Buffer.alloc(places.length * 6);
  places.forEach((p, i) => p.forEach((v, k) => plane.writeInt16LE(Math.round((v / reachMpc) * 32_767), (i * 3 + k) * 2)));
  planes.push(plane);
  sets.push({ id: s.id, count: places.length, every: s.every, reachMpc });
}
writeFileSync(new URL("galaxies.bin", outDir), Buffer.concat(planes));

// --- The Local Group -------------------------------------------------------------------
const lvdb = (await cached("dwarf_all.csv", "https://raw.githubusercontent.com/apace7/local_volume_database/main/data/dwarf_all.csv")).toString("utf8").split(/\r?\n/);
const col = Object.fromEntries(lvdb[0]!.split(",").map((name, i) => [name, i]));
const localGroup: NearbyGalaxy[] = [];
/** Out to here galaxies belong to the Local Group or its edge. */
const LOCAL_KPC = 1_500;
for (const line of lvdb.slice(1)) {
  const f = line.split(",");
  const v = (name: string) => Number.parseFloat(f[col[name]!] ?? "");
  const [kpc, absMag, radiusPc] = [v("distance"), v("M_V"), v("rhalf_physical")];
  if (!(kpc > 0 && kpc <= LOCAL_KPC) || !Number.isFinite(absMag)) continue;
  const n = raDecToSceneUnit(v("ra") / 15, v("dec"), [0, 0, 0]);
  const r = (x: number) => Number(x.toFixed(2));
  localGroup.push({ name: f[col.name!]!, atKpc: [r(n[0] * kpc), r(n[1] * kpc), r(n[2] * kpc)], absMag, radiusKpc: Number.isFinite(radiusPc) ? r(radiusPc / 1000) : 0.3 });
}

// --- The oldest light --------------------------------------------------------------------
const fits = await cached("wmap_ilc_9yr_v5.fits", "https://lambda.gsfc.nasa.gov/data/map/dr5/dfp/ilc/wmap_ilc_9yr_v5.fits");
const NSIDE = 512;
/** Two 2,880-byte headers, then rows of temperature (mK, big-endian float32) and weight. */
const DATA_AT = 5_760;
if (!fits.subarray(0, DATA_AT).includes("NESTED") || fits.length < DATA_AT + 12 * NSIDE * NSIDE * 8) throw new Error("Unexpected WMAP file");
/** HEALPix nested pixel of a direction (Górski et al. 2005, ApJ 622, 759; as healpix_base's zphi2pix). */
function healpixNested(z: number, phi: number): number {
  const tt = (((phi / (Math.PI / 2)) % 4) + 4) % 4;
  const za = Math.abs(z);
  let face: number;
  let ix: number;
  let iy: number;
  if (za <= 2 / 3) {
    const t1 = NSIDE * (0.5 + tt);
    const t2 = NSIDE * z * 0.75;
    const jp = Math.floor(t1 - t2);
    const jm = Math.floor(t1 + t2);
    const ifp = Math.floor(jp / NSIDE);
    const ifm = Math.floor(jm / NSIDE);
    face = ifp === ifm ? (ifp & 3) + 4 : ifp < ifm ? ifp & 3 : (ifm & 3) + 8;
    ix = jm & (NSIDE - 1);
    iy = NSIDE - (jp & (NSIDE - 1)) - 1;
  } else {
    const ntt = Math.min(3, Math.floor(tt));
    const tp = tt - ntt;
    const tmp = NSIDE * Math.sqrt(3 * (1 - za));
    const jp = Math.min(NSIDE - 1, Math.floor(tp * tmp));
    const jm = Math.min(NSIDE - 1, Math.floor((1 - tp) * tmp));
    face = z >= 0 ? ntt : ntt + 8;
    ix = z >= 0 ? NSIDE - jm - 1 : jp;
    iy = z >= 0 ? NSIDE - jp - 1 : jm;
  }
  let pixel = 0;
  for (let b = 0; b < 9; b++) pixel |= (((ix >> b) & 1) << (2 * b)) | (((iy >> b) & 1) << (2 * b + 1));
  return face * NSIDE * NSIDE + pixel;
}
/** J2000 → galactic, rows: centre, l = 90°, north pole (ESA Hipparcos Catalogue vol. 1, eq. 1.5.11). */
const TO_GALACTIC = [
  [-0.0548755604, -0.8734370902, -0.4838350155],
  [0.4941094279, -0.4448296300, 0.7469822445],
  [-0.8676661490, -0.1980763734, 0.4559837762],
] as const;
function temperatureMk(raRad: number, decRad: number): number {
  const c = Math.cos(decRad);
  const v = [c * Math.cos(raRad), c * Math.sin(raRad), Math.sin(decRad)] as const;
  const [x, y, z] = TO_GALACTIC.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) as Vec3;
  return fits.readFloatBE(DATA_AT + healpixNested(z, Math.atan2(y, x)) * 8);
}
// Two checks on the pixel maths: the Cold Spot (l = 209°, b = −57°; Cruz et al. 2005) is cold, and the sky averages to nothing.
const l = (209 * Math.PI) / 180;
const b = (-57 * Math.PI) / 180;
const g = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)] as const;
const e = [0, 1, 2].map((k) => TO_GALACTIC[0][k]! * g[0] + TO_GALACTIC[1][k]! * g[1] + TO_GALACTIC[2][k]! * g[2]) as Vec3;
const coldSpot = temperatureMk(Math.atan2(e[1], e[0]), Math.asin(e[2]));
if (!(coldSpot < -0.08)) throw new Error(`The Cold Spot should be cold, not ${coldSpot} mK`);
/** Layout of milky-way.png: right ascension 0h in the centre, increasing to the left, north up. */
const W = 1_024;
const H = 512;
const RANGE_MK = 0.25;
const grey = new Uint8Array(W * H);
for (let j = 0; j < H; j++) {
  for (let i = 0; i < W; i++) {
    const t = temperatureMk(Math.PI - ((i + 0.5) / W) * 2 * Math.PI, Math.PI / 2 - ((j + 0.5) / H) * Math.PI);
    grey[j * W + i] = Math.max(0, Math.min(255, Math.round((t / RANGE_MK / 2 + 0.5) * 255)));
  }
}
writeFileSync(new URL("oldest-light.png", outDir), encodeGreyPng(W, H, grey));

const data: CosmosData = { format: COSMOS_FORMAT, ground, stars: { count: starRows.length }, galaxies: sets, localGroup };
writeFileSync(new URL("cosmos.json", outDir), `${JSON.stringify(data)}\n`);
console.log(`${starRows.length} stars; ${sets.map((s) => `${s.count} ${s.id} (to ${s.reachMpc} Mpc)`).join(", ")}; ${localGroup.length} galaxies in the Local Group; Cold Spot ${coldSpot.toFixed(3)} mK`);
