/**
 * Constellation figures in public/data/constellations.json, shared by the script that writes it
 * (scripts/make-constellations.ts) and the browser code that reads it.
 *
 * Source: Stellarium "modern" sky culture (skycultures/modern/index.json), "Text and data: CC BY-SA 4.0",
 * by Stellarium's team. Lines join Hipparcos stars; their J2000 positions come from HYG v4.1.
 * Names: the IAU Latin name ("native" in Stellarium) and Stellarium's English gloss.
 *
 * Pure: no DOM, no network, no file system.
 */

export const CONSTELLATIONS_FORMAT = "vicharan-constellations-1";

export interface Constellation {
  /** IAU three-letter abbreviation, e.g. "Ori" (matches HYG's `con`). */
  abbr: string;
  /** IAU name, e.g. "Orion". */
  name: string;
  /** English meaning, e.g. "Hunter"; empty when it is the same as the name. */
  meaning: string;
  /** Line segments, flat: [raHours, decDeg (start), raHours, decDeg (end)] × segments, J2000. */
  segments: number[];
}

export interface ConstellationData {
  format: typeof CONSTELLATIONS_FORMAT;
  source: string;
  licence: string;
  constellations: Constellation[];
}

const MAX_TEXT = 40;

/** Guard for JSON fetched in the browser. A bad file means no constellations, never a crash. */
export function isConstellationData(v: unknown): v is ConstellationData {
  if (typeof v !== "object" || v === null) return false;
  const d = v as Record<string, unknown>;
  if (d.format !== CONSTELLATIONS_FORMAT || typeof d.source !== "string" || typeof d.licence !== "string") return false;
  if (!Array.isArray(d.constellations)) return false;
  return d.constellations.every((c: unknown) => {
    if (typeof c !== "object" || c === null) return false;
    const k = c as Record<string, unknown>;
    if (typeof k.abbr !== "string" || !/^[A-Za-z]{3}$/.test(k.abbr)) return false;
    if (typeof k.name !== "string" || k.name.length === 0 || k.name.length > MAX_TEXT) return false;
    if (typeof k.meaning !== "string" || k.meaning.length > MAX_TEXT) return false;
    const s = k.segments;
    if (!Array.isArray(s) || s.length % 4 !== 0) return false;
    for (let i = 0; i < s.length; i += 2) {
      const ra = s[i];
      const dec = s[i + 1];
      if (typeof ra !== "number" || !(ra >= 0 && ra < 24)) return false;
      if (typeof dec !== "number" || !(dec >= -90 && dec <= 90)) return false;
    }
    return true;
  });
}

/** The parts of a Stellarium sky culture index.json this reads. */
interface StellariumIndex {
  constellations: { id: string; lines: (number | string)[][]; common_name?: { native?: string; english?: string; byname?: string } }[];
}

function isStellariumIndex(v: unknown): v is StellariumIndex {
  if (typeof v !== "object" || v === null) return false;
  const c = (v as Record<string, unknown>).constellations;
  return Array.isArray(c) && c.every((k) => typeof k === "object" && k !== null && typeof k.id === "string" && Array.isArray(k.lines));
}

/**
 * Turns Stellarium's figures (paths of HIP numbers) into segments with J2000 positions.
 * `positionOfHip` gives [raHours, decDeg] for a Hipparcos number, or undefined.
 * Throws if a constellation has no name or a line names a star that isn't found.
 */
export function reduceStellariumFigures(
  index: unknown,
  positionOfHip: (hip: number) => [number, number] | undefined,
  source: string,
): ConstellationData {
  if (!isStellariumIndex(index)) throw new Error("Not a Stellarium sky culture index");
  const constellations = index.constellations.map((k): Constellation => {
    const abbr = k.id.split(" ").pop() ?? "";
    const name = k.common_name?.native ?? "";
    if (!/^[A-Za-z]{3}$/.test(abbr) || name === "") throw new Error(`Constellation without an IAU name: ${k.id}`);
    const gloss = k.common_name?.byname ?? k.common_name?.english ?? "";
    const segments: number[] = [];
    for (const path of k.lines) {
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1];
        const b = path[i];
        const pa = typeof a === "number" ? positionOfHip(a) : undefined;
        const pb = typeof b === "number" ? positionOfHip(b) : undefined;
        if (!pa || !pb) throw new Error(`${abbr}: star ${String(pa ? b : a)} not found`);
        segments.push(...pa, ...pb);
      }
    }
    return { abbr, name, meaning: gloss === name ? "" : gloss, segments };
  });
  constellations.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return { format: CONSTELLATIONS_FORMAT, source, licence: "CC BY-SA 4.0", constellations };
}
