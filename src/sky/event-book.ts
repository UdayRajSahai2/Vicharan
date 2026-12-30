import { DAY_MS, type EventFinder, REPEAT_MS, type SkyEvent } from "./event-finder";

/**
 * Asks many finders at once: what comes next, what came before, what is on around a time. Remembers what it
 * found, so asking again as the clock moves on is quick. The answers are generators that yield often (a
 * search can take some milliseconds), so the page can spread the work over frames: see ui/in-slices.ts.
 */
export interface EventBook {
  /** The next `count` events after `after`, soonest first. */
  upcoming(after: Date, count: number, only: EventFilter): Generator<void, SkyEvent[]>;
  /** The last `count` events before `before`, latest first. */
  past(before: Date, count: number, only: EventFilter): Generator<void, SkyEvent[]>;
  /** Every event with its middle from `from` up to `to`, soonest first. */
  between(from: Date, to: Date, only: EventFilter): Generator<void, SkyEvent[]>;
}

export interface EventFilter {
  finder: (f: EventFinder) => boolean;
  event: (e: SkyEvent) => boolean;
}

/** What one finder has found so far: every event after `fromMs`, up to and including `toMs`. */
interface Page {
  fromMs: number;
  toMs: number;
  events: SkyEvent[];
}

/** The past is searched in stretches this long, growing to the longest. */
const FIRST_STRETCH_MS = 120 * DAY_MS;
const LONGEST_STRETCH_MS = 8 * 365.25 * DAY_MS;
/** Where moons are among them: each can have hundreds of events a year. */
const LONGEST_MOON_STRETCH_MS = 365.25 * DAY_MS;

const byTime = (a: SkyEvent, b: SkyEvent) => a.peak.getTime() - b.peak.getTime();

/** `earliest`: no event before this is looked for. */
export function createEventBook(finders: readonly EventFinder[], earliest: Date): EventBook {
  const book = new Map<string, Page>();

  /** The first event of a finder after `ms`, or null. */
  function nextAfter(pages: Map<string, Page>, f: EventFinder, ms: number): SkyEvent | null {
    let page = pages.get(f.id);
    // Nothing repeats within REPEAT_MS, so just past the last event found is still known ground.
    if (!page || ms < page.fromMs || ms > page.toMs + (page.events.length > 0 ? REPEAT_MS : 0)) {
      page = { fromMs: ms, toMs: ms, events: [] };
      pages.set(f.id, page);
    }
    const known = page.events.find((e) => e.peak.getTime() > ms);
    if (known || page.toMs === Infinity) return known ?? null;
    // Finders skip REPEAT_MS after the time given: right after an event, but not at the start of a page.
    const e = f.next(new Date(page.events.length > 0 ? page.toMs : page.toMs - REPEAT_MS));
    if (e) page.events.push(e);
    page.toMs = e ? e.peak.getTime() : Infinity;
    return e;
  }

  /**
   * The one after an event. Another search may have started the page over since, and found the same event again some
   * seconds or minutes later than before, so it is looked for from REPEAT_MS on.
   */
  const following = (pages: Map<string, Page>, f: EventFinder, e: SkyEvent) => nextAfter(pages, f, e.peak.getTime() + REPEAT_MS);

  function* between(pages: Map<string, Page>, fromMs: number, toMs: number, only: EventFilter): Generator<void, SkyEvent[]> {
    const out: SkyEvent[] = [];
    for (const f of finders) {
      if (!only.finder(f)) continue;
      for (let e = nextAfter(pages, f, fromMs - 1); e && e.peak.getTime() < toMs; e = following(pages, f, e)) {
        if (only.event(e)) out.push(e);
        yield;
      }
      yield;
    }
    return out.sort(byTime);
  }

  return {
    *upcoming(after, count, only) {
      const heads: { f: EventFinder; e: SkyEvent }[] = [];
      for (const f of finders) {
        if (!only.finder(f)) continue;
        const e = nextAfter(book, f, after.getTime());
        if (e) heads.push({ f, e });
        yield;
      }
      const out: SkyEvent[] = [];
      while (out.length < count && heads.length > 0) {
        const first = heads.reduce((a, b) => (byTime(b.e, a.e) < 0 ? b : a));
        if (only.event(first.e)) out.push(first.e);
        const e = following(book, first.f, first.e);
        if (e) first.e = e;
        else heads.splice(heads.indexOf(first), 1);
        yield;
      }
      return out;
    },
    *past(before, count, only) {
      const longest = finders.some((f) => only.finder(f) && f.rank === 3) ? LONGEST_MOON_STRETCH_MS : LONGEST_STRETCH_MS;
      let out: SkyEvent[] = [];
      let toMs = before.getTime();
      for (let stretchMs = FIRST_STRETCH_MS; out.length < count && toMs > earliest.getTime(); stretchMs = Math.min(stretchMs * 2, longest)) {
        const fromMs = Math.max(toMs - stretchMs, earliest.getTime());
        // Pages of its own, so what is known about the time shown is kept.
        out = [...out, ...(yield* between(new Map(), fromMs, toMs, only)).reverse()];
        toMs = fromMs;
      }
      return out.slice(0, count);
    },
    between: (from, to, only) => between(book, Math.max(from.getTime(), earliest.getTime()), to.getTime(), only),
  };
}

/** Runs a search to its end at once. */
export function runNow<T>(search: Generator<void, T>): T {
  for (;;) {
    const r = search.next();
    if (r.done) return r.value;
  }
}
