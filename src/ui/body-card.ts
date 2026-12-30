import type { BodyDistances, SpacecraftReading, StationReading } from "../explorer";
import { BODY_FACTS } from "../sky/body-facts";
import type { Place } from "../sky/missions-data";
import { BODY_MAP_FILES } from "../sky/body-maps";
import { CRAFT_STORIES, STORIES } from "../sky/stories";
import { BODIES } from "../sky/bodies";
import type { NamedStar } from "../sky/star-catalogue";
import { formatDays, formatHours, formatKm, formatKmWithin, formatLightTime, formatPlace, formatSpeedWithin, toIst } from "./format";

/** Speed of light, km/s (exact, SI definition of the metre). */
const LIGHT_KM_S = 299_792.458;
const EARTH_RADIUS_KM = BODIES.find((b) => b.name === "Earth")?.radiusKm ?? 6_371.0;

/** Longest word, in letters, that fits the card's heading at full size. */
const LONG_WORD = 8;
/** A name longer than this would take three lines at full size. */
const LONG_NAME = 18;

/** What the visitor is looking at, honestly: what is real and what is a fixed picture. */
const LOOK_NOTES: Readonly<Record<string, string>> = {
  Sun: "Real size and spin, darker at its edge as the real one is. The surface pattern is not of today, and the warm tint is a camera filter’s: in space the Sun is white.",
  Mercury: "Real map, turned to its real orientation now: the face you see is the face pointing at you.",
  Venus: "Shows its cloud tops, not of today. Real tilt and its slow backwards spin.",
  Earth: "Real rotation and tilt, day and night where they are now. The blue air and red dusk are computed. Clouds and city lights are fixed pictures.",
  Moon: "Real map, turned to its real orientation now: the face you see is the face pointing at you.",
  Mars: "Real map, turned to its real orientation now: the face you see is the face pointing at you.",
  Jupiter: "Real tilt and spin rate. The cloud bands and the Great Red Spot are not where they are today.",
  Saturn: "Real tilt and spin rate; rings placed from NASA radii, with their real shadows. The cloud bands are not of today.",
  Uranus: "Real tilt (on its side) and spin rate. The map is not of today.",
  Neptune: "Real tilt and spin rate. The map is not of today.",
  Io: "Real map in real colours enhanced a little, turned to its real orientation now: the same face always points at Jupiter.",
  Pluto: "Real map from New Horizons, turned to its real orientation now. The plain grey south was in darkness during the flyby and has never been seen up close. The colour tint is approximate.",
};
const PLAIN_SHAPE = "Real place and size. There is no global map we can show freely, so its surface is one plain colour.";
/** Moons whose spin doesn't follow from their orbit, or isn't known (sky/moons.ts). */
const SPIN_NOTES: Readonly<Record<string, string>> = {
  Hyperion: "It tumbles, so which way it faces is not real.",
  Phoebe: "Its spin of 9.3 hours is real.",
  Nereid: "Which way it faces is not known.",
  Styx: "Which way it faces is not known.",
  Nix: "Which way it faces is not known.",
  Kerberos: "Which way it faces is not known.",
  Hydra: "Which way it faces is not known.",
};
/** What is real about a moon that has no note of its own. */
function moonNote(name: string, parent: string): string {
  if (name === "Titan") return "Real place, size and tilt. Its haze hides the ground, as it does from any passing craft; the haze is drawn smooth, in an approximate colour.";
  const spin = SPIN_NOTES[name] ?? `The same face always points at ${parent}.`;
  if (name in BODY_MAP_FILES) return `Real map from spacecraft pictures, turned to its real orientation now. ${spin} The colour tint is approximate.`;
  return `${PLAIN_SHAPE} ${spin}`;
}
const BODY_SOURCE = "Figures: NASA fact sheets. Distances: computed for the time shown.";
const STAR_NOTE =
  "Real direction (J2000). The distance comes from its Hipparcos parallax: good to a few per cent within about 300 light-years, much less certain beyond. The temperature is estimated from its colour.";
const STAR_SOURCE = "Figures: HYG Database v4.1 (Hipparcos and other catalogues).";
const STATION_NOTE =
  "Real place, worked out from its latest measured orbit. The model is its true size and turned as the real one flies, with its panels to the Sun; small parts are simplified and the shaded side is lit a little so you can see it.";
const HUBBLE_NOTE =
  "Real place, worked out from its latest measured orbit. The model is its true size with its panels to the Sun; small parts are simplified, and which way it is looking right now is not known here.";
const STATION_SOURCE = "Orbit: CelesTrak, from the US Space Force’s tracking.";
const WEBB_NOTE =
  "Real place, from JPL Horizons, between daily states. The model is its true size with its sunshield to the Sun; small parts are simplified, and which way it is looking right now is not known here.";
const TRUST_TEXT = { good: "about 15 km", rough: "some hundreds of km", "orbit-only": "its orbit only: how far along it is a guess" } as const;
/** Which missions a world's button opens. Pluto and the two outer planets share one short list. */
const MISSIONS_OF: Readonly<Record<string, [Place, string]>> = {
  Sun: ["sun", "Missions to the Sun"],
  Mercury: ["mercury", "Missions to Mercury"],
  Venus: ["venus", "Missions to Venus"],
  Earth: ["people", "People in space"],
  Moon: ["moon", "Missions to the Moon"],
  Mars: ["mars", "Missions to Mars"],
  Jupiter: ["jupiter", "Missions to Jupiter"],
  Saturn: ["saturn", "Missions to Saturn"],
  Uranus: ["outer", "Who has been this far"],
  Neptune: ["outer", "Who has been this far"],
  Pluto: ["outer", "Who has been this far"],
};
/** Planets with small moons to show (public/data/outer-moons.json). */
const SWARM_PLANETS = ["Jupiter", "Saturn", "Uranus", "Neptune"];
const SPACECRAFT_NOTE =
  "Real place, from JPL Horizons, between daily states. Not drawn to size: a few metres across, it would be far under a pixel. Its path is solid where the mission team has tracked it and dashed where it is their plan.";

/** What the card says about an event in the sky (ui/event-watch.ts). */
export interface EventCard {
  title: string;
  when: string;
  story: string;
  /** Figures that don't change as the clock runs. */
  rows: readonly (readonly [term: string, value: string])[];
  note: string;
  source: string;
  /** Buttons; `pressed` for the ways of looking, of which one is on. */
  actions: readonly { text: string; pressed?: boolean; onClick: () => void }[];
}

export interface BodyCard {
  /** Fills and shows the card for a body in BODIES. */
  show(name: string): void;
  /**
   * Fills and shows the card for a named star, seen at `vMag`, at the time shown `atUtc`;
   * `constellation` is its display name, or "" if unknown.
   */
  showStar(star: NamedStar, vMag: number, atUtc: Date, constellation: string): void;
  /** Fills and shows the card for a spacecraft; `horizonsName` is the name Horizons gives it. */
  showSpacecraft(name: string, horizonsName: string): void;
  /** Fills and shows the card for a station or telescope around Earth. */
  showStation(name: string): void;
  /** Fills and shows the card for an event. */
  showEvent(e: EventCard): void;
  /** Refreshes an event's live row, how far the clock is from it, and the line under the buttons. Does nothing unless an event is shown. */
  updateEvent(clock: string, aside: string): void;
  /** Sets the small-moons button and the words under it. */
  setMoons(on: boolean, text: string): void;
  hide(): void;
  /** Name of the body shown, or null when hidden or showing a star or spacecraft. */
  readonly shown: string | null;
  /** Name of the spacecraft shown, or null. */
  readonly shownSpacecraft: string | null;
  /** Name of the station shown, or null. */
  readonly shownStation: string | null;
  /** True while the card is about an event. */
  readonly shownEvent: boolean;
  /** True while the card is showing anything. */
  readonly open: boolean;
  /** Refreshes the live rows; call every frame while shown. */
  update(d: BodyDistances): void;
  /** Refreshes a spacecraft's rows; null when the time shown is outside its path. */
  updateSpacecraft(r: SpacecraftReading | null): void;
  /** The same for a station. */
  updateStation(r: StationReading | null): void;
}

export interface BodyCardActions {
  /** The visitor closed the card. */
  onClose: () => void;
  /** Opens the missions to a place; null where there is no missions panel. */
  onMissions: ((place: Place) => void) | null;
  /** Show or hide the small moons of a planet. */
  onMoons: (planet: string, on: boolean) => void;
}

/** Drives the #body-card panel in index.html. */
export function createBodyCard(root: HTMLElement, { onClose, onMissions, onMoons }: BodyCardActions): BodyCard {
  const title = root.querySelector<HTMLElement>("[data-card=title]")!;
  const kind = root.querySelector<HTMLElement>("[data-card=kind]")!;
  const story = root.querySelector<HTMLElement>("[data-card=story]")!;
  const liveList = root.querySelector<HTMLElement>("[data-card=live]")!;
  const list = root.querySelector<HTMLElement>("[data-card=facts]")!;
  const note = root.querySelector<HTMLElement>("[data-card=note]")!;
  const source = root.querySelector<HTMLElement>("[data-card=source]")!;
  root.querySelector<HTMLButtonElement>("[data-card=close]")!.addEventListener("click", onClose);

  const actions = root.querySelector<HTMLElement>("[data-card=actions]")!;
  const more = root.querySelector<HTMLDetailsElement>(".card-more")!;
  const aside = root.querySelector<HTMLElement>("[data-card=aside]")!;
  let moonsButton: HTMLButtonElement | null = null;
  let shownStation: string | null = null;
  let stationRows: Record<"altitude" | "speed" | "over" | "light" | "lap" | "fromShip" | "error" | "measured", HTMLElement> | null = null;

  /** The live row of the event shown. */
  let eventClock: HTMLElement | null = null;
  let shown: string | null = null;
  let live: { fromShip: HTMLElement; fromEarth: HTMLElement | null; light: HTMLElement | null; fromSun: HTMLElement | null } | null = null;
  let shownCraft: string | null = null;
  let craftRows: {
    fromShip: HTMLElement;
    fromEarth: HTMLElement;
    light: HTMLElement;
    fromSun: HTMLElement;
    speed: HTMLElement;
    path: HTMLElement;
    error: HTMLElement;
  } | null = null;

  function setTitle(name: string) {
    title.textContent = name;
    // A long name, or a long word, which can't wrap, gets smaller type (style.css).
    title.dataset.long = String(name.length > LONG_NAME || name.split(" ").some((word) => word.length > LONG_WORD));
  }

  function action(text: string, onClick: () => void): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    b.addEventListener("click", onClick);
    actions.append(b);
    return b;
  }

  /** Forgets whatever the card was about. */
  function forget() {
    shown = null;
    live = null;
    shownCraft = null;
    craftRows = null;
    shownStation = null;
    stationRows = null;
    eventClock = null;
    delete root.dataset.about;
  }

  function clear(storyText: string) {
    actions.replaceChildren();
    aside.textContent = "";
    moonsButton = null;
    story.textContent = storyText;
    liveList.replaceChildren();
    list.replaceChildren();
    more.open = false; // opened for the last subject; left open it would cover the next one
    root.scrollTop = 0;
  }

  function row(term: string, value: string, into = list): HTMLElement {
    const dt = document.createElement("dt");
    dt.textContent = term;
    const dd = document.createElement("dd");
    dd.textContent = value;
    into.append(dt, dd);
    return dd;
  }

  function setText(el: HTMLElement | null, text: string) {
    if (el && el.textContent !== text) el.textContent = text;
  }

  return {
    get shown() {
      return shown;
    },
    get shownEvent() {
      return eventClock !== null;
    },
    showEvent(e) {
      forget();
      root.dataset.about = "event"; // its date stays on small screens (style.css)
      setTitle(e.title);
      kind.textContent = e.when;
      clear(e.story);
      eventClock = row("The clock is", "…", liveList);
      for (const [term, value] of e.rows) row(term, value, liveList);
      for (const { text, pressed, onClick } of e.actions) {
        const b = action(text, onClick);
        if (pressed !== undefined) b.setAttribute("aria-pressed", String(pressed));
      }
      note.textContent = e.note;
      source.textContent = e.source;
      root.hidden = false;
    },
    updateEvent(clock, asideText) {
      if (!eventClock) return;
      setText(eventClock, clock);
      setText(aside, asideText);
    },
    get open() {
      return !root.hidden;
    },
    get shownSpacecraft() {
      return shownCraft;
    },
    get shownStation() {
      return shownStation;
    },
    showStation(name) {
      forget();
      shownStation = name;
      setTitle(name);
      kind.textContent = name === "Hubble Space Telescope" ? "Telescope in orbit around Earth" : "Space station in orbit around Earth";
      clear(CRAFT_STORIES[name] ?? "");
      stationRows = {
        altitude: row("Height above Earth", "…", liveList),
        speed: row("Speed", "…", liveList),
        over: row("Now passing over", "…", liveList),
        light: row("Right now it is in", "…", liveList),
        lap: row("Goes around in", "…"),
        fromShip: row("From where you are", "…"),
        error: row("Place good to", "…"),
        measured: row("Orbit measured", "…"),
      };
      note.textContent = name === "Hubble Space Telescope" ? HUBBLE_NOTE : STATION_NOTE;
      source.textContent = STATION_SOURCE;
      root.hidden = false;
    },
    updateStation(r) {
      if (!stationRows) return;
      if (!r) {
        for (const el of Object.values(stationRows)) setText(el, "—");
        setText(stationRows.measured, "not near the time shown");
        return;
      }
      setText(stationRows.altitude, `${Math.round(r.altitudeKm)} km`);
      setText(stationRows.speed, `${r.speedKmS.toFixed(2)} km/s`);
      setText(stationRows.over, r.trust === "good" ? formatPlace(r.latDeg, r.lonDeg) : "not known for this time");
      setText(stationRows.light, r.trust === "good" ? (r.sunlit ? "sunlight" : "Earth’s shadow") : "not known for this time");
      setText(stationRows.lap, `${r.periodMin.toFixed(1)} minutes`);
      setText(stationRows.fromShip, r.fromShipKm < 10 ? `${Math.round(r.fromShipKm * 1000)} m` : formatKm(r.fromShipKm));
      setText(stationRows.error, TRUST_TEXT[r.trust]);
      setText(stationRows.measured, toIst(r.measured).slice(0, 10));
    },
    setMoons(on, text) {
      if (moonsButton) {
        moonsButton.setAttribute("aria-pressed", String(on));
        moonsButton.textContent = on ? "Hide the small moons" : "Show all its moons";
      }
      aside.textContent = text;
    },
    showSpacecraft(name, horizonsName) {
      forget();
      shownCraft = name;
      setTitle(name);
      kind.textContent = "Spacecraft";
      clear(CRAFT_STORIES[name] ?? "");
      craftRows = {
        fromShip: row("From where you are", "…"),
        fromEarth: row("From Earth", "…", liveList),
        light: row("Its signal reaches Earth in", "…", liveList),
        fromSun: row("From the Sun", "…"),
        speed: row("Speed past the Sun", "…", liveList),
        path: row("Path here", "…"),
        error: row("Position good to about", "…"),
      };
      note.textContent = name === "James Webb Space Telescope" ? WEBB_NOTE : SPACECRAFT_NOTE;
      source.textContent = `Positions: NASA/JPL Horizons, target “${horizonsName}”.`;
      root.hidden = false;
    },
    updateSpacecraft(r) {
      if (!craftRows) return;
      if (!r) {
        for (const el of Object.values(craftRows)) setText(el, "—");
        setText(craftRows.path, "none for the time shown");
        return;
      }
      const e = r.error.posKm;
      setText(craftRows.fromShip, formatKmWithin(r.fromShipKm, e));
      setText(craftRows.fromEarth, formatKmWithin(r.fromEarthKm, e));
      setText(craftRows.light, formatLightTime(r.fromEarthKm / LIGHT_KM_S));
      setText(craftRows.fromSun, formatKmWithin(r.fromSunKm, e));
      setText(craftRows.speed, formatSpeedWithin(r.speedKmS, r.error.speedKmS));
      const day = toIst(r.fetched).slice(0, 10);
      setText(craftRows.path, r.predicted ? `planned (data from ${day})` : `tracked (data from ${day})`);
      setText(craftRows.error, e < 1 ? "1 km" : formatKm(10 ** Math.ceil(Math.log10(e))));
    },
    show(name) {
      const body = BODIES.find((b) => b.name === name);
      if (!body) return;
      const facts = BODY_FACTS[name];
      forget();
      shown = name;
      setTitle(name);
      const planets = BODIES.filter((b) => b.kind === "planet");
      kind.textContent =
        body.kind === "star"
          ? "Our star"
          : body.kind === "moon"
            ? `Moon of ${body.parent ?? "?"}`
            : body.kind === "dwarf"
              ? "Dwarf planet"
              : `Planet, ${ordinal(planets.indexOf(body) + 1)} from the Sun`;

      clear(STORIES[name] ?? "");
      const ratio = body.radiusKm / EARTH_RADIUS_KM;
      row("Radius", `${Math.round(body.radiusKm).toLocaleString("en")} km${name === "Earth" ? "" : ` (${ratio.toPrecision(ratio < 10 ? 2 : 3)} × Earth)`}`);
      live = {
        fromShip: row("From where you are", "…"),
        fromEarth: name === "Earth" ? null : row("From Earth", "…", liveList),
        light: name === "Earth" ? null : row(name === "Sun" ? "Sunlight reaches Earth in" : "Light from here reaches Earth in", "…", liveList),
        fromSun: body.kind === "star" ? null : row("From the Sun", "…", liveList),
      };
      if (facts) {
        if (facts.rotationHours !== undefined) {
          const spin = formatHours(Math.abs(facts.rotationHours));
          row("Spins once in", facts.rotationHours < 0 ? `${spin}, backwards (retrograde)` : spin);
        }
        if (facts.dayHours !== undefined) row("Day (noon to noon)", formatHours(facts.dayHours));
        if (facts.orbitDays !== undefined) {
          row(body.kind === "moon" ? `Orbits ${body.parent ?? "its planet"} in` : "Year", formatDays(facts.orbitDays));
        }
        if (facts.meanTempC !== undefined) row("Mean temperature", `${facts.meanTempC.toLocaleString("en")} °C`);
        if (facts.effectiveTempK !== undefined) row("Surface temperature", `${facts.effectiveTempK.toLocaleString("en")} K`);
        if (facts.moons !== undefined) row("Known moons", String(facts.moons));
      }
      if (SWARM_PLANETS.includes(name)) moonsButton = action("Show all its moons", () => onMoons(name, moonsButton?.getAttribute("aria-pressed") !== "true"));
      moonsButton?.setAttribute("aria-pressed", "false");
      const missions = MISSIONS_OF[name];
      if (missions && onMissions) action(missions[1], () => onMissions(missions[0]));
      note.textContent = LOOK_NOTES[name] ?? moonNote(name, body.parent ?? "its planet");
      source.textContent = BODY_SOURCE;
      root.hidden = false;
    },
    showStar(star, vMag, atUtc, constellation) {
      forget(); // no live rows: a star's distance doesn't change while you fly
      setTitle(star.name);
      kind.textContent = star.spect ? `Star, spectral type ${star.spect}` : "Star";
      clear("");
      if (constellation) row("In the constellation", constellation, liveList);
      if (star.distanceLy === null) {
        row("Distance", "unknown");
      } else {
        const ly = star.distanceLy;
        row("Distance", `${ly < 100 ? ly.toPrecision(3) : Math.round(ly).toLocaleString("en")} light-years`, liveList);
        const leftYear = atUtc.getUTCFullYear() - ly;
        row(
          "The light you see left it",
          ly < 1_000 ? `around ${Math.round(leftYear)} (${formatYearsAgo(ly)} ago)` : `${formatYearsAgo(ly)} ago`,
          liveList,
        );
      }
      row("Brightness from here", `magnitude ${vMag.toFixed(2)}`);
      if (star.luminositySun !== null) row("Gives off", `${star.luminositySun.toLocaleString("en")} × the Sun's light`);
      if (star.temperatureK !== null) row("Surface temperature", `about ${star.temperatureK.toLocaleString("en")} K`);
      note.textContent = STAR_NOTE;
      source.textContent = STAR_SOURCE;
      root.hidden = false;
    },
    hide() {
      forget();
      root.hidden = true;
    },
    update(d) {
      if (!live) return;
      setText(live.fromShip, formatKm(d.fromShipKm));
      setText(live.fromEarth, formatKm(d.fromEarthKm));
      setText(live.light, formatLightTime(d.fromEarthKm / LIGHT_KM_S));
      setText(live.fromSun, formatKm(d.fromSunKm));
    },
  };
}

function formatYearsAgo(years: number): string {
  return years < 100 ? `${years.toPrecision(2)} years` : `${Math.round(years).toLocaleString("en")} years`;
}

function ordinal(n: number): string {
  const suffix = n === 1 ? "st" : n === 2 ? "nd" : n === 3 ? "rd" : "th";
  return `${n}${suffix}`;
}
