/** The files in public/data/cosmos/, shared by scripts/make-cosmos.ts and the browser code. Pure. */
export const COSMOS_FORMAT = "vicharan-cosmos-1";

/** Where "How big?" starts: Mather Point, on the south rim of the Grand Canyon. Degrees, north and east positive. */
export const PLACE = { latDeg: 36.06175, lonDeg: -112.1077 } as const;

/** The middle of its car park, where the view opens. */
export const CAR_PARK = { latDeg: 36.0601, lonDeg: -112.1092 };

/** A photograph of the ground, in even steps of longitude and latitude. */
export interface GroundPicture {
  file: string;
  /** West, south, east, north, degrees. */
  bbox: readonly [number, number, number, number];
  /** Width on the ground. */
  km: number;
}

/** Galaxies from one survey; places are int16 triples in galaxies.bin, sets one after another. */
export interface GalaxySet {
  id: "nearby" | "galaxies" | "far" | "quasars";
  count: number;
  /** One in this many of the survey's objects is included. */
  every: number;
  /** The place 32,767 stands for, megaparsecs. */
  reachMpc: number;
}

export interface NearbyGalaxy {
  name: string;
  /** From the Sun, kiloparsecs, scene axes. */
  atKpc: readonly [number, number, number];
  /** Absolute magnitude, V. */
  absMag: number;
  /** Radius holding half its light. */
  radiusKpc: number;
}

export interface CosmosData {
  format: typeof COSMOS_FORMAT;
  ground: GroundPicture[];
  stars: { count: number };
  galaxies: GalaxySet[];
  localGroup: NearbyGalaxy[];
}

const isNumbers = (v: unknown, n: number) => Array.isArray(v) && v.length === n && v.every(Number.isFinite);
const isCount = (v: unknown) => Number.isInteger(v) && (v as number) > 0 && (v as number) < 1e6;
const every = (v: unknown, test: (r: Record<string, unknown>) => boolean) =>
  Array.isArray(v) && v.length > 0 && v.every((r) => typeof r === "object" && r !== null && test(r as Record<string, unknown>));

export function isCosmosData(v: unknown): v is CosmosData {
  if (typeof v !== "object" || v === null) return false;
  const d = v as Record<string, unknown>;
  return (
    d.format === COSMOS_FORMAT &&
    every(d.ground, (g) => typeof g.file === "string" && /^ground-\d\.jpg$/.test(g.file) && isNumbers(g.bbox, 4) && Number.isFinite(g.km)) &&
    typeof d.stars === "object" && d.stars !== null && isCount((d.stars as Record<string, unknown>).count) &&
    every(d.galaxies, (s) => ["nearby", "galaxies", "far", "quasars"].includes(s.id as string) && isCount(s.count) && isCount(s.every) && Number.isFinite(s.reachMpc)) &&
    every(d.localGroup, (g) => typeof g.name === "string" && isNumbers(g.atKpc, 3) && Number.isFinite(g.absMag) && Number.isFinite(g.radiusKpc))
  );
}

/** Bytes per star in stars.bin: x, y, z (float32, parsecs from the Sun, scene axes), absolute magnitude and B−V (int8, tenths), each a plane. */
export const STAR_BYTES = 14;
export const GALAXY_BYTES = 6;
