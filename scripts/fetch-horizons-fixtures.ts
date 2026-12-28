/**
 * Fetches reference position vectors, Earth's sub-solar point and each body's sub-Earth point
 * from JPL Horizons into
 * src/sky/__fixtures__/horizons-vectors.json, for the tests in src/sky/.
 *
 * Run by hand (Node 24 runs TypeScript directly):
 *   node scripts/fetch-horizons-fixtures.ts
 *
 * Polite: one request at a time, a pause between requests, twenty-nine requests in total.
 * Optional: set VICHARAN_CONTACT (an email or URL) to include it in the User-Agent.
 * API docs: https://ssd-api.jpl.nasa.gov/doc/horizons.html
 */
import { mkdirSync, writeFileSync } from "node:fs";

/** Fixed UTC times (Julian dates, UT) the tests compare at: 2026-01-01T00:00Z and 2026-11-21T00:00Z. */
const TIMES_JD_UT = [2461041.5, 2461365.5];

/** target and center are Horizons IDs; `500@N` means the centre of body N. */
const QUERIES = [
  { name: "Mercury", target: "199", center: "500@10" },
  { name: "Venus", target: "299", center: "500@10" },
  { name: "Earth", target: "399", center: "500@10" },
  { name: "Mars", target: "499", center: "500@10" },
  { name: "Jupiter", target: "599", center: "500@10" },
  { name: "Saturn", target: "699", center: "500@10" },
  { name: "Uranus", target: "799", center: "500@10" },
  { name: "Neptune", target: "899", center: "500@10" },
  { name: "Pluto", target: "999", center: "500@10" },
  { name: "Moon", target: "301", center: "500@399" },
  { name: "Io", target: "501", center: "500@599" },
  { name: "Europa", target: "502", center: "500@599" },
  { name: "Ganymede", target: "503", center: "500@599" },
  { name: "Callisto", target: "504", center: "500@599" },
] as const;

const contact = process.env.VICHARAN_CONTACT;
const userAgent = contact ? `vicharan-fixture-script (${contact})` : "vicharan-fixture-script";

async function fetchVectors(target: string, center: string) {
  const params = new URLSearchParams({
    format: "json",
    COMMAND: `'${target}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'VECTORS'",
    CENTER: `'${center}'`,
    REF_PLANE: "'ECLIPTIC'",
    REF_SYSTEM: "'ICRF'",
    VEC_TABLE: "'1'",
    VEC_CORR: "'NONE'",
    OUT_UNITS: "'KM-S'",
    CSV_FORMAT: "'YES'",
    TIME_TYPE: "'UT'",
    TLIST_TYPE: "'JD'",
    TLIST: TIMES_JD_UT.map((jd) => `'${jd}'`).join(" "),
  });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`, {
    headers: { "User-Agent": userAgent },
  });
  if (!res.ok) throw new Error(`Horizons ${target}: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: unknown };
  if (typeof body.result !== "string") throw new Error(`Horizons ${target}: no result text`);
  const block = body.result.split("$$SOE")[1]?.split("$$EOE")[0];
  if (!block) throw new Error(`Horizons ${target}: no $$SOE block\n${body.result.slice(0, 500)}`);
  return block
    .trim()
    .split("\n")
    .map((line) => {
      const cols = line.split(",").map((c) => c.trim());
      const [jd, , x, y, z] = cols;
      const v = [Number(jd), Number(x), Number(y), Number(z)];
      if (v.some((n) => !Number.isFinite(n))) throw new Error(`Horizons ${target}: bad row ${line}`);
      return { jdUt: v[0], xKm: v[1], yKm: v[2], zKm: v[3] };
    });
}

/**
 * Earth's sub-solar point (quantity 15: east longitude and geodetic latitude on ITRF93, degrees).
 * Observer at the Moon's centre, so light-time to Earth is about 1.3 s (under 0.006° of rotation).
 */
async function fetchEarthSubSolar() {
  const params = new URLSearchParams({
    format: "json",
    COMMAND: "'399'",
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'OBSERVER'",
    CENTER: "'500@301'",
    QUANTITIES: "'15'",
    ANG_FORMAT: "'DEG'",
    EXTRA_PREC: "'YES'",
    CSV_FORMAT: "'YES'",
    TIME_TYPE: "'UT'",
    TLIST_TYPE: "'JD'",
    TLIST: TIMES_JD_UT.map((jd) => `'${jd}'`).join(" "),
  });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`, {
    headers: { "User-Agent": userAgent },
  });
  if (!res.ok) throw new Error(`Horizons sub-solar: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: unknown };
  if (typeof body.result !== "string") throw new Error("Horizons sub-solar: no result text");
  const block = body.result.split("$$SOE")[1]?.split("$$EOE")[0];
  if (!block) throw new Error(`Horizons sub-solar: no $$SOE block\n${body.result.slice(0, 500)}`);
  const rows = block.trim().split("\n");
  if (rows.length !== TIMES_JD_UT.length) throw new Error(`Horizons sub-solar: expected ${TIMES_JD_UT.length} rows`);
  return rows.map((line, i) => {
    const cols = line.split(",").map((c) => c.trim());
    const lonDeg = Number(cols[3]);
    const latDeg = Number(cols[4]);
    if (!Number.isFinite(lonDeg) || !Number.isFinite(latDeg)) throw new Error(`Horizons sub-solar: bad row ${line}`);
    return { jdUt: TIMES_JD_UT[i]!, eastLonDeg: lonDeg, geodeticLatDeg: latDeg };
  });
}

/** Bodies whose orientation is checked by their sub-Earth point (quantity 14, observer at Earth's centre). */
const SUB_EARTH = [
  { name: "Sun", target: "10" },
  { name: "Mercury", target: "199" },
  { name: "Venus", target: "299" },
  { name: "Moon", target: "301" },
  { name: "Mars", target: "499" },
  { name: "Jupiter", target: "599" },
  { name: "Saturn", target: "699" },
  { name: "Uranus", target: "799" },
  { name: "Neptune", target: "899" },
  { name: "Pluto", target: "999" },
  { name: "Io", target: "501" },
  { name: "Europa", target: "502" },
  { name: "Ganymede", target: "503" },
  { name: "Callisto", target: "504" },
] as const;

/**
 * Sub-Earth point on `target` as Horizons reports it: the body's orientation at the light-time-
 * retarded instant. Longitude direction and the radii for planetographic latitude come from the header.
 */
async function fetchSubEarth(target: string) {
  const params = new URLSearchParams({
    format: "json",
    COMMAND: `'${target}'`,
    OBJ_DATA: "'NO'",
    MAKE_EPHEM: "'YES'",
    EPHEM_TYPE: "'OBSERVER'",
    CENTER: "'500@399'",
    QUANTITIES: "'14,21'",
    ANG_FORMAT: "'DEG'",
    EXTRA_PREC: "'YES'",
    CSV_FORMAT: "'YES'",
    TIME_TYPE: "'UT'",
    TLIST_TYPE: "'JD'",
    TLIST: TIMES_JD_UT.map((jd) => `'${jd}'`).join(" "),
  });
  const res = await fetch(`https://ssd.jpl.nasa.gov/api/horizons.api?${params}`, {
    headers: { "User-Agent": userAgent },
  });
  if (!res.ok) throw new Error(`Horizons sub-Earth ${target}: HTTP ${res.status}`);
  const body = (await res.json()) as { result?: unknown };
  if (typeof body.result !== "string") throw new Error(`Horizons sub-Earth ${target}: no result text`);
  const text = body.result;
  const frame = /Target pole\/equ\s*:\s*(\S+)\s*\{(East|West)-longitude positive\}/.exec(text);
  const radii = /Target radii\s*:\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(text);
  if (!frame || !radii) throw new Error(`Horizons sub-Earth ${target}: no frame or radii in header`);
  const block = text.split("$$SOE")[1]?.split("$$EOE")[0];
  if (!block) throw new Error(`Horizons sub-Earth ${target}: no $$SOE block`);
  const rows = block.trim().split("\n");
  if (rows.length !== TIMES_JD_UT.length) throw new Error(`Horizons sub-Earth ${target}: expected ${TIMES_JD_UT.length} rows`);
  return {
    frame: frame[1]!,
    eastPositive: frame[2] === "East",
    equatorialRadiusKm: Number(radii[1]),
    polarRadiusKm: Number(radii[3]),
    rows: rows.map((line, i) => {
      const cols = line.split(",").map((c) => c.trim());
      const v = { jdUt: TIMES_JD_UT[i]!, lonDeg: Number(cols[3]), latDeg: Number(cols[4]), lightTimeMin: Number(cols[5]) };
      if (![v.lonDeg, v.latDeg, v.lightTimeMin].every(Number.isFinite)) throw new Error(`Horizons sub-Earth ${target}: bad row ${line}`);
      return v;
    }),
  };
}

const out = {
  source: "NASA/JPL Horizons API (DE441), geometric, no aberration or light-time",
  frame: "Ecliptic of J2000.0 (REF_PLANE=ECLIPTIC, REF_SYSTEM=ICRF), km",
  timeScale: "UT (UTC after 1972)",
  fetched: new Date().toISOString(),
  bodies: {} as Record<string, { center: string; rows: Awaited<ReturnType<typeof fetchVectors>> }>,
  earthSubSolar: {
    source: "NASA/JPL Horizons API (DE441), observer table quantity 15, target 399, center 500@301",
    frame: "ITRF93, east longitude and geodetic latitude, degrees",
    rows: [] as Awaited<ReturnType<typeof fetchEarthSubSolar>>,
  },
  subEarth: {
    source: "NASA/JPL Horizons API, observer table quantities 14 (sub-observer lon/lat) and 21 (light-time), center 500@399",
    note: "Longitude in the direction the header gives; latitude planetographic on the stated radii; orientation at time minus light-time",
    bodies: {} as Record<string, Awaited<ReturnType<typeof fetchSubEarth>>>,
  },
};

for (const q of QUERIES) {
  out.bodies[q.name] = { center: q.center, rows: await fetchVectors(q.target, q.center) };
  console.log(`${q.name}: ok`);
  await new Promise((r) => setTimeout(r, 1000));
}
out.earthSubSolar.rows = await fetchEarthSubSolar();
console.log("Earth sub-solar point: ok");
for (const q of SUB_EARTH) {
  await new Promise((r) => setTimeout(r, 1000));
  out.subEarth.bodies[q.name] = await fetchSubEarth(q.target);
  console.log(`${q.name} sub-Earth point: ok`);
}

const dir = new URL("../src/sky/__fixtures__/", import.meta.url);
mkdirSync(dir, { recursive: true });
writeFileSync(new URL("horizons-vectors.json", dir), `${JSON.stringify(out, null, 2)}\n`);
console.log("Wrote src/sky/__fixtures__/horizons-vectors.json");
