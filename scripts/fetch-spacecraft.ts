/**
 * Builds public/data/spacecraft.json: daily heliocentric states of deep-space spacecraft from
 * NASA/JPL Horizons, a year either side of the fetch.
 *
 * Run by hand (Node 24 runs TypeScript directly), one of:
 *   node scripts/fetch-spacecraft.ts
 *     Asks Horizons. Needs VICHARAN_CONTACT (an email or URL): JPL's fair-use policy asks for
 *     contact details in the User-Agent. One request at a time, 15 s apart; responses are cached
 *     in scripts/.cache/horizons/ and reused.
 *   node scripts/fetch-spacecraft.ts --from-kaksha <Kaksha>/data/raw/jpl-horizons
 *     Reuses the responses Kaksha's worker already cached (the same request), so no new requests.
 *
 * Request: VECTORS, CENTER 500@10 (Sun's centre), REF_PLANE FRAME + REF_SYSTEM ICRF (equatorial
 * axes), VEC_TABLE 2 (position and velocity), geometric (VEC_CORR NONE), km and km/s, TDB times,
 * one day apart. The same parameters as Kaksha's apps/worker/src/sources/horizons.ts.
 * API docs: https://ssd-api.jpl.nasa.gov/doc/horizons.html
 * Credit (as the Horizons manual asks): Giorgini and JPL SSD, NASA/JPL Horizons On-Line Ephemeris System.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import { SPACECRAFT_FORMAT, type SpacecraftData, type SpacecraftTrack, utcMsFromTdbJd } from "../src/sky/spacecraft-data.ts";

const API = "https://ssd.jpl.nasa.gov/api/horizons.api";
const MIN_SPACING_MS = 15_000;
const DAY_MS = 86_400_000;

/**
 * Kaksha's list (apps/worker/src/sources/horizons.ts) less Mars Reconnaissance Orbiter: it circles
 * Mars in about 2 hours, so daily states can't place it (Kaksha measured 40,000 km of error against
 * an orbit about 3,700 km across). `expect` must appear in the target name Horizons prints.
 */
const SPACECRAFT = [
  { id: -31, name: "Voyager 1", expect: "Voyager 1" },
  { id: -32, name: "Voyager 2", expect: "Voyager 2" },
  { id: -98, name: "New Horizons", expect: "New Horizons" },
  { id: -96, name: "Parker Solar Probe", expect: "Parker Solar Probe" },
  { id: -144, name: "Solar Orbiter", expect: "Solar Orbiter" },
  { id: -121, name: "BepiColombo", expect: "BepiColombo" },
  { id: -61, name: "Juno", expect: "Juno" },
  { id: -28, name: "JUICE", expect: "JUICE" },
  { id: -159, name: "Europa Clipper", expect: "Europa Clipper" },
  { id: -49, name: "Lucy", expect: "Lucy" },
  { id: -255, name: "Psyche", expect: "Psyche" },
  { id: -64, name: "OSIRIS-APEX", expect: "OSIRIS" },
  { id: -37, name: "Hayabusa2", expect: "Hayabusa 2" },
  // Kaksha expects "JWST", which only matches Horizons' "{source: JWST_merged}" suffix, not the name.
  { id: -170, name: "James Webb Space Telescope", expect: "James Webb Space Telescope" },
] as const;

interface Response {
  /** The Horizons API's JSON body, as text. */
  body: string;
  fetchedUtc: string;
}

interface Row {
  jdTdb: number;
  /** x, y, z (km), vx, vy, vz (km/s). */
  state: number[];
}

/** Parses a VECTORS response; columns found by name in the CSV header. Throws on any error. */
function parseVectors(body: string): { targetName: string; rows: Row[] } {
  const json = JSON.parse(body) as { result?: unknown; error?: unknown };
  if (json.error !== undefined) throw new Error(`Horizons error: ${String(json.error).slice(0, 300)}`);
  if (typeof json.result !== "string") throw new Error("Horizons response has no result text");
  const text = json.result;
  const target = /Target body name:\s*(.+?)\s{2,}/.exec(text)?.[1] ?? /Target body name:\s*(.+)/.exec(text)?.[1];
  const soe = text.indexOf("$$SOE");
  const eoe = text.indexOf("$$EOE");
  if (target === undefined || soe < 0 || eoe < soe) throw new Error(`No vector table:\n${text.slice(0, 400)}`);
  const headerLine = text.slice(0, soe).split("\n").reverse().find((l) => l.includes("JDTDB"));
  if (headerLine === undefined) throw new Error("Vector table has no CSV header");
  const header = headerLine.split(",").map((c) => c.trim());
  const idx = ["JDTDB", "X", "Y", "Z", "VX", "VY", "VZ"].map((name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`Vector table has no ${name} column`);
    return i;
  });
  const rows = text
    .slice(soe + 5, eoe)
    .split("\n")
    .filter((l) => l.trim() !== "")
    .map((line) => {
      const cells = line.split(",").map((c) => c.trim());
      const n = idx.map((i) => Number(cells[i]));
      if (n.some((v) => !Number.isFinite(v))) throw new Error(`Row is not numbers: ${line.slice(0, 120)}`);
      return { jdTdb: n[0]!, state: n.slice(1) };
    });
  // Some names end with Horizons' trajectory file, e.g. "{source: psp_merged}"; that isn't the name.
  return { targetName: target.replace(/\s*\{source:.*$/, "").trim(), rows };
}

/** Horizons' "No ephemeris for target … after A.D. 2027-APR-11 …": the day before, as YYYY-MM-DD. */
function lastEphemerisDay(message: string): string | null {
  const m = /No ephemeris for target .* after A\.D\. (\d{4})-([A-Z]{3})-(\d{2})/.exec(message);
  const month = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"].indexOf(m?.[2] ?? "");
  if (!m || month < 0) return null;
  return new Date(Date.UTC(Number(m[1]), month, Number(m[3])) - DAY_MS).toISOString().slice(0, 10);
}

// ---- Source 1: Kaksha's cache -------------------------------------------------------------

/**
 * Kaksha's cache keeps each request in a folder `vectors_<id>_<start>_<stop>`, one gzipped body per
 * fetch, named by its fetch time (e.g. 2026-11-21T14-08-35.046Z.json.gz). Picks the newest daily
 * response that parses (a request that ran past the published ephemeris has a shorter retry beside it).
 */
function fromKaksha(dir: string, id: number): Response {
  const folders = readdirSync(dir).filter((f) => f.startsWith(`vectors_${id}_`) && !f.endsWith("_hourly"));
  const candidates: (Response & { rows: number })[] = [];
  for (const folder of folders) {
    for (const file of readdirSync(join(dir, folder)).filter((f) => f.endsWith(".json.gz"))) {
      const body = gunzipSync(readFileSync(join(dir, folder, file))).toString("utf8");
      const fetchedUtc = file.replace(".json.gz", "").replace(/T(\d\d)-(\d\d)-(\d\d)/, "T$1:$2:$3");
      try {
        candidates.push({ body, fetchedUtc, rows: parseVectors(body).rows.length });
      } catch {
        // An error response (e.g. past the end of the ephemeris); its shorter retry is used instead.
      }
    }
  }
  candidates.sort((a, b) => Date.parse(b.fetchedUtc) - Date.parse(a.fetchedUtc) || b.rows - a.rows);
  const best = candidates[0];
  if (!best || Number.isNaN(Date.parse(best.fetchedUtc))) throw new Error(`No usable Kaksha response for ${id} in ${dir}`);
  return best;
}

// ---- Source 2: Horizons ------------------------------------------------------------------

const cacheDir = new URL("./.cache/horizons/", import.meta.url);
let lastRequestMs = 0;

async function fromHorizons(id: number, contact: string, start: string, stop: string): Promise<Response> {
  const cacheFile = new URL(`vectors_${id}_${start}_${stop}.json`, cacheDir);
  if (existsSync(cacheFile)) return JSON.parse(readFileSync(cacheFile, "utf8")) as Response;
  const q = (v: string) => `'${encodeURIComponent(v)}'`;
  const params = [
    "format=json",
    `COMMAND=${q(String(id))}`,
    `OBJ_DATA=${q("NO")}`,
    `MAKE_EPHEM=${q("YES")}`,
    `EPHEM_TYPE=${q("VECTORS")}`,
    `CENTER=${q("500@10")}`,
    `START_TIME=${q(start)}`,
    `STOP_TIME=${q(stop)}`,
    `STEP_SIZE=${q("1 d")}`,
    `REF_PLANE=${q("FRAME")}`,
    `REF_SYSTEM=${q("ICRF")}`,
    `OUT_UNITS=${q("KM-S")}`,
    `VEC_TABLE=${q("2")}`,
    `VEC_CORR=${q("NONE")}`,
    `CSV_FORMAT=${q("YES")}`,
    `TIME_TYPE=${q("TDB")}`,
  ];
  const wait = lastRequestMs + MIN_SPACING_MS - Date.now();
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastRequestMs = Date.now();
  const res = await fetch(`${API}?${params.join("&")}`, { headers: { "User-Agent": `vicharan-data-script (${contact})` } });
  if (!res.ok) throw new Error(`Horizons ${id}: HTTP ${res.status}`);
  const response: Response = { body: await res.text(), fetchedUtc: new Date().toISOString() };
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(response));
  return response;
}

async function fetchWindow(id: number, contact: string): Promise<Response> {
  const today = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate());
  const start = new Date(today - 365 * DAY_MS).toISOString().slice(0, 10);
  const stop = new Date(today + 365 * DAY_MS).toISOString().slice(0, 10);
  const first = await fromHorizons(id, contact, start, stop);
  const error = (JSON.parse(first.body) as { error?: unknown }).error;
  const shorter = typeof error === "string" ? lastEphemerisDay(error) : null;
  return shorter ? fromHorizons(id, contact, start, shorter) : first;
}

// ---- Build ---------------------------------------------------------------------------------

const kakshaFlag = process.argv.indexOf("--from-kaksha");
const kakshaDir = kakshaFlag >= 0 ? process.argv[kakshaFlag + 1] : undefined;
const contact = process.env.VICHARAN_CONTACT;
if (kakshaFlag >= 0 && !kakshaDir) throw new Error("--from-kaksha needs the path to Kaksha's data/raw/jpl-horizons");
if (!kakshaDir && !contact) {
  throw new Error(
    "Set VICHARAN_CONTACT (an email or URL) to ask Horizons, as JPL's fair-use policy requires, " +
      "or use --from-kaksha <Kaksha>/data/raw/jpl-horizons",
  );
}

const craft: SpacecraftTrack[] = [];
for (const s of SPACECRAFT) {
  const response = kakshaDir ? fromKaksha(kakshaDir, s.id) : await fetchWindow(s.id, contact ?? "");
  const { targetName, rows } = parseVectors(response.body);
  if (!targetName.includes(s.expect)) throw new Error(`${s.name}: Horizons named the target "${targetName}"`);
  const times = rows.map((r) => utcMsFromTdbJd(r.jdTdb));
  const stepMs = times[1]! - times[0]!;
  if (Math.abs(stepMs - DAY_MS) > 1 || times.some((t, i) => Math.abs(t - times[0]! - i * stepMs) > 1)) {
    throw new Error(`${s.name}: states are not one day apart`);
  }
  craft.push({
    name: s.name,
    horizonsId: s.id,
    horizonsName: targetName,
    fetchedUtc: response.fetchedUtc,
    startUtcMs: Math.round(times[0]!),
    stepMs: DAY_MS,
    // 1 km and 1 cm/s: far below the interpolation error (metres for the Voyagers, km elsewhere).
    states: rows.flatMap((r) => [
      ...r.state.slice(0, 3).map((v) => Math.round(v)),
      ...r.state.slice(3).map((v) => Math.round(v * 1e5) / 1e5),
    ]),
  });
  const predicted = times.filter((t) => t > Date.parse(response.fetchedUtc)).length;
  console.log(`${s.name}: ${rows.length} states (${rows.length - predicted} past, ${predicted} predicted)`);
}

const out: SpacecraftData = {
  format: SPACECRAFT_FORMAT,
  source: "NASA/JPL Horizons On-Line Ephemeris System (Giorgini and JPL SSD), https://ssd.jpl.nasa.gov/horizons/",
  craft,
};
writeFileSync(new URL("../public/data/spacecraft.json", import.meta.url), `${JSON.stringify(out)}\n`);
console.log(`Wrote public/data/spacecraft.json: ${craft.length} spacecraft`);
