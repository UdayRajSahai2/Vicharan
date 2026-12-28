import { existsSync, readFileSync, writeFileSync } from "node:fs";

interface Moon {
  name: string;
  /** JPL/NAIF id. */
  id: number;
  /** What its orbit is measured from: a planet's centre (599), or the Pluto system's centre of mass (9). */
  planetId: number;
  /** A small inner moon, shown as a point of light. */
  small?: true;
  /** One of the hundreds of small outer moons: fewer positions, a lighter fit, loaded only when asked for. */
  outer?: true;
}

/** Moons whose orbits are fitted to JPL's positions. The Moon and Jupiter's four large ones come from astronomy-engine. */
export const MOONS: readonly Moon[] = [
  { name: "Phobos", id: 401, planetId: 499 },
  { name: "Deimos", id: 402, planetId: 499 },
  { name: "Amalthea", id: 505, planetId: 599 },
  { name: "Mimas", id: 601, planetId: 699 },
  { name: "Enceladus", id: 602, planetId: 699 },
  { name: "Tethys", id: 603, planetId: 699 },
  { name: "Dione", id: 604, planetId: 699 },
  { name: "Rhea", id: 605, planetId: 699 },
  { name: "Titan", id: 606, planetId: 699 },
  { name: "Hyperion", id: 607, planetId: 699 },
  { name: "Iapetus", id: 608, planetId: 699 },
  { name: "Phoebe", id: 609, planetId: 699 },
  { name: "Puck", id: 715, planetId: 799 },
  { name: "Miranda", id: 705, planetId: 799 },
  { name: "Ariel", id: 701, planetId: 799 },
  { name: "Umbriel", id: 702, planetId: 799 },
  { name: "Titania", id: 703, planetId: 799 },
  { name: "Oberon", id: 704, planetId: 799 },
  { name: "Proteus", id: 808, planetId: 899 },
  { name: "Triton", id: 801, planetId: 899 },
  { name: "Nereid", id: 802, planetId: 899 },
  { name: "Charon", id: 901, planetId: 999 },
  { name: "Styx", id: 905, planetId: 9 },
  { name: "Nix", id: 902, planetId: 9 },
  { name: "Kerberos", id: 904, planetId: 9 },
  { name: "Hydra", id: 903, planetId: 9 },
  { name: "Metis", id: 516, planetId: 599, small: true },
  { name: "Adrastea", id: 515, planetId: 599, small: true },
  { name: "Thebe", id: 514, planetId: 599, small: true },
  { name: "Pan", id: 618, planetId: 699, small: true },
  { name: "Daphnis", id: 635, planetId: 699, small: true },
  { name: "Atlas", id: 615, planetId: 699, small: true },
  { name: "Prometheus", id: 616, planetId: 699, small: true },
  { name: "Pandora", id: 617, planetId: 699, small: true },
  { name: "Epimetheus", id: 611, planetId: 699, small: true },
  { name: "Janus", id: 610, planetId: 699, small: true },
  { name: "Aegaeon", id: 653, planetId: 699, small: true },
  { name: "Methone", id: 632, planetId: 699, small: true },
  { name: "Anthe", id: 649, planetId: 699, small: true },
  { name: "Pallene", id: 633, planetId: 699, small: true },
  { name: "Telesto", id: 613, planetId: 699, small: true },
  { name: "Calypso", id: 614, planetId: 699, small: true },
  { name: "Helene", id: 612, planetId: 699, small: true },
  { name: "Polydeuces", id: 634, planetId: 699, small: true },
  { name: "Cordelia", id: 706, planetId: 799, small: true },
  { name: "Ophelia", id: 707, planetId: 799, small: true },
  { name: "Bianca", id: 708, planetId: 799, small: true },
  { name: "Cressida", id: 709, planetId: 799, small: true },
  { name: "Desdemona", id: 710, planetId: 799, small: true },
  { name: "Juliet", id: 711, planetId: 799, small: true },
  { name: "Portia", id: 712, planetId: 799, small: true },
  { name: "Rosalind", id: 713, planetId: 799, small: true },
  { name: "Belinda", id: 714, planetId: 799, small: true },
  { name: "Perdita", id: 725, planetId: 799, small: true },
  { name: "Mab", id: 726, planetId: 799, small: true },
  { name: "Cupid", id: 727, planetId: 799, small: true },
  { name: "Naiad", id: 803, planetId: 899, small: true },
  { name: "Thalassa", id: 804, planetId: 899, small: true },
  { name: "Despina", id: 805, planetId: 899, small: true },
  { name: "Galatea", id: 806, planetId: 899, small: true },
  { name: "Larissa", id: 807, planetId: 899, small: true },
  { name: "Hippocamp", id: 814, planetId: 899, small: true },
];

/** JPL's table of every planetary moon it tracks; it says which exist, their ids and their periods. */
const TABLE_URL = "https://ssd.jpl.nasa.gov/sats/elem/";
const table = new URL("./.cache/satellite-mean-elements.html", import.meta.url);
if (!existsSync(table)) {
  const res = await fetch(TABLE_URL, { headers: { "User-Agent": "vicharan-data-script" } });
  if (!res.ok) throw new Error(`JPL moon table: HTTP ${res.status}`);
  writeFileSync(table, await res.text());
}
/** Columns: number, planet, satellite, JPL id, ephemeris, frame, epoch, a, e, ω, M, i, node, period (days), ... */
const rows = [...readFileSync(table, "utf8").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)]
  .map((m) => [...m[1]!.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((c) => c[1]!.replace(/<[^>]+>/g, "").trim()))
  .filter((c) => c.length >= 16 && /^\d+$/.test(c[0]!));

/** Moons JPL lists, per planet. */
export const MOON_COUNTS: Record<string, number> = {};
/** Published periods, days (good to about 1%): where the search for each moon's rate starts. */
export const PERIOD_DAYS: Record<string, number> = {};
export const PLANET_ID: Record<string, number> = { Jupiter: 599, Saturn: 699, Uranus: 799, Neptune: 899 };

/** The small outer moons: everything on an orbit governed by the Sun as much as by the planet, bar Phoebe and Nereid. */
export const OUTER_MOONS: Moon[] = [];
for (const c of rows) {
  const planet = c[1]!;
  const name = c[2]!.replace(/^S(\d{4})_([JSUN])_(\d+)$/, "S/$1 $2 $3").replaceAll("_", " ");
  MOON_COUNTS[planet] = (MOON_COUNTS[planet] ?? 0) + 1;
  PERIOD_DAYS[name] = Number(c[13]);
  const planetId = PLANET_ID[planet];
  if (planetId && c[5] === "ecliptic" && !MOONS.some((m) => m.name === name)) OUTER_MOONS.push({ name, id: Number(c[3]), planetId, outer: true });
}
