/**
 * Writes public/data/stations.json: today's orbit elements of the International Space Station, Hubble and
 * Tiangong, from CelesTrak (https://celestrak.org/NORAD/documentation/gp-data-formats.php).
 * They age: run it before every deploy (the deploy workflow does).
 *
 *   node scripts/fetch-stations.ts
 *
 * Polite: three requests, one at a time. CelesTrak updates every two hours and asks not to be polled faster.
 */
import { writeFileSync } from "node:fs";
import type { StationData, StationName } from "../src/sky/stations.ts";

const STATIONS: [StationName, number][] = [
  ["International Space Station", 25544],
  ["Hubble Space Telescope", 20580],
  ["Tiangong space station", 48274],
];
const contact = process.env.VICHARAN_CONTACT;
const headers = { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" };
const out: StationData = { fetchedUtc: new Date().toISOString(), stations: [] };

for (const [name, id] of STATIONS) {
  const res = await fetch(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=JSON`, { headers });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  const [gp] = (await res.json()) as Record<string, unknown>[];
  if (!gp || gp.NORAD_CAT_ID !== id) throw new Error(`${name}: unexpected answer`);
  const n = (key: string) => {
    const v = Number(gp[key]);
    if (!Number.isFinite(v)) throw new Error(`${name}: no ${key}`);
    return v;
  };
  const elements = {
    epochUtcMs: Date.parse(`${String(gp.EPOCH).slice(0, 23)}Z`),
    revPerDay: n("MEAN_MOTION"),
    eccentricity: n("ECCENTRICITY"),
    inclinationDeg: n("INCLINATION"),
    nodeDeg: n("RA_OF_ASC_NODE"),
    argPerigeeDeg: n("ARG_OF_PERICENTER"),
    meanAnomalyDeg: n("MEAN_ANOMALY"),
    bstar: n("BSTAR"),
  };
  if (!Number.isFinite(elements.epochUtcMs)) throw new Error(`${name}: bad EPOCH`);
  out.stations.push({ name, elements });
  console.log(`${name}: elements of ${new Date(elements.epochUtcMs).toISOString()}`);
  await new Promise((r) => setTimeout(r, 1000));
}
writeFileSync(new URL("../public/data/stations.json", import.meta.url), `${JSON.stringify(out, null, 1)}\n`);
