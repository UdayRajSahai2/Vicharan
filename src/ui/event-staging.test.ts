import { describe, expect, it } from "vitest";
import { createEventBook, runNow } from "../sky/event-book";
import { DAY_MS, type EventKind, type SkyEvent } from "../sky/event-finder";
import { EVENT_FINDERS } from "../sky/events";
import { BODIES } from "../sky/bodies";
import { eventsToName } from "./day-notice";
import { eventRows, eventSource, eventWhen, stage } from "./event-staging";
import { clockFrom } from "./event-watch";
import { TOPICS } from "./events-panel";
import { RATES } from "./time-controls";

const book = createEventBook(EVENT_FINDERS, new Date("1900-01-01T00:00:00Z"));
/** The first two events of every finder: every sort there is, in more than one of its forms. */
const samples: SkyEvent[] = EVENT_FINDERS.flatMap((f) => {
  const first = f.next(new Date("2026-12-30T00:00:00Z"));
  const second = first && f.next(first.peak);
  return [first, second].filter((e) => e !== null);
});
const names = new Set(BODIES.map((b) => b.name));

describe("stage", () => {
  it("covers every kind of event", () => {
    const kinds: Record<EventKind, true> = {
      "solar-eclipse": true, "lunar-eclipse": true, transit: true, "moon-phase": true, "moon-distance": true, season: true, "sun-distance": true,
      opposition: true, "sun-conjunction": true, elongation: true, "close-pair": true, "moon-shadow": true, "moon-eclipse": true,
    };
    expect(new Set(samples.map((e) => e.kind))).toEqual(new Set(Object.keys(kinds)));
  });

  it("gives every event a story, a view that exists and a clock that runs through it", () => {
    for (const e of samples) {
      const s = stage(e);
      expect(s.story.length, e.title).toBeGreaterThan(20);
      expect(s[s.best], e.title).not.toBeNull();
      expect(s.space.lineUp.length, e.title).toBeLessThanOrEqual(4);
      for (const name of [s.space.body, ...s.space.lineUp, ...(s.earth ? [s.earth.body] : [])]) expect(names, e.title).toContain(name);
      expect(s.space.travel.frameKm ?? 1, e.title).toBeGreaterThan(0);
      expect(s.earth?.look.fieldDeg ?? 1, e.title).toBeGreaterThan(0);
      for (const shot of [s.space, s.earth]) {
        if (!shot) continue;
        expect(RATES.map((r) => r.rate), e.title).toContain(shot.rate);
        expect(shot.start.getTime(), e.title).toBeLessThanOrEqual(shot.middle.getTime());
        expect(shot.stop.getTime(), e.title).toBeGreaterThanOrEqual(shot.middle.getTime());
        // Long enough to follow, short enough to wait for.
        const lastsS = (shot.stop.getTime() - shot.start.getTime()) / 1000 / shot.rate;
        expect(lastsS, e.title).toBeGreaterThanOrEqual(8);
        expect(lastsS, e.title).toBeLessThanOrEqual(90);
      }
    }
  });

  it("never points the telescope at a planet beside the Sun", () => {
    const far = samples.filter((e) => e.kind === "sun-conjunction");
    expect(far.length).toBeGreaterThan(0);
    for (const e of far) expect(stage(e).earth).toBeNull();
  });

  it("shows a moon's shadow from Earth later than it happens, by the time its light takes", () => {
    const e = samples.find((s) => s.kind === "moon-shadow" && s.bodies[0] === "Jupiter")!;
    const earth = stage(e).earth;
    // Jupiter is 4.0 to 6.5 AU from Earth: 33 to 54 light-minutes.
    if (!earth) throw new Error("no view from Earth");
    const delayMin = (earth.middle.getTime() - e.peak.getTime()) / 60_000;
    expect(delayMin).toBeGreaterThan(32);
    expect(delayMin).toBeLessThan(54.5);
  });
});

describe("what an event says", () => {
  it("never shows NaN, undefined or an empty figure", () => {
    for (const e of samples) {
      const words = [eventWhen(e), eventSource(e), ...eventRows(e).flat()];
      for (const w of words) expect(w, e.title).toMatch(/^(?!.*(NaN|undefined|Infinity)).+$/);
    }
  });

  it("gives only the month where the day isn't known", () => {
    const slow = samples.find((e) => e.slow)!;
    expect(eventWhen(slow)).toMatch(/^About \w+ \d{4}$/);
  });

  it("says how far the clock is from it", () => {
    const e = samples.find((s) => s.kind === "lunar-eclipse")!;
    const shot = stage(e).space;
    expect(clockFrom(e, shot, shot.start)).toBe("15 minutes before it starts");
    expect(clockFrom(e, shot, e.peak)).toBe("at the middle");
    expect(clockFrom(e, shot, shot.stop)).toBe("15 minutes after it ends");
  });
});

describe("the topics of the panel", () => {
  it("all have something to list", () => {
    for (const t of TOPICS) expect(runNow(book.upcoming(new Date("2027-01-01T00:00:00Z"), 1, t.only)).length, t.label).toBe(1);
  });
});

describe("eventsToName", () => {
  /** What is named at a time in India, as someone at `world` sees it. */
  const at = (ist: string, world = "Earth") => {
    const t = new Date(`${ist}+05:30`);
    const around = runNow(book.between(new Date(t.getTime() - 2 * DAY_MS), new Date(t.getTime() + 2 * DAY_MS), { finder: () => true, event: () => true }));
    return eventsToName(around, t, world).map((e) => e.title);
  };

  it("names a total solar eclipse first, and the new Moon that goes with it", () => {
    expect(at("2027-08-02T08:00:00").slice(0, 2)).toEqual(["Total solar eclipse", "New Moon"]);
  });
  it("goes by the day in India", () => {
    // USNO: full Moon on 2026-12-24 at 01:28 UTC, 06:58 in India.
    expect(at("2026-12-24T00:01:00")).toContain("Full Moon");
    expect(at("2026-12-23T23:59:00")).not.toContain("Full Moon");
  });
  it("names the shadows of Jupiter's moons only at Jupiter", () => {
    const shadows = (world: string) => at("2027-02-11T12:00:00", world).filter((t) => t.includes("Jupiter"));
    expect(shadows("Jupiter").length).toBeGreaterThan(0);
    expect(at("2027-02-13T12:00:00", "Earth").some((t) => t.includes("shadow on"))).toBe(false);
  });
  it("names at most three", () => {
    for (let d = 1; d <= 28; d++) expect(at(`2027-02-${String(d).padStart(2, "0")}T12:00:00`, "Jupiter").length).toBeLessThanOrEqual(3);
  });
});
