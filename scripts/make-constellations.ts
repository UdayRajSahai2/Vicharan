/**
 * Builds public/data/constellations.json: the 88 IAU constellations' stick figures and names.
 *
 *   node scripts/make-constellations.ts
 *
 * Figures and names: Stellarium "modern" sky culture
 * (https://github.com/Stellarium/stellarium/tree/master/skycultures/modern), "Text and data: CC BY-SA 4.0",
 * by Stellarium's team. Downloaded once into scripts/.cache/ (gitignored).
 * Star positions (J2000) for the Hipparcos numbers in the figures: the cached HYG v4.1 CSV
 * (run `pnpm data:stars` first).
 * Optional: set VICHARAN_CONTACT (an email or URL) to include it in the User-Agent.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { reduceStellariumFigures } from "../src/sky/constellations.ts";
import { splitCsvLine } from "../src/sky/star-catalogue.ts";

const INDEX_URL = "https://raw.githubusercontent.com/Stellarium/stellarium/master/skycultures/modern/index.json";
const cacheDir = new URL("./.cache/", import.meta.url);
const indexFile = new URL("stellarium-modern-index.json", cacheDir);
const hygFile = new URL("hygdata_v41.csv", cacheDir);

if (!existsSync(hygFile)) throw new Error("No cached HYG CSV: run `pnpm data:stars` first");
if (!existsSync(indexFile)) {
  const contact = process.env.VICHARAN_CONTACT;
  const res = await fetch(INDEX_URL, {
    headers: { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" },
  });
  if (!res.ok) throw new Error(`Stellarium download failed: HTTP ${res.status}`);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(indexFile, await res.text());
}

// Hipparcos number → [raHours, decDeg], J2000, from HYG.
const lines = readFileSync(hygFile, "utf8").split(/\r?\n/);
const header = splitCsvLine(lines[0] ?? "");
const iHip = header.indexOf("hip");
const iRa = header.indexOf("ra");
const iDec = header.indexOf("dec");
if (iHip === -1 || iRa === -1 || iDec === -1) throw new Error("HYG CSV is missing hip, ra or dec");
const byHip = new Map<number, [number, number]>();
for (let n = 1; n < lines.length; n++) {
  const line = lines[n];
  if (!line) continue;
  const f = splitCsvLine(line);
  if (!f[iHip]) continue;
  byHip.set(Number(f[iHip]), [Math.round((Number(f[iRa]) % 24) * 1e5) / 1e5, Math.round(Number(f[iDec]) * 1e4) / 1e4]);
}

const data = reduceStellariumFigures(
  JSON.parse(readFileSync(indexFile, "utf8")),
  (hip) => byHip.get(hip),
  "Stellarium modern sky culture (Stellarium's team), https://github.com/Stellarium/stellarium; star positions from HYG Database v4.1",
);
writeFileSync(new URL("../public/data/constellations.json", import.meta.url), `${JSON.stringify(data)}\n`);
const segments = data.constellations.reduce((n, c) => n + c.segments.length / 4, 0);
console.log(`Wrote public/data/constellations.json: ${data.constellations.length} constellations, ${segments} line segments`);
