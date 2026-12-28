/**
 * The colour of a blackbody of a given temperature, as linear sRGB scaled so the brightest
 * channel is 1 (hue only; brightness is set separately from the star's magnitude).
 *
 * Planck's law, weighted by the CIE 1931 2° colour-matching functions (supplied by the caller:
 * scripts/fetch-stars.ts reads them from CVRL's copy of the CIE table), gives XYZ; the matrix below
 * turns XYZ into linear sRGB. Colours outside the sRGB gamut are clipped at 0.
 *
 * Pure: no DOM, no network, no file system.
 */

/** One row of a colour-matching-function table. */
export interface CmfRow {
  nm: number;
  x: number;
  y: number;
  z: number;
}

/** Second radiation constant c2 = hc/k, m·K, from the exact SI values of h, c and k. */
const C2_M_K = (6.62607015e-34 * 299_792_458) / 1.380649e-23;

/**
 * XYZ to linear sRGB (Rec. 709 primaries, D65 white), row-major. Same values as three.js r187
 * `XYZ_TO_LINEAR_REC709` (src/math/ColorManagement.js).
 */
const XYZ_TO_LINEAR_SRGB = [
  3.2409699, -1.5373832, -0.4986108, -0.9692436, 1.8759675, 0.0415551, 0.0556301, -0.203977, 1.0569715,
] as const;

export function blackbodyLinearSrgb(tempK: number, cmf: readonly CmfRow[]): [number, number, number] {
  let X = 0;
  let Y = 0;
  let Z = 0;
  for (const row of cmf) {
    const m = row.nm * 1e-9;
    // Spectral radiance up to a constant factor, which the scaling below removes.
    const radiance = 1 / (m ** 5 * Math.expm1(C2_M_K / (m * tempK)));
    X += radiance * row.x;
    Y += radiance * row.y;
    Z += radiance * row.z;
  }
  const M = XYZ_TO_LINEAR_SRGB;
  const rgb: [number, number, number] = [
    Math.max(0, M[0] * X + M[1] * Y + M[2] * Z),
    Math.max(0, M[3] * X + M[4] * Y + M[5] * Z),
    Math.max(0, M[6] * X + M[7] * Y + M[8] * Z),
  ];
  const max = Math.max(...rgb);
  return [rgb[0] / max, rgb[1] / max, rgb[2] / max];
}

/** Blackbody colours at log-spaced temperatures from minK to maxK, flat [r, g, b] × steps. */
export interface ColourTable {
  minK: number;
  maxK: number;
  rgb: number[];
}

export function buildColourTable(cmf: readonly CmfRow[], minK: number, maxK: number, steps: number): ColourTable {
  const rgb: number[] = [];
  for (let i = 0; i < steps; i++) {
    const t = minK * (maxK / minK) ** (i / (steps - 1));
    for (const c of blackbodyLinearSrgb(t, cmf)) rgb.push(Math.round(c * 1e4) / 1e4);
  }
  return { minK, maxK, rgb };
}

/** Colour at `tempK` (clamped to the table's range), interpolated in log temperature, into `out`. */
export function colourAt(table: ColourTable, tempK: number, out: [number, number, number]): [number, number, number] {
  const steps = table.rgb.length / 3;
  const t = Math.min(Math.max(tempK, table.minK), table.maxK);
  const f = (Math.log(t / table.minK) / Math.log(table.maxK / table.minK)) * (steps - 1);
  const i = Math.min(Math.floor(f), steps - 2);
  const w = f - i;
  for (let c = 0; c < 3; c++) out[c] = table.rgb[i * 3 + c]! * (1 - w) + table.rgb[(i + 1) * 3 + c]! * w;
  return out;
}
