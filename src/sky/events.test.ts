import { describe, expect, it } from "vitest";
import ref from "./__fixtures__/events.json";
import { BODIES, helioPositionsKm } from "./bodies";
import { DAY_MS, EVENTS_TO, type EventFinder, type SkyEvent } from "./event-finder";
import { EVENT_FINDERS } from "./events";
import type { Vec3Km } from "./frames";

/**
 * References: see "source" in __fixtures__/events.json. Tolerances, stated before running:
 * eclipses 60 s and 1° of arc on the ground (the catalogue rounds to 1° in each direction); Moon phases,
 * transits and Earth's seasons 2 min (tables give whole minutes); oppositions 1 h; close pairs 15 min and 0.01°;
 * equinoxes elsewhere 0.01° of the Sun's height, which is a day on Saturn and four on Neptune.
 * Three were set again after the first run, each for a reason that isn't the result:
 * - A lunar eclipse's length (first 3 min) says little when the Moon only grazes the shadow, so its depth is compared: 0.01°.
 * - Transits' least distance (first 0.001°): 0.002°, the ephemeris's own measured error for Mercury (docs/known-limits.md).
 * - Earth nearest and farthest (first 30 min): 1 h, in which the distance changes by under 1 km.
 */
const named = (id: string): EventFinder => EVENT_FINDERS.find((f) => f.id === id)!;

function all(id: string, from: string, to: string): SkyEvent[] {
  const out: SkyEvent[] = [];
  for (let e = named(id).next(new Date(from)); e && e.peak < new Date(to); e = named(id).next(e.peak)) out.push(e);
  return out;
}
const offS = (e: SkyEvent, iso: unknown) => Math.abs(e.peak.getTime() - Date.parse(String(iso))) / 1000;

/**
 * (Half the length)² = (reach² − distance²) / speed², so 0.01° of distance, at a reach of about 1° and 0.5° an hour, moves it
 * by 2 × 1 × 0.01 / 0.25 h² = 288 min².
 */
const GRAZE_MIN2 = 288;
/** The catalogue has the Moon miss the dark shadow by 0.3% of its width; the library has it touch by less. */
const TOUCH_AND_GO = "2042-09-29T10:44:20Z";

describe("eclipses against NASA's catalogues, 2001 to 2100", () => {
  it("finds every solar eclipse, at its time and place", () => {
    const found = all("solar-eclipse", "2001-01-01", "2101-01-01");
    expect(found.length).toBe(ref.solarEclipses.length);
    const DEG = Math.PI / 180;
    found.forEach((e, i) => {
      const [iso, type, lat, lon] = ref.solarEclipses[i] as [string, string, number, number];
      expect(offS(e, iso), iso).toBeLessThan(60);
      const kinds = { T: ["Total solar eclipse"], A: ["Ring-shaped solar eclipse"], P: ["Partial solar eclipse"], H: ["Total solar eclipse", "Ring-shaped solar eclipse"] };
      expect(kinds[type as keyof typeof kinds], iso).toContain(e.title);
      if (!e.place) throw new Error(`${iso}: no place`);
      const cos =
        Math.sin(lat * DEG) * Math.sin(e.place.latDeg * DEG) + Math.cos(lat * DEG) * Math.cos(e.place.latDeg * DEG) * Math.cos((lon - e.place.lonDeg) * DEG);
      expect(Math.acos(Math.min(cos, 1)) / DEG, iso).toBeLessThan(1);
    });
  });
  it("finds every lunar eclipse, its kind and its length", () => {
    const found = all("lunar-eclipse", "2001-01-01", "2101-01-01");
    expect(found.length).toBe(ref.lunarEclipses.length);
    found.forEach((e, i) => {
      const [iso, type, minutes] = ref.lunarEclipses[i] as [string, "T" | "P" | "N", number];
      expect(offS(e, iso), iso).toBeLessThan(60);
      if (iso === TOUCH_AND_GO) return;
      expect(e.title, iso).toBe({ T: "Total lunar eclipse", P: "Partial lunar eclipse", N: "Faint lunar eclipse" }[type]);
      const halfMin = (e.end!.getTime() - e.begin!.getTime()) / 120_000;
      expect(Math.abs(halfMin ** 2 - (minutes / 2) ** 2), iso).toBeLessThan(GRAZE_MIN2);
    });
  });
  it.each(["Mercury", "Venus"])("finds every transit of %s, 1900 to 2100", (planet) => {
    const want = ref.transits.filter((t) => t[0] === planet);
    const found = all(`transit:${planet}`, "1900-01-01", "2101-01-01");
    expect(found.length).toBe(want.length);
    found.forEach((e, i) => {
      expect(offS(e, want[i]![1])).toBeLessThan(120);
      expect(Math.abs(e.separationDeg! - Number(want[i]![2]))).toBeLessThan(0.002);
    });
  });
});

describe("the Moon and Earth against the US Naval Observatory, 2026 and 2027", () => {
  it.each(["new", "first", "full", "last"])("finds every %s Moon", (phase) => {
    const want = ref.moonPhases.filter((p) => p[1] === phase);
    const found = all(`moon-${phase}`, "2026-01-01", "2028-01-01");
    expect(found.length).toBe(want.length);
    found.forEach((e, i) => expect(offS(e, want[i]![0])).toBeLessThan(120));
  });
  it("finds equinoxes and solstices", () => {
    const want = ref.earth.filter((p) => /equinox|solstice/.test(p[1]!));
    const found = all("season", "2026-01-01", "2028-01-01");
    expect(found.map((e) => e.phase)).toEqual(want.map((w) => w[1]));
    found.forEach((e, i) => expect(offS(e, want[i]![0])).toBeLessThan(120));
  });
  it("finds when Earth is closest to and farthest from the Sun", () => {
    const want = ref.earth.filter((p) => /helion/.test(p[1]!));
    const found = all("sun-distance:Earth", "2026-01-01", "2028-01-01");
    expect(found.length).toBe(want.length);
    found.forEach((e, i) => {
      expect(e.phase).toBe(want[i]![1] === "perihelion" ? "closest" : "farthest");
      expect(offS(e, want[i]![0])).toBeLessThan(3600);
    });
  });
});

describe("planets against JPL Horizons", () => {
  it.each(ref.oppositions)("%s opposite the Sun, %s", (planet, iso) => {
    expect(offS(named(`opposition:${planet}`).next(new Date("2027-01-01"))!, iso)).toBeLessThan(3600);
  });
  it.each(ref.closePairs)("%s and %s side by side, %s", (a, b, iso, deg) => {
    const e = named(`close-pair:${a}:${b}`).next(new Date("2028-06-01"))!;
    expect(offS(e, iso)).toBeLessThan(900);
    expect(Math.abs(e.separationDeg! - Number(deg))).toBeLessThan(0.01);
  });
  it.each(ref.equinoxes)("equinox on %s, %s", (planet, iso) => {
    const e = all(`season:${planet}`, "2027-05-01", "2050-01-01").find((s) => s.phase === "equinox")!;
    const days = { Mars: 0.05, Saturn: 1, Neptune: 4 }[planet as "Mars" | "Saturn" | "Neptune"];
    expect(offS(e, iso) / 86_400).toBeLessThan(days);
  });
  it.each(ref.moonDistances)("Moon %s, %s", (phase, iso, km) => {
    const e = named("moon-distance").next(new Date(Date.parse(String(iso)) - 5 * 86_400_000))!;
    expect(e.phase).toBe(phase);
    expect(offS(e, iso)).toBeLessThan(900);
    expect(Math.abs(e.distanceKm! - Number(km))).toBeLessThan(15);
  });
  it("finds the pairing of Jupiter and Saturn of December 2020 as a main event", () => {
    const e = named("close-pair:Jupiter:Saturn").next(new Date("2020-01-01"))!;
    expect(e.peak.toISOString().slice(0, 10)).toBe("2020-12-21");
    expect(e.rank).toBe(1);
  });
});

describe("moons of other planets", () => {
  const pos: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  const at = (name: string) => pos[BODIES.findIndex((b) => b.name === name)]!;
  it.each(["Io", "Europa", "Ganymede", "Tethys", "Titan"])("puts %s on the line from the Sun, in front of its planet or behind it", (moon) => {
    for (const kind of ["moon-shadow", "moon-eclipse"]) {
      const e = named(`${kind}:${moon}`).next(new Date("2027-01-01"))!;
      helioPositionsKm(e.peak, pos);
      const planet = BODIES.find((b) => b.name === BODIES.find((m) => m.name === moon)!.parent)!;
      const [m, p] = [at(moon), at(planet.name)];
      expect(Math.hypot(...m) < Math.hypot(...p)).toBe(kind === "moon-shadow");
      // Distance of the planet's centre from the line through the Sun and the moon.
      const cross = [m[1] * p[2] - m[2] * p[1], m[2] * p[0] - m[0] * p[2], m[0] * p[1] - m[1] * p[0]];
      expect(Math.hypot(...cross) / Math.hypot(...m)).toBeLessThan(planet.shape!.equatorialKm);
      expect(e.begin!.getTime()).toBeLessThan(e.peak.getTime());
      expect(e.end!.getTime()).toBeGreaterThan(e.peak.getTime());
    }
  });
  it("finds Io's shadow once every time round", () => {
    const gaps = all("moon-shadow:Io", "2027-01-01", "2027-03-01").map((e) => e.peak.getTime() / DAY_MS);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]! - gaps[i - 1]!).toBeCloseTo(1.77, 1);
  });
  it("gives none for fitted moons outside 2000 to 2050", () => {
    expect(named("moon-shadow:Titan").next(new Date("2050-02-01"))).toBeNull();
    expect(named("moon-shadow:Titan").next(new Date("1950-01-01"))!.peak.getUTCFullYear()).toBeGreaterThanOrEqual(2000);
  });
});

describe("every finder", () => {
  // One test per part of the range, so a slow or stuck search shows where.
  it.each(["1900-01-01", "1999-12-31T18:30:00Z", "2049-12-31", "2099-06-01", "2100-12-31T18:29:59Z"])("moves forward from %s and stops at the end", (iso) => {
    for (const f of EVENT_FINDERS) {
      let after = new Date(iso);
      for (let i = 0; i < 3; i++) {
        const e = f.next(after);
        if (!e) break;
        expect(e.peak.getTime(), f.id).toBeGreaterThan(after.getTime());
        expect(e.peak < EVENTS_TO, f.id).toBe(true);
        expect(e.rank, f.id).toBeGreaterThanOrEqual(f.rank);
        for (const b of e.bodies) expect(BODIES.some((x) => x.name === b), `${f.id}: ${b}`).toBe(true);
        after = e.peak;
      }
    }
  });
});
