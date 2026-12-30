import { istToMs, toIst } from "./format";

/** What the time controls drive: the explorer's clock. */
export interface Clock {
  /** The time shown (UTC instant). */
  time(): Date;
  setTime(t: Date): void;
  /** Simulated seconds per real second; 0 pauses. */
  setRate(rate: number): void;
}

/** Speeds offered, in simulated seconds per real second. */
export const RATES = [
  { rate: 1, label: "Real time" },
  { rate: 60, label: "1 min per sec" },
  { rate: 600, label: "10 min per sec" },
  { rate: 3_600, label: "1 hour per sec" },
  { rate: 86_400, label: "1 day per sec" },
  { rate: 1_000_000, label: "11.6 days per sec" },
] as const;

/**
 * Earliest and latest time the date box accepts. A chosen range, not a hard limit of the models:
 * the positions are checked against JPL Horizons only around 2026 (see docs/known-limits.md).
 */
export const MIN_UTC_MS = Date.UTC(1900, 0, 1);
export const MAX_UTC_MS = Date.UTC(2100, 11, 31, 23, 59, 59);

/**
 * Reads a datetime-local value ("YYYY-MM-DDTHH:MM" or with ":SS") as Indian Standard Time, wherever the visitor is.
 * Returns null if it isn't one, or is outside MIN_UTC_MS..MAX_UTC_MS.
 */
export function parseIstInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null;
  const ms = istToMs(value.length === 16 ? `${value}:00` : value);
  if (Number.isNaN(ms) || ms < MIN_UTC_MS || ms > MAX_UTC_MS) return null;
  return new Date(ms);
}

export interface TimeControls {
  /** Call every frame: keeps the date box in step with the clock unless the visitor is editing it. */
  update(): void;
  /** Sets the clock and its speed together, as if chosen here (used by Events and the way home). `rate`: one of RATES. */
  run(t: Date, rate: number): void;
  /** Stops the clock, as if Pause had been pressed. */
  pause(): void;
}

/** The clock counts as "now" while it is within this of the real time and running at real speed. */
const LIVE_WITHIN_MS = 5_000;

/** Wires the #time-controls group in index.html to `clock`. `announce` speaks changes politely. */
export function createTimeControls(root: HTMLElement, clock: Clock, announce: (text: string) => void): TimeControls {
  const play = root.querySelector<HTMLButtonElement>("[data-time=play]")!;
  const speed = root.querySelector<HTMLSelectElement>("[data-time=rate]")!;
  const at = root.querySelector<HTMLInputElement>("[data-time=at]")!;
  const now = root.querySelector<HTMLButtonElement>("[data-time=now]")!;

  for (const r of RATES) speed.add(new Option(r.label, String(r.rate)));
  at.min = toIst(new Date(MIN_UTC_MS));
  at.max = toIst(new Date(MAX_UTC_MS));
  const state = root.querySelector<HTMLElement>("[data-time=state]")!;
  let paused = false;
  const isLive = () => !paused && selectedRate() === 1 && Math.abs(clock.time().getTime() - Date.now()) < LIVE_WITHIN_MS;

  const selectedRate = () => Number(speed.value) || 1;
  const apply = () => {
    clock.setRate(paused ? 0 : selectedRate());
    play.textContent = paused ? "Play" : "Pause";
  };

  play.addEventListener("click", () => {
    paused = !paused;
    apply();
    announce(paused ? "Time paused" : `Time running, ${speed.selectedOptions[0]?.text ?? ""}`);
  });
  speed.addEventListener("change", () => {
    paused = false;
    apply();
    announce(`Time running, ${speed.selectedOptions[0]?.text ?? ""}`);
  });
  at.addEventListener("change", () => {
    const t = parseIstInput(at.value);
    if (!t) {
      at.setCustomValidity("Enter a date and time between 1900 and 2100, Indian Standard Time");
      at.reportValidity();
      return;
    }
    at.setCustomValidity("");
    clock.setTime(t);
    announce(`Time set to ${toIst(t).replace("T", " ")} Indian Standard Time`);
  });
  now.addEventListener("click", () => {
    clock.setTime(new Date());
    speed.value = "1";
    paused = false;
    apply();
    announce("Time set to now, real time");
  });
  apply();

  return {
    run(t, rate) {
      clock.setTime(t);
      speed.value = String(rate);
      paused = false;
      apply();
    },
    pause() {
      paused = true;
      apply();
    },
    update() {
      const live = isLive();
      const text = live ? "Live" : clock.time().getTime() < Date.now() ? "In the past" : "In the future";
      if (state.textContent !== text) {
        state.textContent = text;
        state.dataset.live = String(live);
        now.hidden = live;
      }
      if (document.activeElement === at) return;
      const value = toIst(clock.time());
      if (at.value !== value) at.value = value;
    },
  };
}
