/**
 * The star catalogue format in public/data/stars.json, shared by the script that
 * writes it (scripts/fetch-stars.ts) and the browser code that reads it.
 *
 * Source: HYG Database v4.1 (https://github.com/astronexus/HYG-Database), CC BY-SA 4.0.
 * The derived stars.json is also CC BY-SA 4.0.
 *
 * Pure: no DOM, no network, no file system.
 */

import type { ColourTable } from "./blackbody";

export const STAR_CATALOGUE_FORMAT = "vicharan-stars-3";

/**
 * Values per star in `stars`: RA (hours, J2000), Dec (degrees, J2000), V magnitude, spectral class
 * code, temperature (K, from B−V; 0 when B−V is unknown).
 */
export const STAR_STRIDE = 5;

/**
 * Morgan–Keenan classes, in order; the code stored per star is the index here,
 * or SPECTRAL_CLASSES.length for unknown or other (white dwarfs, carbon, Wolf–Rayet).
 */
export const SPECTRAL_CLASSES = ["O", "B", "A", "F", "G", "K", "M"] as const;
export const UNKNOWN_CLASS = SPECTRAL_CLASSES.length;

/** A star with a proper name (HYG `proper`), for the star card. */
export interface NamedStar {
  /** Position of this star in `stars` (star number, not array offset). */
  index: number;
  name: string;
  /** IAU abbreviation of the constellation it lies in (HYG `con`), e.g. "Ori"; "" if not given. */
  constellation: string;
  /** From Hipparcos parallax via HYG; null when unknown. */
  distanceLy: number | null;
  /** Spectral type as listed, e.g. "M2Ib". */
  spect: string;
  /** Luminosity in Suns (HYG `lum`, from absolute magnitude); null when unknown. */
  luminositySun: number | null;
  /** From B−V (Ballesteros 2012); null when B−V is unknown. */
  temperatureK: number | null;
}

export interface StarCatalogue {
  format: typeof STAR_CATALOGUE_FORMAT;
  source: string;
  licence: string;
  magLimit: number;
  count: number;
  /** Flat: [raHours, decDeg, vMag, classCode, temperatureK] × count. */
  stars: number[];
  /** Named stars among `stars`, sorted by name. */
  named: NamedStar[];
  /** Blackbody colours by temperature, for drawing each star (src/sky/blackbody.ts). */
  colours: ColourTable;
}

/** Light-years per parsec: (648000/π au, IAU 2015 B2) ÷ (c × Julian year, IAU). */
export const LY_PER_PC = ((648_000 / Math.PI) * 149_597_870.7) / (299_792.458 * 31_557_600);
const MAX_NAME_LENGTH = 40;

/** Guard for JSON fetched in the browser. A bad file means no stars, never a crash. */
export function isStarCatalogue(data: unknown): data is StarCatalogue {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Record<string, unknown>;
  if (d.format !== STAR_CATALOGUE_FORMAT) return false;
  if (typeof d.source !== "string" || typeof d.licence !== "string") return false;
  if (typeof d.magLimit !== "number" || typeof d.count !== "number") return false;
  const s = d.stars;
  if (!Array.isArray(s) || s.length !== d.count * STAR_STRIDE) return false;
  for (let i = 0; i < s.length; i += STAR_STRIDE) {
    const ra = s[i];
    const dec = s[i + 1];
    const mag = s[i + 2];
    const cls = s[i + 3];
    if (typeof ra !== "number" || !(ra >= 0 && ra < 24)) return false;
    if (typeof dec !== "number" || !(dec >= -90 && dec <= 90)) return false;
    if (typeof mag !== "number" || !Number.isFinite(mag)) return false;
    if (typeof cls !== "number" || !Number.isInteger(cls) || cls < 0 || cls > UNKNOWN_CLASS) return false;
    const tempK = s[i + 4];
    if (typeof tempK !== "number" || !(tempK >= 0 && tempK < 1e6)) return false;
  }
  if (!isColourTable(d.colours)) return false;
  if (!Array.isArray(d.named)) return false;
  return d.named.every((n) => isNamedStar(n, d.count as number));
}

function isColourTable(v: unknown): v is ColourTable {
  if (typeof v !== "object" || v === null) return false;
  const t = v as Record<string, unknown>;
  if (typeof t.minK !== "number" || typeof t.maxK !== "number" || !(t.minK > 0 && t.maxK > t.minK)) return false;
  const rgb = t.rgb;
  return (
    Array.isArray(rgb) &&
    rgb.length >= 6 &&
    rgb.length % 3 === 0 &&
    rgb.every((c) => typeof c === "number" && c >= 0 && c <= 1)
  );
}

function isNamedStar(v: unknown, count: number): boolean {
  if (typeof v !== "object" || v === null) return false;
  const n = v as Record<string, unknown>;
  const positiveOrNull = (x: unknown) => x === null || (typeof x === "number" && Number.isFinite(x) && x > 0);
  return (
    typeof n.index === "number" &&
    Number.isInteger(n.index) &&
    n.index >= 0 &&
    n.index < count &&
    typeof n.name === "string" &&
    n.name.length > 0 &&
    n.name.length <= MAX_NAME_LENGTH &&
    typeof n.constellation === "string" &&
    /^([A-Za-z]{3})?$/.test(n.constellation) &&
    typeof n.spect === "string" &&
    n.spect.length <= MAX_NAME_LENGTH &&
    positiveOrNull(n.distanceLy) &&
    positiveOrNull(n.luminositySun) &&
    positiveOrNull(n.temperatureK)
  );
}

export function spectralClassCode(spect: string): number {
  const i = SPECTRAL_CLASSES.indexOf(spect.trim().charAt(0).toUpperCase() as (typeof SPECTRAL_CLASSES)[number]);
  return i === -1 ? UNKNOWN_CLASS : i;
}

/**
 * Effective temperature in kelvin from the B−V colour index.
 * Ballesteros (2012), "New insights into black bodies", EPL 97 34008, eq. 14.
 * Good to a few per cent for 3,500 K to 10,000 K; rough outside that.
 */
export function temperatureFromBvK(bv: number): number {
  return 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
}

/**
 * Lower temperature bound of each class, kelvin, in SPECTRAL_CLASSES order.
 * Typical main-sequence ranges (Habets & Heintze 1981, A&AS 46, 193).
 */
export const CLASS_MIN_TEMPERATURE_K = [30_000, 10_000, 7_500, 6_000, 5_200, 3_700, 0] as const;

/**
 * A temperature to colour each class by, for the legend and for stars without B−V. Chosen within
 * each range above (the middle, except for the open-ended O and M); stylised.
 */
export const CLASS_TYPICAL_TEMPERATURE_K = [35_000, 20_000, 8_750, 6_750, 5_600, 4_450, 3_200] as const;

/**
 * The temperature to colour a star by, kelvin: its own (0 = unknown), kept inside its class's range
 * so that the class always decides the colour family; without one, the class's typical temperature.
 * Undefined when neither is known.
 */
export function colourTemperatureK(tempK: number, classCode: number): number | undefined {
  const min = CLASS_MIN_TEMPERATURE_K[classCode];
  if (min === undefined) return tempK > 0 ? tempK : undefined;
  if (tempK <= 0) return CLASS_TYPICAL_TEMPERATURE_K[classCode];
  return Math.min(Math.max(tempK, min), CLASS_MIN_TEMPERATURE_K[classCode - 1] ?? Infinity);
}

export function classFromTemperature(tempK: number): number {
  const i = CLASS_MIN_TEMPERATURE_K.findIndex((min) => tempK >= min);
  return i === -1 ? SPECTRAL_CLASSES.length - 1 : i;
}

/**
 * Class code for a star: its listed spectral class, unless the measured B−V colour
 * disagrees by two classes or more (a catalogue error, e.g. HYG v4.1 lists Capella as M1),
 * in which case the class implied by B−V wins. Unknown class falls back to B−V too.
 */
export function resolveClassCode(spect: string, bv: number | undefined): { code: number; overridden: boolean } {
  const listed = spectralClassCode(spect);
  if (bv === undefined || !Number.isFinite(bv)) return { code: listed, overridden: false };
  const fromBv = classFromTemperature(temperatureFromBvK(bv));
  if (listed === UNKNOWN_CLASS) return { code: fromBv, overridden: true };
  if (Math.abs(listed - fromBv) >= 2) return { code: fromBv, overridden: true };
  return { code: listed, overridden: false };
}

/** Splits one CSV line, honouring double quotes ("" is an escaped quote). */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(field);
      field = "";
    } else field += ch;
  }
  out.push(field);
  return out;
}

/**
 * Reduces the HYG CSV to stars at or brighter than `magLimit`, sorted brightest first.
 * Skips the Sun (HYG id 0) and rows with missing position or magnitude.
 * RA/Dec in HYG are J2000 equinox and epoch.
 */
export function reduceHygCsv(
  csv: string,
  magLimit: number,
  source: string,
  colours: ColourTable,
): { catalogue: StarCatalogue; classOverrides: number } {
  const lines = csv.split(/\r?\n/);
  const header = splitCsvLine(lines[0] ?? "");
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i === -1) throw new Error(`HYG CSV has no "${name}" column`);
    return i;
  };
  const iId = col("id");
  const iRa = col("ra");
  const iDec = col("dec");
  const iMag = col("mag");
  const iSpect = col("spect");
  const iBv = col("ci");
  const iProper = col("proper");
  const iDist = col("dist");
  const iLum = col("lum");
  const iCon = col("con");

  type Row = { star: [number, number, number, number, number]; named: Omit<NamedStar, "index"> | null };
  const rows: Row[] = [];
  let classOverrides = 0;
  for (let n = 1; n < lines.length; n++) {
    const line = lines[n];
    if (!line) continue;
    const f = splitCsvLine(line);
    if (f[iId] === "0") continue;
    const mag = Number(f[iMag]);
    const ra = Number(f[iRa]);
    const dec = Number(f[iDec]);
    if (f[iMag] === "" || f[iRa] === "" || f[iDec] === "") continue;
    if (!Number.isFinite(mag) || !Number.isFinite(ra) || !Number.isFinite(dec) || mag > magLimit) continue;
    const bvText = f[iBv] ?? "";
    const cls = resolveClassCode(f[iSpect] ?? "", bvText === "" ? undefined : Number(bvText));
    if (cls.overridden) classOverrides++;
    const bv = bvText === "" ? NaN : Number(bvText);
    // 0 = unknown: no B−V, or a B−V so extreme the formula gives no believable temperature.
    const bvTempK = Number.isFinite(bv) ? temperatureFromBvK(bv) : NaN;
    const tempK = bvTempK >= 1_000 && bvTempK <= 100_000 ? Math.round(bvTempK / 10) * 10 : 0;
    const name = (f[iProper] ?? "").trim();
    const distPc = Number(f[iDist]);
    const lum = Number(f[iLum]);
    rows.push({
      star: [round(ra % 24, 5), round(dec, 4), round(mag, 2), cls.code, tempK],
      named:
        name === "" || name.length > MAX_NAME_LENGTH
          ? null
          : {
              name,
              constellation: /^[A-Za-z]{3}$/.test(f[iCon] ?? "") ? (f[iCon] ?? "") : "",
              // HYG writes 100000 pc for "no parallax".
              distanceLy: Number.isFinite(distPc) && distPc > 0 && distPc < 100_000 ? sig(distPc * LY_PER_PC, 4) : null,
              spect: (f[iSpect] ?? "").trim().slice(0, MAX_NAME_LENGTH),
              luminositySun: Number.isFinite(lum) && lum > 0 ? sig(lum, 3) : null,
              temperatureK: tempK > 0 ? tempK : null,
            },
    });
  }
  rows.sort((a, b) => a.star[2] - b.star[2]);
  // One card per name: components of a pair sharing a name keep the brighter one.
  const seen = new Set<string>();
  const named: NamedStar[] = [];
  rows.forEach((r, index) => {
    if (!r.named || seen.has(r.named.name)) return;
    seen.add(r.named.name);
    named.push({ index, ...r.named });
  });
  named.sort((a, b) => a.name.localeCompare(b.name, "en"));
  return {
    catalogue: {
      format: STAR_CATALOGUE_FORMAT,
      source,
      licence: "CC BY-SA 4.0",
      magLimit,
      count: rows.length,
      stars: rows.flatMap((r) => r.star),
      named,
      colours,
    },
    classOverrides,
  };
}

/** Rounds to `digits` significant figures. */
function sig(x: number, digits: number): number {
  return Number(x.toPrecision(digits));
}

function round(x: number, digits: number): number {
  const k = 10 ** digits;
  return Math.round(x * k) / k;
}
