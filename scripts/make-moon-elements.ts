/**
 * Step 2 of the moon ephemeris: fits each larger moon's orbit to the JPL Horizons positions cached by
 * fetch-moon-tracks.ts and writes src/sky/moon-elements.json, read by src/sky/moon-orbit.ts, and the
 * positions held back from the fit to src/sky/__fixtures__/moon-positions.json. The small outer moons get a
 * lighter fit, in public/data/outer-moons.json, which the site loads only when asked to show them.
 *
 * Run by hand (no requests):  node scripts/make-moon-elements.ts [moon names, to try a few without writing]
 *
 * Method. Every position and velocity is turned into orbital elements relative to the planet, in a plane
 * fixed near the moon's mean orbit: size a, mean longitude λ, shape z = e·exp(iϖ) and tilt
 * ζ = sin(i/2)·exp(iΩ). Each is then written as a constant (plus a steady rate for λ) and the few
 * strongest regular wobbles, found one at a time by scanning frequencies: the pulls of the Sun, the
 * planet's flattening and the other moons. One position in five is kept out of the fit to measure the error.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { MOON_COUNTS, MOONS, OUTER_MOONS, PERIOD_DAYS, PLANET_ID } from "./moon-list.ts";

type Complex = [number, number];
/** amplitude · exp(i(rate·t + phase)), rates in rad/day, t in days from EPOCH. */
interface Term { rate: number; re: number; im: number }

const EPOCH_JD_TDB = 2_460_676.5; // 2025-01-01: the middle of the 2000–2050 data
const SPAN_DAYS = 18_263;
const TAU = 2 * Math.PI;
const MAX_TERMS = { a: 5, lambda: 12, z: 10, zeta: 6 };
/** For the outer moons, which the Sun pulls about as hard as their planet does: more wobbles, but larger ones only. */
const OUTER_TERMS = { a: 6, lambda: 14, z: 14, zeta: 6 };
/** A wobble smaller than this share of the orbit's size is left out. */
const SMALLEST = 4e-5;

const round = (x: number, digits: number) => Number(x.toPrecision(digits));

/** Solves the normal equations of a real least-squares fit. */
function solve(columns: Float64Array[], y: Float64Array): number[] {
  const n = columns.length;
  const m = columns.map((c, i) => [
    ...columns.map((d) => dot(c, d)),
    dot(columns[i]!, y),
  ]);
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r]![i]!) > Math.abs(m[p]![i]!)) p = r;
    [m[i], m[p]] = [m[p]!, m[i]!];
    for (let r = 0; r < n; r++) {
      if (r === i) continue;
      const f = m[r]![i]! / m[i]![i]!;
      for (let c = i; c <= n; c++) m[r]![c]! -= f * m[i]![c]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}
const dot = (a: Float64Array, b: Float64Array) => {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i]! * b[i]!;
  return s;
};

/** Σ (re + i·im)·exp(−i·rate·t), the strength of one frequency in a complex series. */
function strength(t: Float64Array, re: Float64Array, im: Float64Array, rate: number): number {
  let x = 0;
  let y = 0;
  for (let k = 0; k < t.length; k++) {
    const c = Math.cos(rate * t[k]!);
    const s = Math.sin(rate * t[k]!);
    x += re[k]! * c + im[k]! * s;
    y += im[k]! * c - re[k]! * s;
  }
  return Math.hypot(x, y) / t.length;
}

/** The strongest frequency, rad/day, near 0 and near ±1, ±2 times the orbital rate (all of them for slow moons). */
function strongest(t: Float64Array, re: Float64Array, im: Float64Array, n: number, real: boolean): number {
  const step = TAU / SPAN_DAYS / 3;
  const zones: [number, number][] = [];
  const top = 2.2 * n;
  if (n < TAU / 3) zones.push([real ? step : -top, top]);
  else for (const k of real ? [0, 1, 2] : [-2, -1, 0, 1, 2]) zones.push([Math.max(k * n - 0.12, real ? step : -Infinity), k * n + 0.12]);
  const size = t.length;
  const [c, s, dc, ds] = Array.from({ length: 4 }, () => new Float64Array(size)) as [Float64Array, Float64Array, Float64Array, Float64Array];
  let best = 0;
  let bestStrength = -1;
  for (const [from, to] of zones) {
    for (let k = 0; k < size; k++) {
      c[k] = Math.cos(from * t[k]!);
      s[k] = Math.sin(from * t[k]!);
      dc[k] = Math.cos(step * t[k]!);
      ds[k] = Math.sin(step * t[k]!);
    }
    for (let rate = from; rate < to; rate += step) {
      let x = 0;
      let y = 0;
      for (let k = 0; k < size; k++) {
        const ck = c[k]!;
        const sk = s[k]!;
        x += re[k]! * ck + im[k]! * sk;
        y += im[k]! * ck - re[k]! * sk;
        c[k] = ck * dc[k]! - sk * ds[k]!;
        s[k] = sk * dc[k]! + ck * ds[k]!;
      }
      const p = x * x + y * y;
      if (p > bestStrength) {
        bestStrength = p;
        best = rate;
      }
    }
  }
  let width = step;
  while (width > 1e-10) {
    const [l, m, r] = [best - width, best, best + width].map((f) => strength(t, re, im, f)) as [number, number, number];
    if (l > m && l > r) best -= width;
    else if (r > m) best += width;
    else width /= 2;
  }
  return best;
}

/** Real series → polynomial (degree 0 to 2) plus terms, each meaning Re(term). */
function fitReal(t: Float64Array, y: Float64Array, degree: number, n: number, maxTerms: number, smallest: number) {
  const poly = Array.from({ length: degree + 1 }, (_, d) => t.map((x) => (x / SPAN_DAYS) ** d));
  const zero = new Float64Array(t.length);
  const rates: number[] = [];
  let solution = solve(poly, y);
  const columns = [...poly];
  const residual = () => y.map((v, k) => v - columns.reduce((s, c, i) => s + c[k]! * solution[i]!, 0));
  for (let i = 0; i < maxTerms; i++) {
    const rest = residual();
    const rate = strongest(t, rest, zero, n, true);
    if (2 * strength(t, rest, zero, rate) < smallest) break;
    rates.push(rate);
    columns.push(t.map((x) => Math.cos(rate * x)), t.map((x) => -Math.sin(rate * x)));
    solution = solve(columns, y);
  }
  return {
    poly: solution.slice(0, degree + 1).map((c, d) => c / SPAN_DAYS ** d),
    terms: rates.map((rate, i): Term => ({ rate, re: solution[degree + 1 + 2 * i]!, im: solution[degree + 2 + 2 * i]! })),
  };
}

/** Complex series → a term at rate `first` (0: a constant) plus the strongest others. */
function fitComplex(t: Float64Array, re: Float64Array, im: Float64Array, n: number, maxTerms: number, smallest: number, first = 0): Term[] {
  let terms: Term[] = [];
  const y = new Float64Array(2 * t.length);
  y.set(re);
  y.set(im, t.length);
  const columns: Float64Array[] = [];
  const add = (rate: number) => {
    const a = new Float64Array(y.length);
    const b = new Float64Array(y.length);
    for (let k = 0; k < t.length; k++) {
      a[k] = b[k + t.length] = Math.cos(rate * t[k]!);
      a[k + t.length] = Math.sin(rate * t[k]!);
      b[k] = -a[k + t.length]!;
    }
    columns.push(a, b);
    const s = solve(columns, y);
    terms = [...terms, { rate, re: 0, im: 0 }].map((term, i) => ({ rate: term.rate, re: s[2 * i]!, im: s[2 * i + 1]! }));
  };
  add(first);
  for (let i = 0; i < maxTerms; i++) {
    const r = new Float64Array(t.length);
    const q = new Float64Array(t.length);
    for (let k = 0; k < t.length; k++) {
      const v = sum(terms, t[k]!);
      r[k] = re[k]! - v[0];
      q[k] = im[k]! - v[1];
    }
    const rate = strongest(t, r, q, n, false);
    if (strength(t, r, q, rate) < smallest) break;
    add(rate);
  }
  return terms;
}

function sum(terms: readonly Term[], t: number): Complex {
  let x = 0;
  let y = 0;
  for (const { rate, re, im } of terms) {
    const c = Math.cos(rate * t);
    const s = Math.sin(rate * t);
    x += re * c - im * s;
    y += re * s + im * c;
  }
  return [x, y];
}

type V = [number, number, number];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const inner = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V): V => a.map((x) => x / Math.hypot(...a)) as V;

/** The direction n that all of `hs` make the same angle with: n·h = constant. */
function coneAxis(hs: readonly V[]): V {
  const columns = [0, 1, 2].map((k) => Float64Array.from(hs, (h) => h[k]!));
  return unit(solve(columns, new Float64Array(hs.length).fill(1)) as V);
}

/** The rate near `about`, rad/day, that keeps longitude − rate·t steadiest. The published periods are good to 1%. */
function steadiestRate(t: Float64Array, longitude: Float64Array, about: number): number {
  let best = about;
  let bestLength = -1;
  for (let off = -2400; off <= 2400; off++) {
    const rate = about + (off * TAU) / SPAN_DAYS / 8;
    let x = 0;
    let y = 0;
    for (let i = 0; i < t.length; i++) {
      x += Math.cos(longitude[i]! - rate * t[i]!);
      y += Math.sin(longitude[i]! - rate * t[i]!);
    }
    if (Math.hypot(x, y) > bestLength) {
      bestLength = Math.hypot(x, y);
      best = rate;
    }
  }
  return best;
}

function fitMoon(moon: (typeof MOONS)[number]) {
  const rows = readFileSync(new URL(`./.cache/moons/${moon.id}.txt`, import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.split(",").map(Number))
    .map((c) => ({ t: c[0]! - EPOCH_JD_TDB, r: c.slice(1, 4) as V, v: c.slice(4, 7) as V }));
  // The plane: square to the mean angular momentum. x points at its ascending node on the J2000 equator.
  // Triton's orbit swings right round Neptune's axis in 688 years, so its plane is square to the axis of that cone.
  const pole = moon.name === "Triton" ? coneAxis(rows.map(({ r, v }) => unit(cross(r, v)))) : unit(rows.reduce<V>((s, { r, v }) => {
    const h = unit(cross(r, v));
    return [s[0] + h[0], s[1] + h[1], s[2] + h[2]];
  }, [0, 0, 0]));
  const ex = unit([-pole[1], pole[0], 0]);
  const ey = cross(pole, ex);

  // The planet's pull that makes the orbit's mean size and speed agree; it absorbs the planet's flattening.
  const meanSpeed2 = rows.reduce((s, { v }) => s + inner(v, v), 0) / rows.length;
  const meanInverseR = rows.reduce((s, { r }) => s + 1 / Math.hypot(...r), 0) / rows.length;
  const gm = meanSpeed2 / meanInverseR;

  const size = rows.length;
  const t = Float64Array.from(rows, (r) => r.t);
  const [a, lambda, k, h, q, p] = Array.from({ length: 6 }, () => new Float64Array(size)) as Float64Array[];
  rows.forEach(({ r, v }, i) => {
    const R: V = [inner(r, ex), inner(r, ey), inner(r, pole)];
    const U: V = [inner(v, ex), inner(v, ey), inner(v, pole)];
    const w = cross(R, U);
    const W = unit(w);
    const rr = Math.hypot(...R);
    a![i] = 1 / (2 / rr - inner(U, U) / gm);
    // Equinoctial frame: f, g in the orbit, turned from x, y by the tilt alone.
    const P = W[0] / (1 + W[2]);
    const Q = -W[1] / (1 + W[2]);
    const d = 1 + P * P + Q * Q;
    const f: V = [(1 - P * P + Q * Q) / d, (2 * P * Q) / d, (-2 * P) / d];
    const g: V = [(2 * P * Q) / d, (1 + P * P - Q * Q) / d, (2 * Q) / d];
    const c = cross(U, w);
    const e: V = [c[0] / gm - R[0] / rr, c[1] / gm - R[1] / rr, c[2] / gm - R[2] / rr];
    k![i] = inner(e, f);
    h![i] = inner(e, g);
    const s2 = Math.sqrt(1 / d); // cos(i/2)
    q![i] = Q * s2;
    p![i] = P * s2;
    const ecc = Math.hypot(k![i]!, h![i]!);
    const varpi = Math.atan2(h![i]!, k![i]!);
    const trueLon = Math.atan2(inner(R, g), inner(R, f));
    const nu = trueLon - varpi;
    const E = 2 * Math.atan2(Math.sqrt(1 - ecc) * Math.sin(nu / 2), Math.sqrt(1 + ecc) * Math.cos(nu / 2));
    lambda![i] = varpi + E - ecc * Math.sin(E);
  });

  // λ minus a steady turn, followed from one sample to the next (at most 23 days apart) so it never jumps a lap.
  const n = steadiestRate(t, lambda!, TAU / PERIOD_DAYS[moon.name]!);
  const flat = new Float64Array(size);
  for (let i = 0; i < size; i++) {
    const before = i === 0 ? 0 : flat[i - 1]!;
    const x = lambda![i]! - n * t[i]!;
    flat[i] = x - TAU * Math.round((x - before) / TAU);
  }

  const train = rows.map((_, i) => i).filter((i) => i % 5 !== 2);
  const pick = (s: Float64Array) => Float64Array.from(train, (i) => s[i]!);
  const T = pick(t);
  const meanA = a!.reduce((s, x) => s + x, 0) / size;
  // Phobos is falling inwards and speeding up; the others' drift is too small to tell from slow wobbles.
  const terms = moon.outer ? OUTER_TERMS : MAX_TERMS;
  const smallest = moon.outer ? 4e-4 : SMALLEST;
  const L = fitReal(T, pick(flat), moon.name === "Phobos" ? 2 : 1, n, terms.lambda, smallest);
  const A = fitReal(T, pick(a!).map((x) => x / meanA), 0, n, terms.a, smallest);
  const Z = fitComplex(T, pick(k!), pick(h!), n, terms.z, smallest);
  const S = fitComplex(T, pick(q!), pick(p!), n, terms.zeta, smallest / 2, moon.name === "Triton" ? strongest(T, pick(q!), pick(p!), n, false) : 0);

  const [rateDigits, digits] = moon.outer ? [7, 4] : [11, 6];
  const pack = (list: Term[]) => list.map(({ rate, re, im }) => [round(rate, rateDigits), round(re, digits), round(im, digits)]);
  return {
    elements: {
      name: moon.name,
      poleRaDeg: round((Math.atan2(pole[1], pole[0]) * 360) / TAU, 9),
      poleDecDeg: round((Math.asin(pole[2]) * 360) / TAU, 9),
      aKm: round(meanA * A.poly[0]!, 9),
      aTerms: pack(A.terms),
      lambda: [round(L.poly[0]!, 9), round(n + L.poly[1]!, 14), ...(L.poly[2] === undefined ? [] : [round(L.poly[2], 6)])],
      lambdaTerms: pack(L.terms),
      zTerms: pack(Z),
      zetaTerms: pack(S),
    },
    held: rows.filter((_, i) => i % 5 === 2),
  };
}

const { moonOffsetEqjKm } = await import("../src/sky/moon-orbit.ts");

function measuredMoon(moon: (typeof MOONS)[number]) {
  const { elements, held } = fitMoon(moon);
  const errors = held.map(({ t, r }) => {
    const p = moonOffsetEqjKm(elements, t, [0, 0, 0]);
    return Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]);
  });
  const maxErrorKm = Math.ceil(Math.max(...errors));
  const share = maxErrorKm / elements.aKm;
  if (!moon.outer) console.log(`${moon.name.padEnd(10)} largest error ${String(maxErrorKm).padStart(7)} km, ${(100 * share).toFixed(3)}% of its orbit${share > WORST_SHARE ? ": left out" : ""}`);
  return {
    share,
    planetId: moon.planetId,
    elements: { ...elements, maxErrorKm, ...(moon.small && { smallMoonOf: Object.keys(PLANET_ID).find((p) => PLANET_ID[p] === moon.planetId)! }), ...(moon.planetId === 9 && { aroundSystem: true }) },
    fixture: held.filter((_, i) => i % (moon.small ? 160 : 40) === 20).map(({ t, r }) => [t + EPOCH_JD_TDB, ...r.map((x) => round(x, 9))]),
  };
}
type Measured = ReturnType<typeof measuredMoon>;

/** A moon placed worse than this share of its orbit is left out. */
const WORST_SHARE = 0.05;
/** The outer moons are dots around a planet, seen from far away: a tenth of the orbit still shows the right swarm. */
const WORST_OUTER_SHARE = 0.1;
const WORKERS = 6;

const ALL = [...MOONS, ...OUTER_MOONS];
if (!isMainThread) {
  parentPort!.postMessage((workerData as string[]).map((name) => measuredMoon(ALL.find((m) => m.name === name)!)));
} else {
  const only = process.argv.slice(2);
  const names = ALL.filter((m) => (only.length === 0 || only.includes(m.name)) && existsSync(new URL(`./.cache/moons/${m.id}.txt`, import.meta.url))).map((m) => m.name);
  const parts = await Promise.all(
    Array.from({ length: Math.min(WORKERS, names.length) }, (_, w) =>
      new Promise<Measured[]>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url), { workerData: names.filter((_, i) => i % WORKERS === w) });
        worker.on("message", resolve);
        worker.on("error", reject);
      }),
    ),
  );
  const isOuter = (m: Measured) => OUTER_MOONS.some((o) => o.name === m.elements.name);
  const all = parts.flat();
  const found = all.filter((m) => !isOuter(m) && m.share <= WORST_SHARE);
  const outer = all.filter((m) => isOuter(m) && m.share <= WORST_OUTER_SHARE);
  const shares = outer.map((m) => m.share).sort((a, b) => a - b);
  console.log(`outer moons: ${outer.length} of ${all.filter(isOuter).length} kept; largest error, share of the orbit: median ${shares[shares.length >> 1]?.toFixed(4)}, worst ${shares.at(-1)?.toFixed(4)}`);
  found.sort((a, b) => names.indexOf(a.elements.name) - names.indexOf(b.elements.name));
  if (only.length === 0) {
    const planets = Object.entries(PLANET_ID).map(([planet, id]) => ({
      planet,
      known: MOON_COUNTS[planet],
      moons: outer.filter((m) => m.planetId === id).map((m) => m.elements),
    }));
    writeFileSync(
      new URL("../public/data/outer-moons.json", import.meta.url),
      `${JSON.stringify({ format: "vicharan-outer-moons-1", source: "Fitted to NASA/JPL Horizons, 2000 to 2050", epochJdTdb: EPOCH_JD_TDB, planets })}\n`,
    );
    writeFileSync(
      new URL("../src/sky/moon-elements.json", import.meta.url),
      `{\n"source": "Fitted to NASA/JPL Horizons, 2000 to 2050, by scripts/make-moon-elements.ts",\n"epochJdTdb": ${EPOCH_JD_TDB},\n"moons": [\n${found.map((m) => JSON.stringify(m.elements)).join(",\n")}\n]\n}\n`,
    );
    writeFileSync(
      new URL("../src/sky/__fixtures__/moon-positions.json", import.meta.url),
      `${JSON.stringify({ source: "NASA/JPL Horizons, geometric, planet-centred (Pluto's four outer moons: from the system's centre of mass), ICRF equator, km; rows [JD TDB, x, y, z], none used in the fit", moons: Object.fromEntries(found.map((m) => [m.elements.name, m.fixture])) })}\n`,
    );
  }
}
