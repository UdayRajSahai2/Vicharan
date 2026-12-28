import { eqjToSceneAxes, type Vec3Km } from "./frames";
import data from "./moon-elements.json";
import { moonOffsetEqjKm, type MoonElements, orbitDirectionEqj } from "./moon-orbit";
import { axesFromPole, type BodyAxes } from "./rotation";

const MS_PER_DAY = 86_400_000;
const JD_UNIX_EPOCH = 2_440_587.5;
/** TDB − UTC, s, since 2017: 32.184 + 37 leap seconds (TDB and TT differ by under 2 ms). */
const TDB_MINUS_UTC_S = 69.184;
export const MOON_EPOCH_JD_TDB: number = data.epochJdTdb;

/** Days (TDB) from the elements' epoch to `date` (UTC). */
export function moonDays(date: Date): number {
  return (date.getTime() + TDB_MINUS_UTC_S * 1000) / MS_PER_DAY + JD_UNIX_EPOCH - MOON_EPOCH_JD_TDB;
}

/** The larger moons and the small inner ones, fitted to JPL Horizons. */
export const MOON_ELEMENTS: readonly MoonElements[] = data.moons;

/** The elements of the moon called `name`. Throws for a name that isn't there: a mistake in the code, not in data. */
export function moonElements(name: string): MoonElements {
  const m = MOON_ELEMENTS.find((e) => e.name === name);
  if (!m) throw new Error(`No orbit for ${name}`);
  return m;
}

/** Time to go round the planet once against the stars, days. */
export function moonPeriodDays(m: MoonElements): number {
  return (2 * Math.PI) / m.lambda[1]!;
}

const quarter: Vec3Km = [0, 0, 0];

/**
 * Axes of a moon that keeps one face to its planet, in scene axes: the prime meridian points at the planet
 * on average (the IAU's convention for such moons) and the pole is square to the orbit. `northFlipped`: the
 * IAU north pole is the one the moon turns clockwise under (Uranus's moons and Triton).
 * Against the IAU's own angles, which sometimes follow a crater instead, this is within 5° (moons.test.ts).
 */
function lockedAxesScene(m: MoonElements, tDays: number, northFlipped: boolean, out: BodyAxes): BodyAxes {
  const flip = northFlipped ? -1 : 1;
  // Where a moon on a perfectly circular orbit would be now, and a quarter turn later.
  orbitDirectionEqj(m, tDays, 0, out.prime);
  orbitDirectionEqj(m, tDays, Math.PI / 2, quarter);
  const [a, b] = [out.prime, quarter];
  const nx = flip * (a[1] * b[2] - a[2] * b[1]);
  const ny = flip * (a[2] * b[0] - a[0] * b[2]);
  const nz = flip * (a[0] * b[1] - a[1] * b[0]);
  eqjToSceneAxes(nx, ny, nz, out.north);
  eqjToSceneAxes(-flip * b[0], -flip * b[1], -flip * b[2], out.east90);
  eqjToSceneAxes(-a[0], -a[1], -a[2], out.prime);
  return out;
}

/** Charon's share of the mass of Pluto and Charon: GM 106.1 of 975.4 km³/s² (JPL PLU060; ratio checked against Horizons). */
const CHARON_MASS_SHARE = 0.10878;
const charon = moonElements("Charon");
const charonOffset: Vec3Km = [0, 0, 0];

/** Where a moon is from its planet's centre, km, in scene axes; `aheadRad` as in moonOffsetEqjKm. */
export function moonOffsetSceneKm(m: MoonElements, tDays: number, out: Vec3Km, aheadRad = 0): Vec3Km {
  moonOffsetEqjKm(m, tDays, out, aheadRad);
  if (m.aroundSystem) {
    moonOffsetEqjKm(charon, tDays, charonOffset);
    for (const k of [0, 1, 2] as const) out[k] += CHARON_MASS_SHARE * charonOffset[k];
  }
  return eqjToSceneAxes(out[0], out[1], out[2], out);
}

/** Phoebe turns once in 9.3 hours, whatever Saturn does: IAU WGCCRE 2015 (NAIF pck00011.tpc, BODY609). */
const PHOEBE = { poleRaDeg: 356.9, poleDecDeg: 77.8, w0Deg: 178.58, wDegPerDay: 931.639 };
const DEG = Math.PI / 180;
const J2000_JD = 2_451_545;

/** Hours a moon takes to turn once, where that is known; null where it isn't, or where the moon tumbles. */
export function moonSpinHours(m: MoonElements): number | null {
  if (m.name === "Phoebe") return (360 / PHOEBE.wDegPerDay) * 24;
  // Hyperion tumbles; Nereid and Pluto's small moons turn at rates that don't match their orbits.
  if (m.name === "Hyperion" || m.name === "Nereid" || m.aroundSystem) return null;
  return moonPeriodDays(m) * 24;
}

/** A fitted moon's body-fixed axes in scene axes. The ones with no known spin are drawn as if they kept one face to the planet. */
export function moonAxesScene(m: MoonElements, tDays: number, northFlipped: boolean, out: BodyAxes): BodyAxes {
  if (m.name !== "Phoebe") return lockedAxesScene(m, tDays, northFlipped, out);
  const d = tDays + MOON_EPOCH_JD_TDB - J2000_JD;
  return axesFromPole(PHOEBE.poleRaDeg * DEG, PHOEBE.poleDecDeg * DEG, ((PHOEBE.w0Deg + PHOEBE.wDegPerDay * d) % 360) * DEG, out);
}
