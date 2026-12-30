import { isHostMessage, type VicharanToHost } from "./embed-protocol";
import WebGL from "three/addons/capabilities/WebGL.js";
import { type Explorer, type FrameState, mountExplorer, type TravelOptions } from "./explorer";
import { classSwatchCss } from "./render/stars";
import { BODIES } from "./sky/bodies";
import { BODY_MAP_FILES } from "./sky/body-maps";
import { type ConstellationData, isConstellationData } from "./sky/constellations";
import { createEventBook } from "./sky/event-book";
import { EVENT_FINDERS } from "./sky/events";
import { isMissionData } from "./sky/missions-data";
import { isOuterMoonData, type OuterMoonData } from "./sky/outer-moons-data";
import {
  CLASS_MIN_TEMPERATURE_K,
  isStarCatalogue,
  type NamedStar,
  SPECTRAL_CLASSES,
  STAR_STRIDE,
  type StarCatalogue,
} from "./sky/star-catalogue";
import { toSceneTracks } from "./sky/spacecraft";
import { isSpacecraftData } from "./sky/spacecraft-data";
import { isStationData, type StationTrust, toStations } from "./sky/stations";
import { createBodyCard } from "./ui/body-card";
import { createDayNotice } from "./ui/day-notice";
import { createDistanceList, type DistanceEntry } from "./ui/distance-list";
import { createEventWatch, magnifiedText } from "./ui/event-watch";
import { createEventsPanel } from "./ui/events-panel";
import { formatIst, formatIstDay, formatIstTime, formatKm as fmtKm, toIst } from "./ui/format";
import { createHowBig } from "./ui/how-big";
import { createJourney } from "./ui/journey";
import { createMissionsPanel } from "./ui/missions-panel";
import { createRail } from "./ui/rail";
import { createSound } from "./ui/sound";
import { showTextOnly } from "./ui/text-only";
import { createTimeControls, MAX_UTC_MS, MIN_UTC_MS } from "./ui/time-controls";
import "./ui/style.css";

// URL options: ?embed=1 hides the page chrome; ?t=<ISO time>; ?focus=Mars (a world or spacecraft);
// ?clouds=live (trial) uses the day of real clouds written by scripts/fetch-live-clouds.ts;
// ?sun=live (trial) lays the picture written by scripts/fetch-live-sun.ts over the Sun.
const params = new URLSearchParams(location.search);
const embedded = params.get("embed") === "1";
const liveClouds = params.get("clouds") === "live";
const liveSun = params.get("sun") === "live";
document.body.dataset.embed = String(embedded);

const startTime = parseTimeParam(params.get("t")) ?? new Date();
const focusParam = params.get("focus")?.toLowerCase();
const focusBody = BODIES.find((b) => b.name.toLowerCase() === focusParam)?.name;
/** The opening is for a plain visit: a link to a place or a time goes straight there. */
const withIntro = !embedded && !params.has("focus") && !params.has("t");

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const root = byId("explorer");
const hud = byId("hud");
const tools = byId("tools");
const starJump = byId<HTMLSelectElement>("star-jump");
const showConstellations = byId<HTMLInputElement>("show-constellations");
const showGuides = byId<HTMLInputElement>("show-guides");
const announcer = byId("announce");
const legend = byId("star-legend");
const intro = byId("intro");
const distances = byId<HTMLDetailsElement>("distances");
const missionsPanel = byId<HTMLDetailsElement>("missions");
const menuButton = byId<HTMLButtonElement>("menu");
const journeyButton = byId<HTMLButtonElement>("start-journey");
const howBigButton = byId<HTMLButtonElement>("start-how-big");
/** Phones: an open tool covers the view. */
const narrowView = window.matchMedia("(max-width: 760px), (max-height: 520px)");

/** A ?t= time inside the range the clock accepts, or null. */
function parseTimeParam(value: string | null): Date | null {
  const ms = value ? Date.parse(value) : Number.NaN;
  return ms >= MIN_UTC_MS && ms <= MAX_UTC_MS ? new Date(ms) : null;
}

const fmtSpeed = (kmS: number) => (Math.abs(kmS) < 1e5 ? Math.round(kmS).toLocaleString("en") : kmS.toExponential(1));

/** What couldn't be loaded, by thing, in words for the visitor. Empty when all is well. */
const failures = new Map<string, string>();
/** Horizons' own name for each spacecraft, for the card's source line. */
let horizonsNames = new Map<string, string>();
/** Stations and telescopes around Earth that can be visited. */
let stationNames: readonly string[] = [];
/**
 * A HUD line for live data (?clouds=live, ?sun=live). With `refMs`, it says "not from the time
 * shown" whenever the time shown is more than `matchMs` from the data's own time.
 */
interface LiveLine {
  text: string;
  refMs?: number;
  matchMs?: number;
}
let cloudsLine: LiveLine | null = null;
let sunLine: LiveLine | null = null;

function liveText(line: LiveLine | null, timeMs: number): string {
  if (!line) return "";
  if (line.refMs === undefined || line.matchMs === undefined) return `${line.text}\n`;
  const note = Math.abs(timeMs - line.refMs) > line.matchMs ? ", not from the time shown" : "";
  return `${line.text}${note}; trial\n`;
}

let announceTimer = 0;
/** Speaks politely to a screen reader; `waitMs` lets a quick run of changes settle into one. */
function announce(text: string, waitMs = 0) {
  clearTimeout(announceTimer);
  announceTimer = window.setTimeout(() => {
    announcer.textContent = text;
  }, waitMs);
}

const cardRoot = byId("body-card");
const card = createBodyCard(cardRoot, {
  onClose: closeCard,
  // Embedded, the panel is hidden (style.css), so the card doesn't offer it.
  onMissions: embedded
    ? null
    : (place) => {
        setMenu(true); // the panel is inside it
        missionsFromCard = true;
        missions.open(place);
        missionsPanel.querySelector("summary")?.focus();
      },
  onMoons: (planet, on) => void showMoons(planet, on),
});
const rail = createRail(byId("rail"), openPlace);
const sound = createSound();

const distanceList = createDistanceList(
  distances,
  BODIES.map((b) => b.name),
  (name) => {
    openBody(name);
    closeAfterChoice();
  },
);
// Fresh numbers as soon as it opens.
distances.addEventListener("toggle", () => {
  distancesAtMs = -Infinity;
});
/** The list is refreshed this often (ms): readable, and cheap. */
const DISTANCES_EVERY_MS = 500;
let distancesAtMs = -Infinity;

/** How far off a station may be, km, by trust (stationTrust): at worst anywhere along its orbit. */
const STATION_ERROR_KM: Readonly<Record<StationTrust, number>> = { good: 15, rough: 900, "orbit-only": 13_000 };

function refreshDistances(atUtc: Date) {
  const entries: DistanceEntry[] = [];
  for (const b of BODIES) {
    const d = explorer.measure(b.name);
    if (d) entries.push({ name: b.name, fromShipKm: d.fromShipKm, fromSunKm: b.kind === "star" ? null : d.fromSunKm });
  }
  for (const name of horizonsNames.keys()) {
    const r = explorer.spacecraft(name);
    if (r) entries.push({ name, fromShipKm: r.fromShipKm, fromSunKm: r.fromSunKm, errorKm: r.error.posKm });
  }
  for (const name of stationNames) {
    const r = explorer.station(name);
    if (r) entries.push({ name, fromShipKm: r.fromShipKm, fromSunKm: r.fromSunKm, errorKm: STATION_ERROR_KM[r.trust] });
  }
  distanceList.update(entries, atUtc);
}

/** Opening shot: Earth's night side with the Sun about to rise over it. */
const introView = (): TravelOptions => ({ sunrise: true, fill: tallView() ? 0.9 : 0.78 });
/** Whether the words go below the scene rather than beside it. */
const tallView = () => window.innerWidth < window.innerHeight;

let lastNearest = "";
/** Where the ship is parked, as last told to the rail and the sound. */
let lastTarget: string | null = null;

let explorer: Explorer;
try {
  explorer = mountExplorer(root, {
    time: startTime,
    focus: focusBody ?? "Earth",
    ...(withIntro ? { startView: introView() } : {}),
    onFrame,
    onSelect(picked) {
      if (scene) return; // a click in the opening or the journey only looks around
      if (!picked) {
        // A click on empty sky dismisses the card.
        if (card.open) closeCard();
      } else if (picked.kind === "body") openBody(picked.name);
      else if (picked.kind === "spacecraft") openCraft(picked.name);
      else openStar(picked.star, false);
    },
  });
} catch (err) {
  showTextOnly({ root, hud, distances, atUtc: startTime, webgl2: WebGL.isWebGL2Available() });
  // Rethrown on purpose: everything below drives the 3D view, so the module stops here.
  throw err;
}

function onFrame(s: FrameState) {
  const flying = s.target === null && !s.travelling;
  const text =
    (embedded ? `${toIst(s.time).replace("T", " ")} IST\n` : "") +
    (flying
      ? `${fmtSpeed(s.speedKmS)} km/s (game speed)\n${fmtKm(s.nearest.surfaceKm)} above ${s.nearest.name}${s.atSurface ? ", as low as the ship goes" : ""}\n`
      : "") +
    // An event's card says this itself.
    (s.lookingFromEarth && !card.shownEvent ? `${magnifiedText(s.magnified)}\n` : "") +
    liveText(cloudsLine, s.time.getTime()) +
    liveText(sunLine, s.time.getTime()) +
    [...failures.values()].join("\n");
  if (hud.textContent !== text) hud.textContent = text;
  timeControls.update();
  events.update(s);
  if (!embedded && !scene) nameDay(s.time, s.nearest.name);
  const nowMs = performance.now();
  if (distances.open && !embedded && nowMs - distancesAtMs >= DISTANCES_EVERY_MS) {
    distancesAtMs = nowMs;
    refreshDistances(s.time);
  }
  if (card.shown) {
    const d = explorer.measure(card.shown);
    if (d) card.update(d);
  }
  if (card.shownStation) card.updateStation(explorer.station(card.shownStation));
  if (card.shownSpacecraft) card.updateSpacecraft(explorer.spacecraft(card.shownSpacecraft));
  if (!s.travelling && s.target !== lastTarget) {
    lastTarget = s.target;
    rail.setCurrent(s.target);
    if (s.target) sound.setPlace(s.target);
  }
  // Low over a world its bright side can fill the view: the words get a darker ground (style.css).
  const close = String(s.nearest.surfaceKm < 0.6 * (BODIES.find((b) => b.name === s.nearest.name)?.radiusKm ?? 0));
  if (document.body.dataset.close !== close) document.body.dataset.close = close;
  rail.moveShip(s.sunDistanceKm, s.target);
  if (s.nearest.name !== lastNearest) {
    lastNearest = s.nearest.name;
    if (embedded) post({ source: "vicharan", type: "nearest", name: s.nearest.name });
    // Debounced, so flying past several bodies doesn't flood a screen reader. Trips announce themselves.
    if (flying) announce(`Nearest body: ${lastNearest}`, 1500);
  }
}

// Created after the explorer it drives; the first frame (which calls update) comes later, from rAF.
const timeControls = createTimeControls(byId("time-controls"), explorer, announce);

// --- The opening, the journey, and exploring freely ----------------------------
/** What has the screen; null while exploring. */
let scene: "intro" | "journey" | "how-big" | null = null;
/** The last place the journey set off for: the ship may still be on its way when the visitor leaves. */
let journeyTarget: string | null = null;

const journey = createJourney(
  byId("journey"),
  explorer,
  announce,
  (target) => {
    if (!target) return;
    journeyTarget = target;
    sound.setPlace(target);
  },
  () => {
    setScene(null);
    rail.setCurrent(journeyTarget);
    if (journeyTarget && BODIES.some((b) => b.name === journeyTarget)) openCard(journeyTarget);
    root.focus();
  },
);

/** Gives the screen to `next`; whatever had it ends here, whichever way the visitor left it. */
function setScene(next: typeof scene) {
  scene = next;
  if (next !== "journey") journey.stop();
  if (next !== "how-big") howBig.stop();
  explorer.setPaused(next === "how-big");
  journeyButton.setAttribute("aria-current", String(next === "journey"));
  howBigButton.setAttribute("aria-current", String(next === "how-big"));
  if (next) document.body.dataset.scene = next;
  else delete document.body.dataset.scene;
  intro.hidden = next !== "intro";
  explorer.setDrift(next !== null);
  explorer.showGuides(next === null && showGuides.checked);
  if (next === null) rail.setCurrent(lastTarget);
  frameScene();
}

/** The parts of the page that names in the scene must not run under. */
const COVERING = "#home, #menu, [data-embed=true] #tools, #body-card, #zoom, #day-notice button, #time-controls, #rail-moons, .rail-scroll";

/** Moves the scene aside so the words don't cover what they are about: right of them, or above on a tall screen. */
function frameScene() {
  const boxes: number[] = [];
  for (const el of document.querySelectorAll(COVERING)) {
    const r = el.getBoundingClientRect();
    if (r.width > 0) boxes.push(r.left, r.right, r.top, r.bottom);
  }
  explorer.setCovered(boxes);
  const tall = tallView();
  if (scene === "intro") explorer.setFrameShift(tall ? 0 : 0.2, tall ? -0.13 : 0.04);
  else {
    const share = scene === "journey" ? 0.17 : card.open ? 0.12 : 0;
    explorer.setFrameShift(tall ? 0 : share, tall && share > 0 ? roomAbove(scene === "journey" ? byId("journey") : cardRoot) : 0);
  }
}

/** On a tall screen: how far to move the scene, as a share of the height, to centre it between the top bar and the words. */
function roomAbove(words: HTMLElement): number {
  const middlePx = (byId("top").getBoundingClientRect().bottom + words.getBoundingClientRect().top) / 2;
  return Math.min(middlePx / window.innerHeight - 0.5, 0);
}
/** On a tall screen with the card open: the most of the width a world can fill and still sit clear of the words. */
function cardFit(): TravelOptions {
  if (!tallView() || !card.open) return {};
  const roomPx = cardRoot.getBoundingClientRect().top - byId("top").getBoundingClientRect().bottom;
  return { maxFill: Math.max((roomPx * 0.94) / window.innerWidth, 0.2) };
}
new ResizeObserver(frameScene).observe(cardRoot);
new ResizeObserver(frameScene).observe(byId("rail-moons"));
new ResizeObserver(frameScene).observe(byId("journey"));
window.addEventListener("resize", frameScene);

function startJourney() {
  closePanels();
  if (journey.active) return menuButton.focus(); // already on: only the menu closes
  if (card.open) closeCard();
  setScene("journey");
  journey.start();
}

/** The opening was up when "How big?" started, so leaving it goes back there. */
let introUnderneath = false;
const howBig = createHowBig({
  root: byId("how-big"),
  now: () => explorer.time(),
  dataUrl: `${import.meta.env.BASE_URL}data/`,
  announce,
  onEnd() {
    if (introUnderneath) showIntro();
    else setScene(null); // back to the same place, with its card if it was open
    root.focus();
  },
});
howBigButton.addEventListener("click", () => {
  closePanels();
  if (howBig.active) return menuButton.focus();
  introUnderneath = scene === "intro";
  setScene("how-big");
  howBig.start();
});
journeyButton.addEventListener("click", startJourney);
byId("intro-journey").addEventListener("click", startJourney);
byId("intro-free").addEventListener("click", () => {
  openBody("Earth");
  root.focus();
});
// Taking the controls during the opening is an answer too.
const leaveIntro = () => {
  if (scene === "intro") setScene(null);
};
root.addEventListener("pointerdown", leaveIntro);
root.addEventListener("wheel", leaveIntro, { passive: true });
root.addEventListener("keydown", (e) => {
  if (/^(Key[WASDQE]|Arrow\w+)$/.test(e.code)) leaveIntro();
});

/** The opening, for the time shown. */
function showIntro() {
  const at = explorer.time();
  byId("intro-time").textContent = `at ${formatIstTime(at)} on ${formatIstDay(at)}`;
  setScene("intro");
}

if (withIntro) {
  showIntro();
} else if (focusBody && !embedded) {
  openCard(focusBody);
  if (tallView()) explorer.flyTo(focusBody, { ...cardFit(), durationS: 0 });
}

/** The name and logo: back to the opening, over Earth as it is now. */
function goHome() {
  closePanels();
  closeCard();
  timeControls.run(new Date(), 1);
  explorer.flyTo("Earth", introView());
  sound.setPlace("Earth");
  history.replaceState(null, "", location.pathname);
  showIntro();
  announce("Home: Earth as it is now");
}
byId("home").addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return; // a new tab or window, as for any link
  e.preventDefault();
  goHome();
});

// --- Going places ----------------------------------------------------------------
/** Goes to anything with a place in the scene, by name. */
function openPlace(name: string) {
  if (BODIES.some((b) => b.name === name)) openBody(name);
  else openCraft(name);
}

function clearSelection() {
  events.stop();
  explorer.showMoons(null, []);
  explorer.selectStar(null);
  explorer.selectSpacecraft(null);
  starJump.value = "";
}

function openCard(name: string) {
  card.show(name);
  frameScene();
}

/** Goes to a body, leaving the card as it is. */
function visitBody(name: string, travel: TravelOptions) {
  if (scene) setScene(null);
  clearSelection();
  rail.setCurrent(name);
  sound.setPlace(name);
  explorer.flyTo(name, travel);
}

/** Goes to a body and opens its card. */
function openBody(name: string) {
  if (scene) setScene(null); // first: the card has no size to fit around during a scene
  openCard(name);
  visitBody(name, cardFit());
  announce(`Going to ${name}. Details open; press Escape to close.`);
}

/** Goes to a spacecraft or station and opens its card. */
function openCraft(name: string) {
  if (scene) setScene(null);
  clearSelection();
  explorer.selectSpacecraft(name);
  explorer.flyTo(name);
  rail.setCurrent(name);
  if (stationNames.includes(name)) card.showStation(name);
  else card.showSpacecraft(name, horizonsNames.get(name) ?? name);
  frameScene();
  announce(`Going to ${name}. Details open; press Escape to close.`);
}

/** Fetched the first time a planet's small moons are asked for. */
let outerMoons: OuterMoonData | null = null;
/** How the small moons are framed: from above, so the orbits open up. */
const MOONS_VIEW: TravelOptions = { view: { phaseDeg: 48, elevationDeg: 38 }, fill: 0.92 };

async function showMoons(planet: string, on: boolean) {
  if (!on) {
    explorer.showMoons(null, []);
    explorer.flyTo(planet, cardFit());
    card.setMoons(false, "");
    return;
  }
  card.setMoons(true, "Fetching their orbits…");
  try {
    outerMoons ??= await fetchJson("outer-moons.json", isOuterMoonData);
  } catch (err) {
    console.error("Vicharan: couldn't load the small moons", err);
    card.setMoons(false, "The small moons couldn't load. Check your connection and try again.");
    return;
  }
  if (card.shown !== planet) return; // the visitor went elsewhere meanwhile
  const entry = outerMoons.planets.find((p) => p.planet === planet);
  const moons = entry?.moons ?? [];
  const dots = explorer.showMoons(planet, moons);
  const total = dots + BODIES.filter((b) => b.parent === planet).length;
  explorer.flyTo(planet, { ...MOONS_VIEW, ...cardFit(), frameKm: Math.max(...moons.map((m) => m.aKm)) });
  const missing = (entry?.known ?? total) - total;
  const text =
    `${total} of ${planet}\u2019s ${entry?.known} known moons, each where it is now. Blue ones go around backwards: probably strays it caught.` +
    (missing > 0 ? ` The other ${missing} ${missing === 1 ? "has an orbit" : "have orbits"} we can\u2019t place well enough.` : "") +
    " Point at a dot, or tap it, for its name.";
  card.setMoons(true, text);
  announce(text);
}

/** Labels a named star and opens its card; from the "Look at" list, also turns to face it. */
function openStar(star: NamedStar, turnToFace: boolean) {
  if (!starCatalogue) return;
  if (scene) setScene(null);
  events.stop();
  explorer.selectSpacecraft(null);
  explorer.selectStar(star, turnToFace);
  starJump.value = star.name;
  const con = constellations?.constellations.find((c) => c.abbr === star.constellation);
  const conName = con ? (con.meaning ? `${con.name} (${con.meaning})` : con.name) : star.constellation;
  card.showStar(star, starCatalogue.stars[star.index * STAR_STRIDE + 2] ?? 0, explorer.time(), conName);
  frameScene();
  announce(`${star.name}: details open. Press Escape to close.`);
}

function closeCard() {
  card.hide();
  clearSelection();
  frameScene();
  root.focus();
}

// --- Events in the sky ---------------------------------------------------------------
const events = createEventWatch({
  explorer,
  clock: timeControls,
  card,
  announce,
  fit: cardFit,
  onStart() {
    closeAfterChoice();
    if (scene) setScene(null);
    clearSelection();
  },
  onGo(place) {
    frameScene();
    rail.setCurrent(place);
    sound.setPlace(place);
  },
});
const eventBook = createEventBook(EVENT_FINDERS, new Date(MIN_UTC_MS));
createEventsPanel({ panel: byId<HTMLDetailsElement>("events"), book: eventBook, now: () => explorer.time(), onWatch: (e) => events.watch(e) });
/** Names what happens in the sky on the day shown; called every frame. */
const nameDay = createDayNotice({
  root: byId("day-notice"),
  book: eventBook,
  watched: () => events.event,
  onWatch: (e) => events.watch(e),
  onResize: frameScene,
  announce,
});

// --- Tools -------------------------------------------------------------------------
const openPanel = () => tools.querySelector<HTMLDetailsElement>("details[open]");

function closePanels() {
  setMenu(false);
  const panel = openPanel();
  if (!panel) return;
  const hadFocus = panel.contains(document.activeElement);
  panel.open = false;
  if (hadFocus) panel.querySelector("summary")?.focus();
}

/** A choice in a panel changes the view, so the panel gets out of its way. */
function closeAfterChoice() {
  setMenu(false);
  // Focus goes to the view: the panel's own button is now hidden.
  const panel = openPanel();
  if (panel) panel.open = false;
  root.focus();
}

/** The missions panel was opened from a card, so closing it leads back there and not to the menu. */
let missionsFromCard = false;
missionsPanel.querySelector("summary")?.addEventListener("click", () => {
  if (!missionsFromCard || !missionsPanel.open) return;
  setMenu(false);
  root.focus();
});

const menuIsOpen = () => document.body.dataset.menu === "true";

function setMenu(open: boolean) {
  if (!open) missionsFromCard = false;
  menuButton.setAttribute("aria-expanded", String(open));
  document.body.dataset.menu = String(open);
}
menuButton.addEventListener("click", () => {
  const open = !menuIsOpen();
  closePanels();
  setMenu(open);
});

const menuItems = [...tools.querySelectorAll<HTMLElement>(":scope > button, summary")];
// Arrow keys, Home and End move along the menu, as Tab does; Down on its button goes into it.
menuButton.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowDown") return;
  e.preventDefault();
  if (!menuIsOpen()) menuButton.click();
  if (!openPanel()) menuItems[0]?.focus();
});
tools.addEventListener("keydown", (e) => {
  const at = menuItems.findIndex((item) => item === e.target);
  if (at === -1 || !menuIsOpen() || openPanel()) return;
  const last = menuItems.length - 1;
  const to = { ArrowDown: at === last ? 0 : at + 1, ArrowUp: at === 0 ? last : at - 1, Home: 0, End: last }[e.key];
  if (to === undefined) return;
  e.preventDefault();
  menuItems[to]?.focus();
});
// Tabbing on past the menu closes it. An open tool stays, so it can be read while flying.
tools.addEventListener("focusout", (e) => {
  const next = e.relatedTarget;
  if (!(next instanceof Node) || tools.contains(next) || next === menuButton) return;
  if (!openPanel()) setMenu(false);
});

tools.addEventListener(
  "toggle",
  (e) => {
    if (!(e.target instanceof HTMLDetailsElement) || !e.target.open) return;
    if (!howBig.active) return;
    howBig.pause(); // nothing goes by unseen behind the panel
    // The frame loop, which keeps the list fresh, is asleep.
    if (e.target === distances) refreshDistances(explorer.time());
  },
  true, // toggle doesn't bubble
);

// Escape closes one thing at a time, from anywhere: the open panel, else the journey or opening, else the card.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (openPanel()) {
    const menuOpen = menuIsOpen();
    closePanels();
    if (menuOpen) menuButton.focus();
  } else if (menuIsOpen()) {
    setMenu(false);
    menuButton.focus();
  } else if (howBig.active) howBig.leave();
  else if (journey.active) journey.leave();
  else if (scene === "intro") leaveIntro();
  else if (card.open) closeCard();
});

// A click outside an open panel closes it; a drag to look around doesn't, so it can stay open while flying.
/** A press that moves more than this is a drag, not a click (as in the explorer). */
const CLICK_MAX_MOVE_PX = 5;
let pressAt: { x: number; y: number } | null = null;
document.addEventListener("pointerdown", (e) => {
  pressAt = { x: e.clientX, y: e.clientY };
});
document.addEventListener("pointerup", (e) => {
  const wasClick = pressAt !== null && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) <= CLICK_MAX_MOVE_PX;
  pressAt = null;
  const panel = openPanel();
  if (!wasClick || !(e.target instanceof Node)) return;
  if (panel && !panel.contains(e.target)) panel.open = false;
  if (!tools.contains(e.target) && !menuButton.contains(e.target)) setMenu(false);
});

/** Each press of a zoom button changes the height above the surface by this factor. */
const ZOOM_STEP = 1.5;
for (const b of document.querySelectorAll<HTMLButtonElement>("[data-zoom]")) {
  b.addEventListener("click", () => explorer.approach(b.dataset.zoom === "in" ? 1 / ZOOM_STEP : ZOOM_STEP));
}

const soundButton = byId("sound");
soundButton.addEventListener("click", () => soundButton.setAttribute("aria-pressed", String(sound.toggle())));

/** The catalogue given to the explorer, kept for star magnitudes. */
let starCatalogue: StarCatalogue | null = null;

/** Arrow keys change the list at every press, so on wide screens it stays open for them. */
let starByKeyboard = false;
starJump.addEventListener("keydown", () => {
  starByKeyboard = true;
});
starJump.addEventListener("pointerdown", () => {
  starByKeyboard = false;
});
starJump.addEventListener("change", () => {
  const star = starCatalogue?.named.find((n) => n.name === starJump.value);
  if (star) openStar(star, true);
  else closeCard();
  if (narrowView.matches || !starByKeyboard) closeAfterChoice();
});
showGuides.addEventListener("change", () => {
  if (scene) setScene(null); // names and orbits are only drawn while exploring
  explorer.showGuides(showGuides.checked);
});
root.focus();

// Stars and the rest load after the first frame; the planets don't wait for them. Surface maps
// are only registered here: each is fetched when its body first shows a disc.
requestAnimationFrame(() => {
  void loadStars();
  void loadMilkyWay();
  void loadConstellations();
  void loadSpacecraft();
  void loadEarthMap();
  loadBodyMaps();
  if (liveSun) void loadSunPicture();
});

async function loadStars() {
  try {
    const data = await fetchJson("stars.json", isStarCatalogue);
    explorer.setStars(data);
    starCatalogue = data;
    buildStarLegend(data);
    for (const n of data.named) starJump.add(new Option(n.name, n.name));
    starJump.disabled = false;
  } catch (err) {
    console.error("Vicharan: couldn't load stars", err);
    failures.set("stars", "The stars couldn't load. Planet positions are unaffected.");
  }
}

/** Fetches a file from public/data/ and checks it. */
async function fetchJson<T>(file: string, isValid: (v: unknown) => v is T): Promise<T> {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${file}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data: unknown = await res.json();
  if (!isValid(data)) throw new Error(`${file} failed validation`);
  return data;
}

async function loadSpacecraft() {
  const [craft, around] = await Promise.allSettled([fetchJson("spacecraft.json", isSpacecraftData), fetchJson("stations.json", isStationData)]);
  if (craft.status === "rejected") {
    console.error("Vicharan: couldn't load spacecraft", craft.reason);
    failures.set("spacecraft", "The spacecraft couldn't load. Planets are unaffected.");
  }
  if (around.status === "rejected") {
    console.error("Vicharan: couldn't load stations", around.reason);
    failures.set("stations", "The space stations and Hubble couldn't load. Planets are unaffected.");
  }
  const tracks = craft.status === "fulfilled" ? toSceneTracks(craft.value) : [];
  const stations = around.status === "fulfilled" ? toStations(around.value) : [];
  explorer.setSpacecraft(tracks, stations);
  horizonsNames = new Map(tracks.map((t) => [t.name, t.horizonsName]));
  stationNames = stations.map((s) => s.name);
  const names = [...stationNames, ...horizonsNames.keys()];
  rail.setCraft(names);
  distanceList.addRows(names, (name) => {
    openCraft(name);
    closeAfterChoice();
  });
  distancesAtMs = -Infinity;
  // A link to a spacecraft can only be followed once its place is known.
  const linked = names.find((name) => name.toLowerCase() === focusParam);
  if (linked) openCraft(linked);
}

/** A mission's name in NASA's catalogue where the scene calls the craft something else. */
const SCENE_NAMES: Readonly<Record<string, string>> = { Juice: "JUICE", "OSIRIS-REx / APEX": "OSIRIS-APEX" };

const missions = createMissionsPanel({
  panel: missionsPanel,
  load: () => fetchJson("missions.json", isMissionData),
  inScene(mission) {
    const name = SCENE_NAMES[mission] ?? mission;
    return stationNames.includes(name) || horizonsNames.has(name) ? name : null;
  },
  onGo(craft) {
    closePanels();
    openCraft(craft);
    root.focus();
  },
});

async function loadMilkyWay() {
  try {
    await explorer.loadMilkyWay(`${import.meta.env.BASE_URL}data/milky-way.png`);
  } catch (err) {
    console.error("Vicharan:", err);
    failures.set("milky-way", "The Milky Way couldn't load. Stars and planets are unaffected.");
  }
}

/** The constellation figures given to the explorer, kept for names on star cards. */
let constellations: ConstellationData | null = null;

async function loadConstellations() {
  try {
    const data = await fetchJson("constellations.json", isConstellationData);
    explorer.setConstellations(data);
    constellations = data;
    showConstellations.disabled = false;
  } catch (err) {
    console.error("Vicharan: couldn't load constellations", err);
  }
}

showConstellations.addEventListener("change", () => {
  if (scene) setScene(null);
  explorer.showConstellations(showConstellations.checked);
});

async function loadEarthMap() {
  const data = `${import.meta.env.BASE_URL}data/`;
  try {
    await explorer.loadEarthMaps({
      day: `${data}2k_earth_daymap.jpg`,
      night: `${data}2k_earth_nightmap.jpg`,
      clouds: await cloudMapUrl(data),
      roughness: `${data}earth-roughness.png`,
    });
  } catch (err) {
    console.error("Vicharan:", err);
    failures.set("earth", `Earth: ${err instanceof Error ? err.message : "maps couldn't load"}`);
  }
}

/** Bodies whose map failed, for the HUD. */
const failedMaps: string[] = [];

/** Each body's map is fetched when the ship first sees its disc (Explorer.loadBodyMaps). */
function loadBodyMaps() {
  const data = `${import.meta.env.BASE_URL}data/`;
  const bodies = Object.fromEntries(Object.entries(BODY_MAP_FILES).map(([name, file]) => [name, `${data}${file}`]));
  explorer.loadBodyMaps({ bodies, saturnRings: `${data}2k_saturn_ring_alpha.png`, moonRelief: `${data}moon-relief.png` }, (names) => {
    failedMaps.push(...names);
    failures.set("maps", `Maps couldn't load, so these show plain colours: ${failedMaps.join(", ")}`);
  });
}

/** What scripts/fetch-live-clouds.ts writes next to the live cloud map. */
interface LiveCloudsMeta {
  /** UTC day the imagery was taken, YYYY-MM-DD. */
  day: string;
  satellite: string;
}

function isLiveCloudsMeta(v: unknown): v is LiveCloudsMeta {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  return (
    typeof m.day === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(m.day) &&
    !Number.isNaN(Date.parse(`${m.day}T12:00:00Z`)) &&
    typeof m.satellite === "string" &&
    /^[A-Za-z0-9-]{1,16}$/.test(m.satellite)
  );
}

/** Live clouds are a daily picture; further than this from midday of that day, say they don't match. */
const LIVE_CLOUDS_MATCH_MS = 36 * 3_600_000;

/** URL of the cloud map to use; with ?clouds=live, the trial map if it exists and is valid. */
async function cloudMapUrl(data: string): Promise<string> {
  const fixed = `${data}2k_earth_clouds.jpg`;
  if (!liveClouds) return fixed;
  try {
    const res = await fetch(`${data}earth-clouds-live.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const meta: unknown = await res.json();
    if (!isLiveCloudsMeta(meta)) throw new Error("earth-clouds-live.json failed validation");
    cloudsLine = {
      text: `Clouds: real, NASA GIBS (VIIRS ${meta.satellite}), ${meta.day}`,
      refMs: Date.parse(`${meta.day}T12:00:00Z`),
      matchMs: LIVE_CLOUDS_MATCH_MS,
    };
    return `${data}earth-clouds-live.png`;
  } catch (err) {
    console.error("Vicharan: no live clouds; run scripts/fetch-live-clouds.ts", err);
    cloudsLine = { text: "Clouds: live clouds unavailable, showing fixed clouds" };
    return fixed;
  }
}

/** What scripts/fetch-live-sun.ts writes next to the Sun picture. */
interface LiveSunMeta {
  /** When SDO took the picture, UTC, YYYY-MM-DDTHH:MM:SSZ. */
  time: string;
}

function isLiveSunMeta(v: unknown): v is LiveSunMeta {
  if (typeof v !== "object" || v === null) return false;
  const m = v as Record<string, unknown>;
  return (
    typeof m.time === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(m.time) &&
    !Number.isNaN(Date.parse(m.time))
  );
}

/** Sunspots change within a day or two; further than this from the picture, say it doesn't match. */
const LIVE_SUN_MATCH_MS = 24 * 3_600_000;

async function loadSunPicture() {
  const data = `${import.meta.env.BASE_URL}data/`;
  try {
    const res = await fetch(`${data}sun-live.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const meta: unknown = await res.json();
    if (!isLiveSunMeta(meta)) throw new Error("sun-live.json failed validation");
    await explorer.loadSunPicture(`${data}sun-live.png`);
    sunLine = {
      text: `Sun: real, courtesy of NASA/SDO and the HMI science team (via Helioviewer), ${formatIst(new Date(meta.time))}, side facing Earth`,
      refMs: Date.parse(meta.time),
      matchMs: LIVE_SUN_MATCH_MS,
    };
  } catch (err) {
    console.error("Vicharan: no live Sun picture; run scripts/fetch-live-sun.ts", err);
    sunLine = { text: "Sun: live picture unavailable, showing fixed map" };
  }
}

/** The star colours legend: one swatch per class, coloured as the stars are drawn. */
function buildStarLegend(catalogue: StarCatalogue) {
  const rows = SPECTRAL_CLASSES.map((cls, i) => {
    const min = CLASS_MIN_TEMPERATURE_K[i]!;
    const max = i > 0 ? CLASS_MIN_TEMPERATURE_K[i - 1] : undefined;
    const range =
      max === undefined
        ? `${min.toLocaleString("en")} K and hotter`
        : min === 0
          ? `below ${max.toLocaleString("en")} K`
          : `${min.toLocaleString("en")}–${max.toLocaleString("en")} K`;
    return { cls, range, color: classSwatchCss(catalogue.colours, i) };
  });
  for (const r of rows) {
    const li = document.createElement("li");
    const swatch = document.createElement("span");
    swatch.className = "swatch";
    swatch.style.background = r.color;
    swatch.setAttribute("aria-hidden", "true");
    const cls = document.createElement("b");
    cls.textContent = r.cls;
    li.append(swatch, cls, ` ${r.range}`);
    legend.append(li);
  }
}

// --- Embedding in Kaksha -----------------------------------------------------
// Only these parent origins may control the explorer. Set VITE_ALLOWED_PARENTS
// (comma-separated) for production, e.g. "https://kaksha.example".
const allowedParents = (
  import.meta.env.VITE_ALLOWED_PARENTS ?? "http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:8080"
)
  .split(",")
  .map((s: string) => s.trim())
  .filter(Boolean);

function post(msg: VicharanToHost) {
  if (window.parent === window) return;
  for (const origin of allowedParents) window.parent.postMessage(msg, origin);
}

window.addEventListener("message", (e) => {
  if (e.source !== window.parent || !allowedParents.includes(e.origin)) return;
  if (!isHostMessage(e.data)) return;
  const m = e.data;
  if (m.type === "setTime") explorer.setTime(new Date(m.iso));
  else if (m.type === "setRate") explorer.setRate(m.rate);
  else if (m.type === "flyTo") explorer.flyTo(m.name);
});
if (embedded) post({ source: "vicharan", type: "ready" });
