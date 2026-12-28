/**
 * Writes public/data/stations.json: today's orbit elements of the International Space Station, Hubble and
 * Tiangong, from CelesTrak (https://celestrak.org/NORAD/documentation/gp-data-formats.php).
 * They age: the deploy workflow runs it on every push and once a day.
 *
 *   node scripts/fetch-stations.ts [--or-from <url>]
 *
 * --or-from: if CelesTrak doesn't answer, take the stations.json at this address when it is newer than
 * the local one. The workflow gives the live site's, which holds the last download that worked.
 *
 * Polite: three requests, one at a time. CelesTrak updates every two hours and asks not to be polled faster.
 */
import { readFileSync, writeFileSync } from "node:fs";
import type { StationData, StationName } from "../src/sky/stations.ts";

const STATIONS: [StationName, number][] = [
  ["International Space Station", 25544],
  ["Hubble Space Telescope", 20580],
  ["Tiangong space station", 48274],
];
const contact = process.env.VICHARAN_CONTACT;
const headers = { "User-Agent": contact ? `vicharan-data-script (${contact})` : "vicharan-data-script" };
const file = new URL("../public/data/stations.json", import.meta.url);
const TIMEOUT_MS = 15_000;
const TRIES = 3;
const PAUSE_MS = 10_000;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** The answer, or an error. Only silence and server errors are worth asking again. */
async function ask(url: string): Promise<Response> {
  for (let i = 1; ; i++) {
    let problem: string;
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.ok) return res;
      problem = `HTTP ${res.status}`;
      if (res.status < 500) i = TRIES;
    } catch (err) {
      problem = err instanceof Error ? `${err.message} ${String(err.cause ?? "")}`.trim() : String(err);
    }
    if (i >= TRIES) throw new Error(`${url}: ${problem}`);
    await wait(PAUSE_MS);
  }
}

async function readStation(name: StationName, id: number): Promise<StationData["stations"][number]> {
  const res = await ask(`https://celestrak.org/NORAD/elements/gp.php?CATNR=${id}&FORMAT=JSON`);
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
  console.log(`${name}: elements of ${new Date(elements.epochUtcMs).toISOString()}`);
  return { name, elements };
}

const save = (data: StationData) => writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`);

/** The published copy at `url`, if it is newer than the local one. The tests check its values before a deploy. */
async function takePublished(url: string): Promise<string> {
  const local = JSON.parse(readFileSync(file, "utf8")) as StationData;
  const published = (await (await ask(url)).json()) as StationData;
  const newer = Date.parse(published.fetchedUtc) > Date.parse(local.fetchedUtc) && published.stations.length === STATIONS.length;
  if (newer) save(published);
  return newer ? published.fetchedUtc : local.fetchedUtc;
}

const orFrom = process.argv.indexOf("--or-from");
const publishedUrl = orFrom === -1 ? undefined : process.argv[orFrom + 1];
try {
  const stations: StationData["stations"] = [];
  for (const [name, id] of STATIONS) {
    if (stations.length > 0) await wait(1000);
    stations.push(await readStation(name, id));
  }
  const fetchedUtc = new Date().toISOString();
  save({ fetchedUtc, stations });
  // "::notice" and "::warning" show on the run's page: https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands
  console.log(`::notice title=Station orbits::Fresh from CelesTrak, ${fetchedUtc}`);
} catch (err) {
  if (!publishedUrl) throw err;
  const usedUtc = await takePublished(publishedUrl);
  console.log(`::warning title=Station orbits::CelesTrak didn't answer (${String(err)}). Using the download of ${usedUtc}`);
}
