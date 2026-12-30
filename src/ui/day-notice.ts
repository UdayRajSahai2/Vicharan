import type { EventBook } from "../sky/event-book";
import { DAY_MS, type SkyEvent } from "../sky/event-finder";
import { formatIstTime, istDayStart } from "./format";
import { inSlices } from "./in-slices";

/** How often the notice looks at the clock, ms. */
const EVERY_MS = 500;
/** With the clock running faster than this between looks, days pass too quickly to read. */
const TOO_FAST_MS = 6 * 3_600_000;
/** The most events named at once; phones show the first (style.css). */
const MOST = 3;

const isOn = (e: SkyEvent, ms: number) => e.begin !== undefined && e.end !== undefined && ms >= e.begin.getTime() && ms <= e.end.getTime();

/**
 * Of the events around a day, the ones to name: those on that day in India, or under way. What is under way
 * comes first, then the rarest, then the nearest in time. The most frequent sorts only count for someone at `world`.
 */
export function eventsToName(events: readonly SkyEvent[], at: Date, world: string): SkyEvent[] {
  const ms = at.getTime();
  const dayMs = istDayStart(at).getTime();
  return events
    .filter((e) => !e.slow && (e.rank < 3 || e.bodies.includes(world)))
    .filter((e) => (e.peak.getTime() >= dayMs && e.peak.getTime() < dayMs + DAY_MS) || isOn(e, ms))
    .sort((a, b) => Number(isOn(b, ms)) - Number(isOn(a, ms)) || a.rank - b.rank || Math.abs(a.peak.getTime() - ms) - Math.abs(b.peak.getTime() - ms))
    .slice(0, MOST);
}

export interface DayNoticeOptions {
  root: HTMLElement;
  book: EventBook;
  /** The event being watched, which needs no notice. */
  watched: () => SkyEvent | null;
  onWatch: (e: SkyEvent) => void;
  /** It appeared, went or changed size. */
  onResize: () => void;
  announce: (text: string, waitMs?: number) => void;
}

/** Above the clock: what happens in the sky on the day shown. Call the returned function every frame. */
export function createDayNotice({ root, book, watched, onWatch, onResize, announce }: DayNoticeOptions): (at: Date, world: string) => void {
  let lookedAtMs = -Infinity;
  let lastMs = Number.NaN;
  let dayMs = Number.NaN;
  /** Events of the day before, the day and the day after: some last past midnight. */
  let around: SkyEvent[] = [];
  let shown = "";
  let announced = "";
  let stop = () => {};

  function draw(events: readonly SkyEvent[], at: Date) {
    const labels = events.map((e) => `${e.title}, ${isOn(e, at.getTime()) ? "now" : formatIstTime(e.peak)}`);
    const text = labels.join("; ");
    if (text === shown) return;
    shown = text;
    const focused = [...root.children].indexOf(document.activeElement as Element);
    root.replaceChildren(
      ...events.map((e, i) => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = labels[i]!;
        b.setAttribute("aria-label", `Watch: ${labels[i]!}`);
        b.addEventListener("click", () => onWatch(e));
        return b;
      }),
    );
    if (focused >= 0) (root.children[Math.min(focused, events.length - 1)] as HTMLElement | undefined)?.focus();
    root.hidden = events.length === 0;
    onResize();
    // Said once a day: not again as things begin and end, or as the visitor moves about.
    const names = events.map((e) => e.title).join(", ");
    if (names && announced !== String(dayMs)) {
      announced = String(dayMs);
      announce(`On this day: ${names}`, 1_500);
    }
  }

  return (at, world) => {
    const realMs = performance.now();
    if (realMs - lookedAtMs < EVERY_MS) return;
    lookedAtMs = realMs;
    const ms = at.getTime();
    const jumped = Math.abs(ms - lastMs) > TOO_FAST_MS;
    lastMs = ms;
    // Too fast to read, or the clock was just set: look again next time, when it has settled.
    if (jumped) return draw([], at);
    const newDayMs = istDayStart(at).getTime();
    if (newDayMs !== dayMs) {
      dayMs = newDayMs;
      around = [];
      stop();
      stop = inSlices(book.between(new Date(dayMs - DAY_MS), new Date(dayMs + 2 * DAY_MS), { finder: () => true, event: () => true }), (events) => {
        around = events;
      });
    }
    const w = watched();
    draw(eventsToName(around, at, world).filter((e) => !w || e.title !== w.title || Math.abs(e.peak.getTime() - w.peak.getTime()) > DAY_MS / 2), at);
  };
}
