import { describe, expect, it } from "vitest";
import { createEventBook, type EventFilter, runNow } from "./event-book";
import { DAY_MS, type EventFinder, REPEAT_MS, type SkyEvent } from "./event-finder";
import { EVENT_FINDERS } from "./events";

const EARLIEST = new Date("1900-01-01T00:00:00Z");
const group = (g: string): EventFilter => ({ finder: (f) => f.groups.includes(g), event: () => true });
const main: EventFilter = { finder: (f) => f.rank <= 1, event: (e) => e.rank <= 1 };
const ids = (list: { title: string; peak: Date }[]) => list.map((e) => `${e.title} ${e.peak.toISOString().slice(0, 13)}`);

/** A made-up finder: one event every `days` days from 2000, and a count of how often it was asked. */
function every(days: number) {
  let asked = 0;
  const f: EventFinder = {
    id: `every-${days}`,
    groups: ["x"],
    rank: 2,
    next(after) {
      asked++;
      const step = days * DAY_MS;
      const start = Date.UTC(2000, 0, 1);
      const k = Math.floor((after.getTime() + REPEAT_MS - start) / step) + 1;
      return { kind: "season", title: f.id, peak: new Date(start + k * step), bodies: ["Earth"], rank: 2 };
    },
  };
  return { f, asked: () => asked };
}

describe("createEventBook", () => {
  it("lists what comes next, soonest first, across finders", () => {
    const book = createEventBook([every(3).f, every(5).f], EARLIEST);
    const list = runNow(book.upcoming(new Date("2000-01-01"), 5, group("x")));
    expect(list.map((e) => (e.peak.getTime() - Date.UTC(2000, 0, 1)) / DAY_MS)).toEqual([3, 5, 6, 9, 10]);
  });
  it("counts an event at the very start of a stretch and leaves out one at its end", () => {
    const book = createEventBook([every(3).f], EARLIEST);
    const list = runNow(book.between(new Date("2000-01-04"), new Date("2000-01-10"), group("x")));
    expect(list.map((e) => e.peak.getUTCDate())).toEqual([4, 7]);
  });
  it("doesn't search again for what it knows", () => {
    const { f, asked } = every(30);
    const book = createEventBook([f], EARLIEST);
    for (let day = 1; day < 28; day++) runNow(book.between(new Date(Date.UTC(2000, 1, day)), new Date(Date.UTC(2000, 1, day + 1)), group("x")));
    expect(asked()).toBeLessThanOrEqual(2);
  });
  it("looks back as well as forward, and the two agree", () => {
    const book = createEventBook(EVENT_FINDERS, EARLIEST);
    const from = new Date("2026-12-30T10:00:00Z");
    const back = runNow(book.past(from, 12, main));
    expect(back.length).toBe(12);
    const again = runNow(book.upcoming(new Date(back[11]!.peak.getTime() - DAY_MS), 40, main)).filter((e) => e.peak < from);
    expect(ids(again)).toEqual(ids([...back].reverse()));
  });
  it("comes to an end at both ends of the range", () => {
    const book = createEventBook(EVENT_FINDERS, EARLIEST);
    expect(runNow(book.past(new Date("1900-01-02"), 10, main)).length).toBeLessThan(2);
    expect(runNow(book.upcoming(new Date("2100-12-25"), 10, main)).every((e) => e.peak.getUTCFullYear() === 2100)).toBe(true);
  });
  it("finds rare events far back: the last transits of Venus", () => {
    const book = createEventBook(EVENT_FINDERS.filter((f) => f.id === "transit:Venus"), EARLIEST);
    expect(runNow(book.past(new Date("2026-12-30"), 5, group("Venus"))).map((e) => e.peak.getUTCFullYear())).toEqual([2012, 2004]);
  });

  it("gives each event once when two searches from different times take turns", () => {
    const only = { finder: (f: EventFinder) => f.rank <= 2, event: () => true };
    const shared = createEventBook(EVENT_FINDERS, new Date("1900-01-01T00:00:00Z"));
    const list = shared.upcoming(new Date("2027-01-05T06:30:00Z"), 60, only);
    let found: SkyEvent[] = [];
    // Another search starts over from an hour later at every step, as the page's own do when the clock is set.
    for (let step = 0; ; step++) {
      const r = list.next();
      if (r.done) {
        found = r.value;
        break;
      }
      const other = shared.upcoming(new Date(Date.UTC(2020 + (step % 9), 0, 1, step % 24)), 1, only);
      for (let k = 0; k < 40 && !other.next().done; k++);
    }
    const alone = runNow(createEventBook(EVENT_FINDERS, new Date("1900-01-01T00:00:00Z")).upcoming(new Date("2027-01-05T06:30:00Z"), 60, only));
    expect(found.map((e) => e.title)).toEqual(alone.map((e) => e.title));
  }, 20_000);
});
