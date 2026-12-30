import type { Explorer, FrameState, LookOptions, TravelOptions } from "../explorer";
import type { SkyEvent } from "../sky/event-finder";
import type { BodyCard } from "./body-card";
import { eventRows, eventSource, eventWhen, SHOT_NOTES, stage, type Staging, type Timing } from "./event-staging";
import { formatSpan } from "./format";
import { MAX_UTC_MS, MIN_UTC_MS, type TimeControls } from "./time-controls";

type Way = "space" | "earth";

/** The clock moving further than this in one frame was set by hand, not running, ms. */
const JUMP_MS = 6 * 3_600_000;
/** Within this of an event with no length, the clock is at it, ms. */
const AT_IT_MS = 60_000;

export interface EventWatchOptions {
  explorer: Explorer;
  clock: TimeControls;
  card: BodyCard;
  announce: (text: string) => void;
  /** Clears what else is selected or open, before an event is shown. */
  onStart: () => void;
  /** The card has been filled, so the scene should make room for it, and the ship is off to `place`. */
  onGo: (place: string) => void;
  /** Limits on how much of the view a world may fill beside the card. */
  fit: () => TravelOptions & LookOptions;
}

export interface EventWatch {
  /** Sets the clock to an event and shows it. */
  watch(e: SkyEvent): void;
  /** Forgets the event, as something else is now being looked at. Doesn't move the ship or the clock. */
  stop(): void;
  /** Call every frame. */
  update(s: FrameState): void;
  readonly event: SkyEvent | null;
}

const inRange = (t: Date) => new Date(Math.min(Math.max(t.getTime(), MIN_UTC_MS), MAX_UTC_MS));

/** How far the clock is from the event: "3 hours before", "now", "20 minutes after". */
export function clockFrom(e: SkyEvent, time: Timing, at: Date): string {
  const delayMs = time.middle.getTime() - e.peak.getTime();
  const ms = at.getTime() - delayMs; // in the event's own time
  if (e.begin && e.end) {
    if (ms < e.begin.getTime()) return `${formatSpan(e.begin.getTime() - ms)} before it starts`;
    if (ms > e.end.getTime()) return `${formatSpan(ms - e.end.getTime())} after it ends`;
    const toMiddle = e.peak.getTime() - ms;
    return Math.abs(toMiddle) < AT_IT_MS ? "at the middle" : `${formatSpan(Math.abs(toMiddle))} ${toMiddle > 0 ? "before" : "after"} the middle`;
  }
  const off = ms - e.peak.getTime();
  return Math.abs(off) < AT_IT_MS ? "at the event" : `${formatSpan(Math.abs(off))} ${off < 0 ? "before" : "after"}`;
}

/** Shows events: the clock, the view, the card and the line between the worlds, together. */
export function createEventWatch({ explorer, clock, card, announce, onStart, onGo, fit }: EventWatchOptions): EventWatch {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let current: { e: SkyEvent; staging: Staging } | null = null;
  /** The way of looking that is on; null once the visitor has flown off. */
  let way: Way | null = null;
  let arrived = false;
  /** When to stop the clock; null once it has, or the visitor has set it. */
  let stopAtMs: number | null = null;
  let lastMs = Number.NaN;

  function run(time: Timing) {
    if (reducedMotion.matches) {
      // Nothing plays by itself: the clock waits at the event.
      clock.run(inRange(time.middle), time.rate);
      clock.pause();
      stopAtMs = null;
    } else {
      clock.run(inRange(time.start), time.rate);
      stopAtMs = inRange(time.stop).getTime();
    }
    lastMs = Number.NaN;
  }

  function fillCard() {
    if (!current) return;
    const { e, staging } = current;
    const look = (text: string, w: Way) => ({ text, pressed: way === w, onClick: () => go(w) });
    card.showEvent({
      title: e.title,
      when: eventWhen(e),
      story: (way === "earth" && staging.earth?.story) || staging.story,
      rows: eventRows(e),
      note: SHOT_NOTES[way ?? staging.best],
      source: eventSource(e),
      actions: [
        look("From space", "space"),
        ...(staging.earth ? [look("From Earth", "earth")] : []),
        {
          text: reducedMotion.matches ? "Back to the event" : "Play it again",
          onClick: () => {
            const shot = way && current?.staging[way];
            if (shot) run(shot);
            else go(staging.best);
          },
        },
      ],
    });
  }

  function go(next: Way) {
    if (!current) return;
    const { e, staging } = current;
    const shot = staging[next];
    if (!shot) return;
    const hadFocus = document.getElementById("body-card")?.contains(document.activeElement) ?? false;
    const pressedText = document.activeElement?.textContent;
    way = next;
    arrived = false;
    run(shot); // first: the view is worked out for the time it starts at
    fillCard();
    // The buttons are new ones, so the keyboard is given back its place.
    if (hadFocus) for (const b of document.querySelectorAll<HTMLButtonElement>("#body-card button")) if (b.textContent === pressedText) b.focus();
    onGo(next === "earth" ? "Earth" : shot.body);
    if ("look" in shot) {
      explorer.showLineUp([]);
      explorer.lookFromEarth(shot.body, { ...shot.look, ...fit() });
    } else {
      explorer.showLineUp(shot.lineUp);
      explorer.flyTo(shot.body, { ...shot.travel, ...fit() });
    }
    announce(`${e.title}, ${eventWhen(e)}. ${next === "earth" ? "Seen from Earth." : "Seen from space."} Press Escape to close its details.`);
  }

  return {
    get event() {
      return current?.e ?? null;
    },
    watch(e) {
      onStart();
      current = { e, staging: stage(e) };
      go(current.staging.best);
    },
    stop() {
      if (!current) return;
      current = null;
      way = null;
      stopAtMs = null;
      explorer.showLineUp([]);
    },
    update(s) {
      if (!current) return;
      const ms = s.time.getTime();
      if (stopAtMs !== null && lastMs < stopAtMs && ms >= stopAtMs) {
        if (ms - lastMs < JUMP_MS) {
          explorer.setTime(new Date(stopAtMs)); // a fast clock oversteps
          clock.pause();
        }
        stopAtMs = null;
      } else if (Math.abs(ms - lastMs) > JUMP_MS) stopAtMs = null;
      lastMs = ms;
      const shot = way && current.staging[way];
      if (shot) {
        const there = way === "earth" ? s.lookingFromEarth : !s.lookingFromEarth && (s.travelling || s.target === shot.body);
        if (there) arrived = true;
        else if (arrived) {
          way = null;
          fillCard();
        }
      }
      card.updateEvent(clockFrom(current.e, shot || current.staging[current.staging.best]!, s.time), s.lookingFromEarth ? magnifiedText(s.magnified) : "");
    },
  };
}

/** "Seen from Earth, magnified about 90 times". */
export function magnifiedText(times: number): string {
  const n = times < 10 ? Math.round(times * 10) / 10 : Number(times.toPrecision(2));
  return n <= 1 ? "Seen from Earth, not magnified" : `Seen from Earth, magnified about ${n.toLocaleString("en")} times`;
}
