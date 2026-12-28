import type { TravelOptions } from "../explorer";
import { type Moment, upcomingMoments } from "../sky/moments";
import { formatWait } from "./format";

const MINUTE_MS = 60_000;

/** How each event is best watched: how early to start, how fast to run the clock, and from where. */
interface Staging {
  text: string;
  leadMs: number;
  /** Simulated seconds per real second; one of RATES. */
  rate: number;
  view: (m: Moment) => TravelOptions;
}

const STAGING: Readonly<Record<Moment["id"], Staging>> = {
  "solar-eclipse": {
    text: "The Moon’s shadow sweeps across Earth. Watch for the small dark spot: anyone under it is in darkness at midday.",
    leadMs: 100 * MINUTE_MS,
    rate: 600,
    view: (m) => ({ ...(m.place ? { above: m.place } : {}), fill: 0.8 }),
  },
  "lunar-eclipse": {
    text: "The Moon crosses Earth’s shadow and turns red, lit only by sunlight bent through our air.",
    leadMs: 130 * MINUTE_MS,
    rate: 600,
    view: () => ({ view: { phaseDeg: 6, elevationDeg: 2 }, fill: 0.5 }),
  },
  "io-shadow": {
    text: "A moon’s shadow slides over the clouds of Jupiter. If you were under it, you would see a total eclipse.",
    leadMs: 60 * MINUTE_MS,
    rate: 600,
    view: () => ({ view: { phaseDeg: -24, elevationDeg: 3 }, fill: 0.72 }),
  },
  season: {
    text: "Seen from the side, the tilt that makes the seasons is easy to see.",
    leadMs: 0,
    rate: 3_600,
    view: () => ({ view: { phaseDeg: 90, elevationDeg: 0 }, fill: 0.7 }),
  },
};

export interface MomentToWatch {
  moment: Moment;
  /** When to set the clock. */
  start: Date;
  rate: number;
  travel: TravelOptions;
}

/** Fills the Moments panel each time it opens, searching forward from the time shown. */
export function createMomentsPanel(panel: HTMLDetailsElement, list: HTMLElement, now: () => Date, onWatch: (w: MomentToWatch) => void): void {
  panel.addEventListener("toggle", () => {
    if (!panel.open) return;
    const from = now();
    list.replaceChildren(
      ...upcomingMoments(from).map((moment) => {
        const staging = STAGING[moment.id];
        const li = document.createElement("li");
        const title = document.createElement("strong");
        title.textContent = moment.title;
        const when = document.createElement("span");
        when.className = "when";
        const date = moment.peak.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
        when.textContent = `${date}, ${moment.peak.toISOString().slice(11, 16)} UTC, ${formatWait(moment.peak.getTime() - from.getTime())}`;
        const text = document.createElement("p");
        text.textContent = staging.text;
        const watch = document.createElement("button");
        watch.type = "button";
        watch.textContent = "Watch";
        watch.setAttribute("aria-label", `Watch: ${moment.title}`);
        watch.addEventListener("click", () =>
          onWatch({
            moment,
            start: new Date(moment.peak.getTime() - staging.leadMs),
            rate: staging.rate,
            travel: staging.view(moment),
          }),
        );
        li.append(title, when, text, watch);
        return li;
      }),
    );
  });
}
