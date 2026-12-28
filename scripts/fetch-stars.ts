/**
 * Builds public/data/stars.json from the HYG Database (CC BY-SA 4.0).
 *
 * Run by hand (Node 24 runs TypeScript directly):
 *   node scripts/fetch-stars.ts
 *
 * The raw CSV (~34 MB) is downloaded once into scripts/.cache/ (gitignored) and reused.
 * Star colours: Planck's law weighted by the CIE 1931 2° colour-matching functions, from CVRL's copy
 * of the CIE table (http://www.cvrl.org/database/data/cmfs/ciexyz31_1.csv; CIE 2019, DOI
 * 10.25039/CIE.DS.xvudnb9b), also cached. Only the resulting colour table is written to stars.json.
 * Optional: set VICHARAN_CONTACT (an email or URL) to include it in the User-Agent.
 * Source: https://github.com/astronexus/HYG-Database (hyg/CURRENT)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { buildColourTable, type CmfRow } from "../src/sky/blackbody.ts";
import { reduceHygCsv } from "../src/sky/star-catalogue.ts";

const HYG_VERSION = "v4.1";
const HYG_URL = "https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv";
/** Naked-eye limit under a dark sky; gives about 9,000 stars. */
const MAG_LIMIT = 6.5;

const CMF_URL = "http://www.cvrl.org/database/data/cmfs/ciexyz31_1.csv";
/** Colour table: log-spaced from a cool M dwarf to the hottest O stars; colourAt clamps beyond. */
const COLOUR_MIN_K = 2_000;
const COLOUR_MAX_K = 40_000;
const COLOUR_STEPS = 128;

const cacheDir = new URL("./.cache/", import.meta.url);
const cacheFile = new URL("hygdata_v41.csv", cacheDir);
const cmfFile = new URL("ciexyz31_1.csv", cacheDir);

/** Downloads `url` into `file` once; later runs reuse the cached copy. */
async function cached(url: string, file: URL, what: string) {
  if (existsSync(file)) {
    console.log(`Using cached ${what} in scripts/.cache/`);
    return;
  }
  const contact = process.env.VICHARAN_CONTACT;
  const res = await fetch(url, {
    headers: { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" },
  });
  if (!res.ok) throw new Error(`${what} download failed: HTTP ${res.status}`);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(file, await res.text());
  console.log(`Downloaded ${what} into scripts/.cache/`);
}

await cached(HYG_URL, cacheFile, "HYG CSV");
await cached(CMF_URL, cmfFile, "CIE 1931 colour-matching functions");

const cmf: CmfRow[] = readFileSync(cmfFile, "utf8")
  .trim()
  .split(/\r?\n/)
  .map((line) => {
    const [nm, x, y, z] = line.split(",").map(Number);
    return { nm: nm ?? NaN, x: x ?? NaN, y: y ?? NaN, z: z ?? NaN };
  });
if (cmf.length !== 471 || cmf.some((r) => ![r.nm, r.x, r.y, r.z].every(Number.isFinite)) || cmf[195]?.y !== 1) {
  throw new Error("Unexpected CIE table: want 360–830 nm in 1 nm steps with ȳ(555 nm) = 1");
}

const { catalogue, classOverrides } = reduceHygCsv(
  readFileSync(cacheFile, "utf8"),
  MAG_LIMIT,
  `HYG Database ${HYG_VERSION} by David Nash (astronexus), https://github.com/astronexus/HYG-Database`,
  buildColourTable(cmf, COLOUR_MIN_K, COLOUR_MAX_K, COLOUR_STEPS),
);
const outFile = new URL("../public/data/stars.json", import.meta.url);
writeFileSync(outFile, `${JSON.stringify(catalogue)}\n`);
console.log(`Wrote public/data/stars.json: ${catalogue.count} stars, magnitude ≤ ${MAG_LIMIT}`);
console.log(`Spectral class taken from B−V instead of the listed type: ${classOverrides} stars`);
