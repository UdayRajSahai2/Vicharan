/**
 * Writes public/data/missions.json, the Missions panel's list, from:
 * - scripts/mission-list.ts: every craft sent beyond the Moon, the space stations, and what is planned (by hand);
 * - scripts/mission-purposes.ts: what each of the others was for (by hand);
 * - Wikipedia's lists of crewed spaceflights, missions to the Moon and space telescopes (CC BY-SA 4.0,
 *   https://creativecommons.org/licenses/by-sa/4.0/), for names, dates, crews and outcomes;
 * - NASA's Chronology of Lunar and Planetary Exploration (NSSDCA), to check launch dates.
 *
 * Run by hand:  node scripts/make-missions.ts   (10 requests, 1 s apart, cached in scripts/.cache/missions/;
 * delete that folder to refresh. Then read what changed: statuses in mission-list.ts are kept by hand.)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import type { Mission, MissionStatus, Place } from "../src/sky/missions-data.ts";
import { EARTH_ORBIT, PLANNED, WORLDS } from "./mission-list.ts";
import { PURPOSES, SHARED_PURPOSES } from "./mission-purposes.ts";

/** What the lists were last read against by hand. */
const AS_OF = "2026-12-28";

const cache = new URL("./.cache/missions/", import.meta.url);
mkdirSync(cache, { recursive: true });
async function page(file: string, url: string): Promise<string> {
  const at = new URL(file, cache);
  if (!existsSync(at)) {
    const res = await fetch(url, { headers: { "User-Agent": "vicharan-data-script" } });
    if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
    writeFileSync(at, await res.text());
    await new Promise((r) => setTimeout(r, 1000));
  }
  return readFileSync(at, "utf8");
}
const wiki = (title: string) => page(`${title.replace(/[^\w]+/g, "-")}.html`, `https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`);

const ENTITIES: Record<string, string> = { amp: "&", quot: '"', nbsp: " ", ndash: "–", mdash: "—", lt: "<", gt: ">" };
const text = (html: string) =>
  html
    .replace(/<(style|sup|script)[\s\S]*?<\/\1>/g, "")
    .replace(/<span[^>]*display:\s*none[^>]*>[\s\S]*?<\/span>/g, "")
    .replace(/<\/li>|<br\b[^>]*>/g, "; ")
    // A tag, stepping over any ">" inside its quoted attributes.
    .replace(/<\/?[a-z](?:"[^"]*"|'[^']*'|[^"'>])*>/gi, " ")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&(\w+);/g, (all, n: string) => ENTITIES[n] ?? all)
    .replace(/<!--[\s\S]*?-->/g, "") // editors' comments, hidden inside attributes
    .replace(/\s+/g, " ")
    .replace(/ ([,.;)])/g, "$1")
    .replace(/(^[; ]+|[; ]+$)/g, "");
/** Rows of every sortable table on a Wikipedia page, as cell texts. */
const tableRows = (html: string) =>
  [...html.matchAll(/<table[^>]*wikitable[\s\S]*?<\/table>/g)].map((t) =>
    [...t[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map((r) => [...r[0].matchAll(/<t[dh](?:"[^"]*"|[^">])*>([\s\S]*?)<\/t[dh]>/g)].map((c) => text(c[1]!))),
  );

const DATE = /(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* (\d{4})/;
function isoDate(s: string): string | null {
  const m = DATE.exec(s);
  return m ? new Date(Date.parse(`${m[1]} ${m[2]} ${m[3]} UTC`)).toISOString().slice(0, 10) : null;
}

// --- NASA's catalogue, for launch dates ---
const nasa = [...(await page("nssdca.xml", "https://nssdc.gsfc.nasa.gov/planetary/chronology.xml")).matchAll(/<Planetary>([\s\S]*?)<\/Planetary>/g)].map((m) => {
  const field = (f: string) => text(new RegExp(`<${f}>([\\s\\S]*?)</${f}>`).exec(m[1]!)?.[1] ?? "");
  return { name: field("Name"), date: field("Date").slice(0, 10) };
});
const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

const missions: Mission[] = [];
const table = (s: string) => s.trim().split("\n").map((l) => l.split("|").map((c) => c.trim()));
const purposes = new Map(table(PURPOSES).map(([name, text]) => [name!, text!]));
/** What a mission from Wikipedia's lists was for; each text is used once. */
function purpose(name: string): string {
  const own = purposes.get(name);
  purposes.delete(name);
  const text = own ?? SHARED_PURPOSES.find(([names]) => names.test(name))?.[1];
  if (!text) throw new Error(`${name}: say what it was for, in mission-purposes.ts`);
  return text;
}

/** Adds a mission without its empty fields. */
const add = (m: { [K in keyof Mission]: Mission[K] | undefined }) =>
  missions.push(Object.fromEntries(Object.entries(m).filter(([, v]) => v !== undefined && v !== "")) as unknown as Mission);
const STATUS: Record<string, MissionStatus> = { F: "working", E: "ended", L: "lost" };

for (const [name, date, by, places, status, note, catalogue] of table(WORLDS + EARTH_ORBIT.trimStart())) {
  const listed = catalogue === "-" ? undefined : nasa.find((n) => n.name === (catalogue ?? name));
  if (catalogue !== "-" && !listed) throw new Error(`${name}: not in NASA's catalogue under that name`);
  if (listed && daysApart(listed.date, date!) > 1) throw new Error(`${name}: ${date} here, ${listed.date} in NASA's catalogue`);
  add({ name: name!, launched: date!, by: by!, places: places!.split(",") as Place[], status: STATUS[status!]!, note: note! });
}

// --- Crewed flights ---
/** Crews who died in flight. */
const LOST_CREWS = ["Soyuz 1", "Soyuz 11", "STS-51-L", "STS-107"];
const isStation = (cell: string) => /^(ISS|TSS|Tiangong|Mir|Salyut \d|Skylab)/.test(cell);
const crewNames = (cell: string) =>
  cell.replace(/\(\d+\)/g, "").replace(/\s*;[\s;/]*/g, ", ").replace(/^[/ ,]+/, "").replace(/ ,/g, ",").replace(/\s+/g, " ").trim();

const crewed: (Mission & { crew: string; launched: string })[] = [];
for (const years of ["1961–1970", "1971–1980", "1981–1990", "1991–2000", "2001–2010", "2011–2020", "2021–present"]) {
  for (const row of tableRows(await wiki(`List of human spaceflights, ${years}`)).flat()) {
    // Numbered flights reached orbit or 100 km; "—" marks lower ones, and Challenger's last.
    if (!/^\d+$/.test(row[0] ?? "") && !row.some((c) => c.includes("STS-51-L"))) {
      // A second line of the flight above: crew who came home on another ship.
      const last = crewed.at(-1);
      const more = row[0] ?? "";
      if (last && row.slice(1).some((c) => DATE.test(c) || c === "In orbit") && !DATE.test(more) && !/^(—|–|-|$)/.test(more) && !isStation(more)) {
        last.crew += `, ${crewNames(more)}`;
        if (row.includes("In orbit")) last.status = "working";
      }
      continue;
    }
    const at = row.findIndex((c) => DATE.test(c));
    const launched = isoDate(row[at]!)!;
    // "24 February 2011 STS-133, Discovery" or "20 February 1962 Mercury-Atlas 6 (Friendship 7)"
    const [flight = "", ship = ""] = row[at]!.replace(DATE, "").replace(/^[ ,;]+/, "").split(/[,(]/).map((s) => s.replace(")", "").trim());
    const name = flight.startsWith("Flight ") ? `${ship} flight ${flight.slice(7)}` : flight.startsWith("NS ") ? `New Shepard ${flight.slice(3)}` : flight;
    crewed.push({
      name,
      launched,
      places: /^(Apollo (8|1\d)|Artemis II)$/.test(flight) ? ["people", "moon"] : ["people"],
      status: LOST_CREWS.includes(flight) ? "lost" : row.includes("In orbit") ? "working" : "ended",
      // One row has no crew cell: the same pilot as the flight above it.
      crew: at === 1 ? crewed.at(-1)!.crew : crewNames(row[1]!),
      note: purpose(name),
    });
  }
}
for (const m of crewed) add(m);

// --- The Moon ---
/** Craft that only swung past the Moon on the way to somewhere else, or are in the lists above. */
const NOT_MOON = /^(Mariner 10|ISEE-3|Geotail|WIND|HGS-1|Nozomi|WMAP|STEREO|TESS|Jupiter Icy|Brokkr|Chimera|Apollo (8|1\d)|Artemis II$)/;
const MOON_NAMES: Record<string, string> = {
  ARTEMIS: "THEMIS-ARTEMIS",
  SELENE: "Kaguya",
  "LRO & LCROSS": "Lunar Reconnaissance Orbiter",
  "IM-1": "IM-1 Odysseus",
  "IM-2": "IM-2 Athena",
  "Blue Ghost M1": "Blue Ghost Mission 1",
};
const MAKERS: Record<string, string> = {
  "OKB-1": "Soviet Union",
  Lavochkin: "Soviet Union",
  USAF: "United States",
  CNSA: "China",
  CAS: "China",
  ISAS: "Japan",
  JAXA: "Japan",
  ISRO: "India",
  KARI: "South Korea",
  Roscosmos: "Russia",
  "USAF / NASA": "NASA",
};
/** How Wikipedia's Moon list ends each row, and the status that makes it. */
const OUTCOME: Record<string, MissionStatus> = {
  Success: "ended",
  Operational: "working",
  "Partial failure": "ended",
  "Launch failure": "lost",
  "Spacecraft failure": "lost",
};
for (const row of tableRows(await wiki("List of missions to the Moon")).flat()) {
  if (row.length < 7 || !/^\d+$/.test(row[0]!) || NOT_MOON.test(row[1]!)) continue;
  const launched = isoDate(row[2]!);
  const outcome = Object.keys(OUTCOME).find((o) => row.at(-1)!.endsWith(o));
  if (!launched || !outcome) throw new Error(`Moon list: can't read ${row.join(" | ")}`);
  const short = row[1]!.replace(/ \(.*|;.*/, "");
  const name = MOON_NAMES[short] ?? short;
  add({
    name,
    launched,
    by: MAKERS[row[3]!] ?? row[3]!,
    places: ["moon"],
    status: OUTCOME[outcome]!,
    note: purpose(name),
  });
}

// --- Space telescopes ---
/** Instruments carried on a Shuttle flight, a station or a Moon lander, and rocket tests: not craft of their own. */
const NOT_TELESCOPES =
  /Astro [12]|Ultraviolet Camera|Venus Spectral|Spatial Heterodyne|Lunar|ILO-X|Alpha Magnetic|Calorimetric|Lobster|Orion 1|Neutron Star|IKAROS|Low Energy Gamma/;
/** Names too long to read, by how they start. */
const SHORT_NAMES = /^(Cosmic Background|Advanced Sat|Payload for|Highly|Array of|A Broad|Korea Adv|High Energy|Small Astronomy|Low Energy|International Gamma|Astrorivelatore|Nuclear Spec|Hard X|Imaging X|X-ray|Space Variable|Extreme Ultra|Far Ultra|Cosmic Hot|Galaxy Evo|Interface|Colorado|Near Earth|Submill|Dark Matter|Rossi)/;
const seen = new Set<string>();
for (const rows of tableRows(await wiki("List of space telescopes"))) {
  const columns = rows[0]?.length ?? 0;
  if (!rows[0]?.includes("Terminated")) continue;
  for (const row of rows.slice(1)) {
    const full = row[1] ?? "";
    const launched = isoDate(row[3] ?? "");
    if (row.length < columns - 1 || !launched || NOT_TELESCOPES.test(full)) continue;
    const short = /\(([^)]*)\)/.exec(full)?.[1]?.split(",")[0]!.trim();
    const name = (SHORT_NAMES.test(full) && short) || full.replace(/\s*[(;].*/, "").trim();
    // The same telescope is listed once for each kind of light it sees; no two went up on the same day and share four letters.
    const key = `${launched}${full.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const end = row[4] ?? "";
    const working = /^(—|–|-|)$/.test(end);
    const failed = /failed launch|no observations/i.test(row.join(" "));
    add({
      name,
      launched,
      by: row[2]!.replace(/ ?[&/] ?/g, ", ").replace(/ ,/g, ","),
      places: ["telescopes"],
      status: failed ? "lost" : working ? "working" : "ended",
      note: purpose(name),
    });
  }
}

if (purposes.size > 0) throw new Error(`Not in the lists, or there twice: ${[...purposes.keys()].join(", ")}`);
missions.sort((a, b) => a.launched!.localeCompare(b.launched!));
for (const [name, when, by, places, note] of table(PLANNED)) add({ name: name!, when: when!, by: by!, places: places!.split(",") as Place[], status: "planned", note: note! });

writeFileSync(
  new URL("../public/data/missions.json", import.meta.url),
  `{"format":"vicharan-missions-1","asOf":"${AS_OF}","licence":"CC-BY-SA-4.0","missions":[\n${missions.map((m) => JSON.stringify(m)).join(",\n")}\n]}\n`,
);
const count = (f: (m: Mission) => boolean) => missions.filter(f).length;
console.log(
  `${missions.length} missions: ${(["working", "ended", "lost", "planned"] as const).map((s) => `${count((m) => m.status === s)} ${s}`).join(", ")}; ` +
    `${crewed.length} crewed flights`,
);
