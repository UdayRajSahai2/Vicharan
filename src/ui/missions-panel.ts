import type { Mission, MissionData, MissionStatus, Place } from "../sky/missions-data";

/** Where missions went, in the order the list of places offers them. */
const PLACE_LABELS: readonly (readonly [Place, string])[] = [
  ["people", "People in space"],
  ["stations", "Space stations"],
  ["telescopes", "Space telescopes"],
  ["moon", "The Moon"],
  ["mars", "Mars"],
  ["venus", "Venus"],
  ["mercury", "Mercury"],
  ["sun", "The Sun"],
  ["small", "Asteroids and comets"],
  ["jupiter", "Jupiter"],
  ["saturn", "Saturn"],
  ["outer", "Uranus, Neptune and Pluto"],
  ["beyond", "Beyond the planets"],
  ["earth", "The first satellites"],
];
const STATUS_LABELS: Readonly<Record<MissionStatus, string>> = { working: "At work now", planned: "Still to come", ended: "Finished", lost: "Lost" };
const STATUS_ORDER = ["working", "planned", "ended", "lost"] as const;

export interface MissionFilter {
  place: Place | "all";
  status: MissionStatus | "all";
}

/** The missions a filter lets through, oldest first with the planned ones last, as in the data. Pure. */
export function filterMissions(missions: readonly Mission[], f: MissionFilter): Mission[] {
  const past = missions.filter((m) => m.status !== "planned" && matches(m, f)).sort((a, b) => (a.launched! < b.launched! ? -1 : a.launched! > b.launched! ? 1 : 0));
  return [...past, ...missions.filter((m) => m.status === "planned" && matches(m, f))];
}

const matches = (m: Mission, f: MissionFilter) => (f.place === "all" || m.places.includes(f.place)) && (f.status === "all" || m.status === f.status);

export interface MissionsPanel {
  /** Opens the panel at one place. */
  open(place: Place): void;
}

export interface MissionsPanelOptions {
  panel: HTMLDetailsElement;
  /** Fetches the list; called the first time the panel opens, and again after a failure. */
  load: () => Promise<MissionData>;
  /** The spacecraft in the scene a mission is, by the name the scene gives it, or null. */
  inScene: (mission: string) => string | null;
  onGo: (craft: string) => void;
}

/** Every mission as a list to look through: by place, by whether it is still at work, decade by decade. */
export function createMissionsPanel({ panel, load, inScene, onGo }: MissionsPanelOptions): MissionsPanel {
  const intro = panel.querySelector<HTMLElement>("[data-missions=intro]")!;
  const places = panel.querySelector<HTMLSelectElement>("[data-missions=place]")!;
  const statuses = panel.querySelector<HTMLElement>("[data-missions=status]")!;
  const count = panel.querySelector<HTMLElement>("[data-missions=count]")!;
  const list = panel.querySelector<HTMLElement>("[data-missions=list]")!;
  const body = panel.querySelector<HTMLElement>(".panel")!;
  /** The number beside each status, by its value. */
  const statusTexts = (["all", ...STATUS_ORDER] as const).map((status) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "radio";
    input.name = "mission-status";
    input.value = status;
    const text = document.createElement("span");
    label.append(input, text);
    statuses.append(label);
    return { status, input, text };
  });
  const filter: MissionFilter = { place: "all", status: "all" };
  let data: MissionData | null = null;
  let loading = false;

  places.addEventListener("change", () => {
    filter.place = places.value as Place | "all"; // the options are ours
    render();
  });
  statuses.addEventListener("change", (e) => {
    if (!(e.target instanceof HTMLInputElement)) return;
    filter.status = e.target.value as MissionStatus | "all";
    render();
  });
  panel.addEventListener("toggle", () => {
    if (panel.open) void start();
  });

  async function start() {
    if (data || loading) {
      if (data) render(); // a spacecraft may have arrived since
      return;
    }
    loading = true;
    intro.textContent = "Fetching the list…";
    try {
      data = await load();
    } catch (err) {
      console.error("Vicharan: couldn't load the missions", err);
      intro.textContent = "The list of missions couldn't load. Check your connection, then close and open this panel to try again.";
      return;
    } finally {
      loading = false;
    }
    const { missions, asOf } = data;
    const day = new Date(`${asOf}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    intro.textContent = `Every craft sent beyond Earth orbit, every crewed flight to space, and the main space telescopes and stations: ${missions.length} in all. Ordinary satellites are left out. Checked on ${day}.`;
    places.replaceChildren(
      new Option(`Everywhere (${missions.length})`, "all"),
      ...PLACE_LABELS.map(([place, label]) => new Option(`${label} (${missions.filter((m) => m.places.includes(place)).length})`, place)),
    );
    places.value = filter.place;
    for (const el of panel.querySelectorAll<HTMLElement>("[data-missions=controls]")) el.hidden = false;
    render();
  }

  function render() {
    if (!data) return;
    const here = data.missions;
    for (const { status, input, text } of statusTexts) {
      const n = filterMissions(here, { place: filter.place, status }).length;
      input.checked = status === filter.status;
      text.textContent = `${status === "all" ? "All" : STATUS_LABELS[status]} ${n}`;
    }
    const shown = filterMissions(here, filter);
    count.textContent = shown.length === 0 ? "None. Choose another place, or All." : `${shown.length} shown, oldest first`;
    const groups = new Map<string, Mission[]>();
    for (const m of shown) {
      const key = m.launched ? `${m.launched.slice(0, 3)}0s` : "Still to come";
      const group = groups.get(key);
      if (group) group.push(m);
      else groups.set(key, [m]);
    }
    list.replaceChildren(
      ...[...groups].map(([title, missions]) => {
        const section = document.createElement("section");
        const h = document.createElement("h3");
        h.textContent = title;
        const ul = document.createElement("ul");
        ul.append(...missions.map(row));
        section.append(h, ul);
        return section;
      }),
    );
    body.scrollTop = 0;
  }

  function row(m: Mission): HTMLElement {
    const li = document.createElement("li");
    li.dataset.status = m.status;
    const name = document.createElement("strong");
    name.className = "mission-name";
    name.textContent = m.name;
    const when = document.createElement("span");
    when.className = "when";
    when.textContent = m.launched
      ? new Date(`${m.launched}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
      : (m.when ?? "");
    const about = document.createElement("p");
    about.className = "about";
    about.textContent = m.note;
    const who = document.createElement("p");
    who.textContent = m.crew ? `Crew: ${m.crew}` : `${m.status === "planned" ? "Planned" : "Sent"} by: ${m.by}`;
    li.append(name, when, about, who);
    const status = document.createElement("span");
    status.className = "mission-status";
    status.textContent = STATUS_LABELS[m.status];
    li.append(status);
    const craft = inScene(m.name);
    if (craft) {
      const go = document.createElement("button");
      go.type = "button";
      go.textContent = "Fly to it";
      go.setAttribute("aria-label", `Fly to ${m.name}`);
      go.addEventListener("click", () => onGo(craft));
      li.append(go);
    }
    return li;
  }

  return {
    open(place) {
      filter.place = place;
      filter.status = "all";
      if (data) places.value = place;
      if (panel.open) render();
      else panel.open = true; // the toggle event fills it
    },
  };
}
