/**
 * Step 1 of the moon ephemeris: asks JPL Horizons where each moon in moon-list.ts is, at 1,600 scattered times
 * between 2000 and 2050 (TDB; 400 for the small outer moons), and caches the answers in scripts/.cache/moons/. Step 2,
 * make-moon-elements.ts, fits the orbits in src/sky/moon-elements.json to them.
 *
 * Run by hand:  node scripts/fetch-moon-tracks.ts
 *
 * Polite: one request at a time, a pause between them, one per moon (about 450, some 15 minutes), none for
 * moons already cached, so it can be stopped and picked up again.
 * API docs: https://ssd-api.jpl.nasa.gov/doc/horizons_file.html
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { MOONS, OUTER_MOONS } from "./moon-list.ts";

const SAMPLES = 1_600;
/** Enough for the small outer moons, which take months to go round. */
const OUTER_SAMPLES = 400;
const START_JD = 2_451_544.5; // 2000-01-01
const SPAN_DAYS = 18_263; // to 2050-01-01
const dir = new URL("./.cache/moons/", import.meta.url);
mkdirSync(dir, { recursive: true });

/** Scattered, not evenly spaced, so a fast moon's motion can't be mistaken for a slow one's. Repeatable. */
let seed = 20_261_228;
const random = () => {
  seed = (seed * 48_271) % 2_147_483_647;
  return seed / 2_147_483_647;
};
const scattered = (count: number) => Array.from({ length: count }, (_, i) => (START_JD + ((i + random()) / count) * SPAN_DAYS).toFixed(5));
const times = scattered(SAMPLES);
const outerTimes = scattered(OUTER_SAMPLES);

const contact = process.env.VICHARAN_CONTACT;
const userAgent = contact ? `vicharan-data-script (${contact})` : "vicharan-data-script";

/** Where the Pluto system's centre of mass is from Pluto's centre: it sets how Pluto's outer moons are placed. */
const PLUTO_SYSTEM = { name: "Pluto system's centre of mass", id: 9, planetId: 999 };

for (const moon of [...MOONS, PLUTO_SYSTEM, ...OUTER_MOONS]) {
  const file = new URL(`${moon.id}.txt`, dir);
  if (existsSync(file)) continue;
  const at = "outer" in moon ? outerTimes : times;
  const input = `!$$SOF
COMMAND='${moon.id}'
OBJ_DATA='NO'
MAKE_EPHEM='YES'
EPHEM_TYPE='VECTORS'
CENTER='500@${moon.planetId}'
REF_PLANE='FRAME'
REF_SYSTEM='ICRF'
VEC_TABLE='2'
VEC_CORR='NONE'
VEC_LABELS='NO'
OUT_UNITS='KM-D'
CSV_FORMAT='YES'
TIME_TYPE='TDB'
TLIST_TYPE='JD'
TLIST=
${at.map((t) => `'${t}'`).join("\n")}
!$$EOF`;
  const form = new FormData();
  form.set("format", "text");
  form.set("input", new Blob([input], { type: "text/plain" }), "moon.txt");
  const res = await fetch("https://ssd.jpl.nasa.gov/api/horizons_file.api", { method: "POST", headers: { "User-Agent": userAgent }, body: form });
  const text = await res.text();
  const rows = text.split("$$SOE")[1]?.split("$$EOE")[0]?.trim().split("\n") ?? [];
  if (res.ok && text.includes("No ephemeris for target")) {
    // A few tiny moons are too poorly tracked for JPL to predict up to 2050. They stay out.
    console.log(`${moon.name}: ${/No ephemeris for target.*/.exec(text)?.[0]}`);
    continue;
  }
  if (!res.ok || rows.length !== at.length) throw new Error(`${moon.name}: HTTP ${res.status}, ${rows.length} rows\n${text.slice(0, 1500)}`);
  writeFileSync(file, rows.map((r) => r.split(",").map((c) => c.trim()).filter((_, i) => i !== 1).slice(0, 7).join(",")).join("\n"));
  console.log(`${moon.name}: ${rows.length} positions`);
  await new Promise((r) => setTimeout(r, 1000));
}
