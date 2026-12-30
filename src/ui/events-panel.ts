import { BODIES } from "../sky/bodies";
import type { EventBook, EventFilter } from "../sky/event-book";
import { DAY_MS, type SkyEvent } from "../sky/event-finder";
import { eventWhen } from "./event-staging";
import { formatIstDay, formatWait, istDayStart } from "./format";
import { inSlices } from "./in-slices";

/** Events listed at first, and added by "Show more". */
const PAGE = 12;

/** What the list can be about. */
interface Topic {
  value: string;
  label: string;
  only: EventFilter;
}

const upToRank = (rank: number): EventFilter => ({ finder: (f) => f.rank <= rank, event: (e) => e.rank <= rank });
const group = (name: string): EventFilter => ({ finder: (f) => f.groups.includes(name), event: () => true });

const planets = BODIES.filter((b) => (b.kind === "planet" || b.kind === "dwarf") && b.name !== "Earth").map((b) => b.name);
/** Planets with moons big enough to have events of their own (sky/moon-crossings.ts). Charon and Pluto have none from 2000 to 2050, where its place is known. */
const withMoons = ["Jupiter", "Saturn", "Uranus", "Neptune"];

export const TOPICS: readonly Topic[] = [
  { value: "main", label: "The main events", only: upToRank(1) },
  { value: "all", label: "All but the most frequent", only: upToRank(2) },
  { value: "eclipses", label: "Eclipses and transits", only: group("eclipses") },
  { value: "Moon", label: "The Moon", only: group("Moon") },
  { value: "Earth", label: "Earth", only: group("Earth") },
  ...planets.map((name) => ({ value: name, label: name, only: group(name) })),
  ...withMoons.map((name) => ({ value: `${name}’s moons`, label: `${name}’s moons`, only: group(`${name}’s moons`) })),
];

export interface EventsPanelOptions {
  panel: HTMLDetailsElement;
  book: EventBook;
  /** The time shown. */
  now: () => Date;
  onWatch: (e: SkyEvent) => void;
}

/** The Events panel: what is on the day shown, and what comes after or came before it. Searches when opened, from the time shown. */
export function createEventsPanel({ panel, book, now, onWatch }: EventsPanelOptions): void {
  const part = <T extends HTMLElement>(name: string) => panel.querySelector<T>(`[data-events="${name}"]`)!;
  const dayTitle = part("day-title");
  const dayList = part("day");
  const dayStatus = part("day-status");
  const topic = part<HTMLSelectElement>("topic");
  const list = part("list");
  const status = part("status");
  const more = part<HTMLButtonElement>("more");
  const past = panel.querySelector<HTMLInputElement>('input[name="event-side"][value="past"]')!;

  for (const t of TOPICS) topic.add(new Option(t.label, t.value));

  let from = now();
  let listed = 0;
  let stopDay = () => {};
  let stopList = () => {};

  function item(e: SkyEvent): HTMLLIElement {
    const li = document.createElement("li");
    const title = document.createElement("strong");
    title.textContent = e.title;
    const when = document.createElement("span");
    when.className = "when";
    when.textContent = `${eventWhen(e)}, ${formatWait(e.peak.getTime() - from.getTime())}`;
    const watch = document.createElement("button");
    watch.type = "button";
    watch.textContent = "Watch";
    watch.setAttribute("aria-label", `Watch: ${e.title}, ${eventWhen(e)}`);
    watch.addEventListener("click", () => onWatch(e));
    li.append(title, when, watch);
    return li;
  }

  function showDay() {
    stopDay();
    const start = istDayStart(from);
    dayTitle.textContent = `On ${formatIstDay(from)}`;
    dayList.replaceChildren();
    dayStatus.textContent = "Looking…";
    stopDay = inSlices(book.between(start, new Date(start.getTime() + DAY_MS), TOPICS[1]!.only), (events) => {
      const known = events.filter((e) => !e.slow); // a day would claim too much
      dayList.replaceChildren(...known.map(item));
      dayStatus.textContent = known.length > 0 ? "" : "Nothing special in the sky that day.";
    });
  }

  /** Lists the first `count` events; those already listed stay, so focus and scroll do too. */
  function showList(count: number) {
    stopList();
    const only = (TOPICS.find((t) => t.value === topic.value) ?? TOPICS[0]!).only;
    if (listed === 0) list.replaceChildren();
    more.hidden = true;
    status.textContent = "Looking…";
    // One more than is shown tells whether there are more.
    const search = past.checked ? book.past(from, count + 1, only) : book.upcoming(from, count + 1, only);
    stopList = inSlices(search, (events) => {
      const added = events.slice(listed, count).map(item);
      const hadList = listed > 0;
      list.append(...added);
      listed = Math.min(events.length, count);
      more.hidden = events.length <= count;
      status.textContent = listed === 0 ? `None ${past.checked ? "since 1900" : "before 2101"} that can be worked out here.` : "";
      if (hadList) added[0]?.querySelector("button")?.focus();
    });
  }

  function restart() {
    listed = 0;
    showList(PAGE);
  }

  panel.addEventListener("toggle", () => {
    stopDay();
    stopList();
    if (!panel.open) return;
    from = now();
    showDay();
    restart();
  });
  topic.addEventListener("change", restart);
  for (const side of panel.querySelectorAll('input[name="event-side"]')) side.addEventListener("change", restart);
  more.addEventListener("click", () => showList(listed + PAGE));
}
