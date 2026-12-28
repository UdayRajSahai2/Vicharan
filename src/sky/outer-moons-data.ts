import type { MoonElements } from "./moon-orbit";
import { MOON_EPOCH_JD_TDB } from "./moons";

/** The hundreds of small outer moons (public/data/outer-moons.json, from scripts/make-moon-elements.ts). Pure. */
export interface OuterMoonData {
  format: "vicharan-outer-moons-1";
  epochJdTdb: number;
  planets: { planet: string; known: number; moons: MoonElements[] }[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isNumber = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const isTerms = (v: unknown) => Array.isArray(v) && v.every((t) => Array.isArray(t) && t.length === 3 && t.every(isNumber));

export function isOuterMoonData(v: unknown): v is OuterMoonData {
  return (
    isRecord(v) &&
    v.format === "vicharan-outer-moons-1" &&
    v.epochJdTdb === MOON_EPOCH_JD_TDB && // moonDays counts from there
    Array.isArray(v.planets) &&
    v.planets.every(
      (p) =>
        isRecord(p) &&
        typeof p.planet === "string" &&
        isNumber(p.known) &&
        Array.isArray(p.moons) &&
        p.moons.every(
          (m) =>
            isRecord(m) &&
            typeof m.name === "string" &&
            m.name.length <= 20 &&
            [m.poleRaDeg, m.poleDecDeg, m.aKm, m.maxErrorKm].every(isNumber) &&
            Array.isArray(m.lambda) &&
            m.lambda.length >= 2 &&
            m.lambda.every(isNumber) &&
            [m.aTerms, m.lambdaTerms, m.zTerms, m.zetaTerms].every(isTerms),
        ),
    )
  );
}
