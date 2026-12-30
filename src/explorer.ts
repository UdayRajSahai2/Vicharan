import type { Body } from "astronomy-engine";
import * as THREE from "three";
import { attachFlightKeys, keepAboveSurface, minDistanceFromCentreKm, type Ship, steerByDrag, stepFlight } from "./flight/flight";
import {
  clampElevation,
  easeInOut,
  framingDistanceKm,
  lookAlong,
  type OrbitPlace,
  type ParkingView,
  parkingPlace,
  placeFromOffset,
  placeOffsetKm,
  tripBow,
  tripFraction,
  tripPointKm,
} from "./flight/travel";
import { ATMOSPHERES, createAtmosphere } from "./render/atmosphere";
import { createConstellationFigures, type ConstellationFigures } from "./render/constellations";
import { type CraftModel, createCraftModel, hasModel, modelHalfSizeKm } from "./render/craft-models";
import { createMilkyWay } from "./render/milky-way";
import { createEarthLook, type EarthLook, type EarthMapUrls } from "./render/earth";
import { createEarthSky } from "./render/earth-sky";
import { applyMapSpec, applyMoonRelief, MAP_SPECS } from "./render/moon-map";
import { createMoonSwarm, type MoonSwarm } from "./render/moon-swarm";
import { createLineUp } from "./render/line-up";
import { createOrbitLines } from "./render/orbits";
import { createRingUniforms, createSaturnRings, MAP_OUTER_KM, ringShadowPatch } from "./render/rings";
import { createSpacecraftView, type SpacecraftView } from "./render/spacecraft";
import { createStarField, disposeStarField, type StarField } from "./render/stars";
import { createSunGlow } from "./render/sun-glow";
import { createSunPicture } from "./render/sun-picture";
import { applySunSurface } from "./render/sun-surface";
import { applySunlight, createSunlightUniforms, MAX_OCCLUDERS } from "./render/sunlight";
import { loadTextures } from "./render/textures";
import { BODIES, type BodyInfo, helioPositionsKm, orientationScene, outerRadiusKm, seenFromEarthKm, surfaceRadiusKm } from "./sky/bodies";
import type { ConstellationData } from "./sky/constellations";
import { type BodyAxes, bodyAxesScene, earthAxesScene } from "./sky/rotation";
import { distanceKm, raDecToSceneUnit, type Vec3, type Vec3Km } from "./sky/frames";
import { type InterpolationError, interpolationError, type Spacecraft, spacecraftStateAt } from "./sky/spacecraft";
import type { MoonElements } from "./sky/moon-orbit";
import { MOON_ELEMENTS, moonDays } from "./sky/moons";
import { earthFrame, type Station, stationPresent, stationStateAt, type StationTrust, stationTrust } from "./sky/stations";
import { type NamedStar, STAR_STRIDE, type StarCatalogue } from "./sky/star-catalogue";

export interface ExplorerOptions {
  /** Start time. Defaults to now. The clock then runs at real time × rate. */
  time?: Date;
  rate?: number;
  /** Body to start next to. Defaults to Earth. */
  focus?: string;
  /** How to see it at the start. Defaults to the body's usual view. */
  startView?: TravelOptions;
  /** Called every frame with what the HUD shows; the host app may draw its own HUD. */
  onFrame?: (s: FrameState) => void;
  /**
   * Called when the visitor clicks or taps a body (or its label) or a named star, and with null
   * when they click empty sky (a drag to look is not a click and calls nothing).
   */
  onSelect?: (picked: Picked | null) => void;
}

/** How to arrive somewhere. */
export interface TravelOptions {
  /** Where to park around it. */
  view?: ParkingView;
  /** Park above this place on Earth instead (degrees, north and east positive). */
  above?: { latDeg: number; lonDeg: number };
  /** Park in its shadow instead, with the Sun about to rise over its upper right edge. */
  sunrise?: boolean;
  /** Share of the narrower side of the view the body fills. */
  fill?: number;
  /** The most of the narrower side it may fill, where words leave it little room. */
  maxFill?: number;
  /** Frame this much around the body, km from its centre, instead of its own size. */
  frameKm?: number;
  /** Length of the trip, seconds; 0 jumps. Always a jump when the visitor asks for reduced motion. */
  durationS?: number;
}

/** How to look at something from Earth. */
export interface LookOptions {
  /** Width of sky to show across the narrower side of the view, degrees. Defaults to the body filling `fill` of it. */
  fieldDeg?: number;
  fill?: number;
  /** The most of the narrower side the body or field may take, where words leave it little room. */
  maxFill?: number;
  /** Watch from this place on Earth (degrees, north and east positive). Defaults to wherever the body is overhead. */
  place?: { latDeg: number; lonDeg: number };
}

/** What a click picked: a body in BODIES by name, a spacecraft by name, or a named star from the catalogue. */
export type Picked = { kind: "body"; name: string } | { kind: "spacecraft"; name: string } | { kind: "star"; star: NamedStar };

/** A spacecraft at the time shown. */
export interface SpacecraftReading extends BodyDistances {
  /** Speed relative to the Sun. */
  speedKmS: number;
  /** Estimated interpolation error near the time shown (see interpolationError). */
  error: InterpolationError;
  /** True after the time Horizons was asked: the position is the mission's prediction. */
  predicted: boolean;
  /** When Horizons was asked. */
  fetched: Date;
}

/** A station or telescope in orbit around Earth at the time shown. */
export interface StationReading extends BodyDistances {
  /** Above Earth's surface (its equatorial and polar radii). */
  altitudeKm: number;
  /** Speed around Earth. */
  speedKmS: number;
  /** The place on Earth it is above, degrees, north and east positive. */
  latDeg: number;
  lonDeg: number;
  /** False while Earth's shadow covers it completely. */
  sunlit: boolean;
  trust: StationTrust;
  /** When its orbit was measured. */
  measured: Date;
  periodMin: number;
}

/** Live distances to one body, km, from the ship's place and the time shown. */
export interface BodyDistances {
  /** Ship to the body's centre. */
  fromShipKm: number;
  /** Earth's centre to the body's centre (0 for Earth). */
  fromEarthKm: number;
  /** Sun's centre to the body's centre. */
  fromSunKm: number;
}

export interface FrameState {
  time: Date;
  speedKmS: number;
  /** The body or spacecraft the ship is circling, or null while travelling or flying freely. */
  target: string | null;
  travelling: boolean;
  /** How many times the telescope enlarges the view while looking from Earth (lookFromEarth); 1 otherwise. */
  magnified: number;
  /** Looking from Earth through the telescope. */
  lookingFromEarth: boolean;
  nearest: { name: string; surfaceKm: number };
  sunDistanceKm: number;
  /** True while the ship is held at the nearest body's minimum altitude. */
  atSurface: boolean;
}

export interface Explorer {
  setTime(t: Date): void;
  setRate(rate: number): void;
  /** The time shown (UTC instant). */
  time(): Date;
  /** Travels to a body or spacecraft and circles it until the visitor flies off. Unknown names do nothing. */
  flyTo(name: string, options?: TravelOptions): void;
  /**
   * Looks at a body as people on Earth see it, through a telescope: from just above the ground, with everything
   * drawn where its light shows it (seenFromEarthKm). Lasts until the visitor travels or flies off. Unknown names, and Earth, do nothing.
   */
  lookFromEarth(name: string, options?: LookOptions): void;
  /** Joins these bodies with a thin line, in order, and names them before any others; fewer than two removes it. */
  showLineUp(names: readonly string[]): void;
  /** Moves closer (factor < 1) or farther (> 1) by scaling the height above the surface. */
  approach(factor: number): void;
  /** Turns to face a direction on the sky, J2000, easing there. */
  faceSky(raHours: number, decDeg: number): void;
  /** Stops drawing while something else covers the view. The clock keeps up with the real one when it starts again. */
  setPaused(on: boolean): void;
  /** Slowly circles the body the ship is parked at. Ignored when the visitor asks for reduced motion. */
  setDrift(on: boolean): void;
  /** Moves the scene's centre by a share of the view's width (right) and height (down), to leave room for text. */
  setFrameShift(right: number, down: number): void;
  /** Parts of the view the page has covered (flat [left, right, top, bottom] each, CSS px from its top left): no names are drawn there. */
  setCovered(boxes: readonly number[]): void;
  /** Shows or hides the names and orbit lines. */
  showGuides(visible: boolean): void;
  /** Distances to a body or spacecraft this frame, or null for an unknown name (or a spacecraft outside its track). */
  measure(name: string): BodyDistances | null;
  /** Shows spacecraft tracks (from toSceneTracks) and the stations around Earth (from toStations). Replaces any previous ones. */
  setSpacecraft(tracks: readonly Spacecraft[], stations: readonly Station[]): void;
  /** A spacecraft at the time shown, or null for an unknown name or a time outside its track. */
  spacecraft(name: string): SpacecraftReading | null;
  /** A station at the time shown, or null for an unknown name or a time its orbit isn't known for. */
  station(name: string): StationReading | null;
  /**
   * Shows a planet's small moons as dots with their orbits, or none for null: the inner ones and `outer`
   * (validated with isOuterMoonData). Returns how many. Pointing at a dot names it.
   */
  showMoons(planet: string | null, outer: readonly MoonElements[]): number;
  /** Marks a spacecraft as selected (its label is placed before any other) until cleared with null. */
  selectSpacecraft(name: string | null): void;
  /** Shows a star catalogue (already validated with isStarCatalogue). Replaces any previous one. */
  setStars(catalogue: StarCatalogue): void;
  /**
   * Labels a named star (from the catalogue given to setStars) until cleared with null.
   * With `turnToFace`, also turns the ship to look straight at it.
   */
  selectStar(star: NamedStar | null, turnToFace?: boolean): void;
  /** Builds the constellation figures (already validated with isConstellationData), hidden until shown. */
  setConstellations(data: ConstellationData): void;
  /** Shows or hides the constellation lines and names. */
  showConstellations(visible: boolean): void;
  /**
   * Dresses Earth with its day, night, cloud and roughness maps, fetched the first time Earth's
   * disc is MAP_LOAD_PX across (so the promise stays pending until then). Applies the ones that
   * load and rejects naming any that didn't; with no day map Earth keeps its plain colour.
   */
  loadEarthMaps(urls: EarthMapUrls): Promise<void>;
  /**
   * Puts surface maps on other bodies (Earth: use loadEarthMaps), with Saturn's rings coming with
   * Saturn. Each body's map is fetched the first time its disc is MAP_LOAD_PX across. Names that
   * don't load (or aren't bodies) go to `onFailed`, maybe several times; those bodies keep their colour.
   */
  loadBodyMaps(maps: BodyMapUrls, onFailed: (names: string[]) => void): void;
  /**
   * Lays a real picture of the Sun (grey + alpha, body-map layout, from scripts/fetch-live-sun.ts)
   * over the Sun's map. Rejects if it doesn't load; the Sun keeps its map.
   */
  loadSunPicture(url: string): Promise<void>;
  /** Shows the Milky Way's glow behind the stars (map from scripts/make-milky-way.ts). Rejects if it doesn't load. */
  loadMilkyWay(url: string): Promise<void>;
  destroy(): void;
}

/**
 * Map URLs. Body maps are equirectangular, north up, longitude 0° in the centre and −180° at the
 * left edge (the layout `bodyAxesScene` orients). The ring map is read radially, inner edge left.
 */
export interface BodyMapUrls {
  /** By body name, as in BODIES. */
  bodies: Record<string, string>;
  saturnRings?: string;
  /** The Moon's slopes (scripts/make-moon-relief.ts), fetched when its disc is RELIEF_LOAD_PX across. */
  moonRelief?: string;
}

/** Key under which the ring map is loaded alongside the body maps. */
const RINGS_KEY = "Saturn's rings";

/**
 * A body's maps are fetched the first time its disc is this many CSS pixels across. Smaller, it
 * is a dot a map couldn't change, so a visit starting at Earth skips the far planets' maps.
 */
const MAP_LOAD_PX = 1;
/** The Moon's slopes only show once it is a real disc. */
const RELIEF_LOAD_PX = 40;

/** The scene's sunlight. Stylised: the same at every distance, as if the camera set its exposure at each stop. */
const SUN_INTENSITY = 3.4;
/** Sunlight Earth's air bends into its shadow, seen on the eclipsed Moon: linear RGB share. Stylised colour and strength. */
const EARTH_SHADOW_GLOW = [0.11, 0.025, 0.008] as const;

/** The ship's own view, degrees from top to bottom, and the narrowest the telescope goes: Pluto fills it. */
const FOV_DEG = 50;
const MIN_FOV_DEG = 2e-5;
/** Looking from Earth, the ship hangs this far above the ground towards what it looks at: above the air, and near enough that things line up as they do for people below. */
const LOOKOUT_KM = 300;
/** The telescope opens this many times wider than it ends, and closes in. */
const LENS_START = 6;
const LENS_FILL = 0.42;
/** How far the telescope can be turned away from what it looks at. */
const MAX_PAN_RAD = Math.PI / 7;
/** The view goes dark for this long, ms, on the way to the telescope: there is no path to fly between the two. */
const CUT_MS = 350;

/** Usual view of a body: side-lit, so it looks round and its day–night line shows. */
const USUAL_VIEW: ParkingView = { phaseDeg: 48, elevationDeg: 8 };
const USUAL_FILL = 0.52;
/** Saturn is framed by its rings, from this far above the ring plane on the side the Sun lights. */
const SATURN_ABOVE_RINGS_DEG = 15;
const SATURN_FILL = 0.86;
/** Where on the edge the Sun rises, as shares of the angular radius; together just under 1, so it starts hidden. */
const SUNRISE_RIGHT = 0.5;
const SUNRISE_UP = 0.86;
/** "Go to" takes this long (docs/CRAFT_REVIEW.md: under two seconds). */
const GO_TO_S = 1.9;
/** A model of a craft fills this share of the view. */
const MODEL_FILL = 0.72;
/** Models are built the first time they are this wide on screen, CSS px. */
const MODEL_MIN_PX = 1;
/** Stations' names clutter Earth from afar: they show from where Earth is this wide on screen, CSS px. */
const STATION_LABEL_EARTH_PX = 60;
/** The ship keeps this many half-sizes from a model's centre. */
const MODEL_KEEP_OUT = 1.15;
/** Pointing this close to a small moon's dot names it, CSS px. */
const DOT_PICK_PX = 12;
/** Small moons: the usual way round, and backwards. Read from the page's --muted and --retrograde if set. */
const DEFAULT_MOON_COLOR = "#a3adbd";
const DEFAULT_RETROGRADE_COLOR = "#7fb4e6";
/** Other spacecraft have no model; the ship stops this far from its marker, beyond it from the Sun. */
const SPACECRAFT_STOP_KM = 200_000;
const SPACECRAFT_OFF_SUN_RAD = 0.09;
/** Farthest the ship circles from, in body radii. */
const MAX_ORBIT_RADII = 1_500;
/** Farther from the Sun, to see the whole system from above, km (100 AU). */
const MAX_SUN_ORBIT_KM = 1.5e10;
const ORBIT_RAD_PER_PX = 0.0045;
const ORBIT_KEY_RAD_S = 0.9;
const DRIFT_RAD_S = 0.006;
/** How quickly circling and zooming settle: the share left after a second is e^−this. */
const SETTLE_PER_S = 9;
/** Wheel: height above the surface changes by a factor of e per this many pixels scrolled. */
const WHEEL_PX_PER_E = 700;
/** How quickly the telescope closes in or opens out, as SETTLE_PER_S. */
const LENS_SETTLE_PER_S = 3.5;
/** Keys that leave the circling and fly freely. */
const FLY_KEYS = ["KeyW", "KeyS", "KeyA", "KeyD", "KeyQ", "KeyE"] as const;
/** A body wider than this needs no label: it is what the visitor is looking at. */
const LABEL_MAX_DISC_PX = 26;
/** Through the telescope the target keeps its name up to this width, unless it is the Sun: a new Moon is nearly invisible. */
const LOOKOUT_LABEL_MAX_DISC_PX = 120;
/** Discs wider than this get their ring around them there. */
const RINGED_FROM_PX = 6;

/** When more than a third of the frames take longer than this, the scene is drawn with fewer pixels, step by step, down to MIN_SHARPNESS. */
const SLOW_FRAME_S = 1 / 50;
/** A slow frame counts 2, a quick one takes 1 off; at this many (half a second at 30 a second) it steps down. A single pause doesn't get there. */
const SLOW_COUNT = 30;
const SHARPNESS_STEP = 0.85;
const MIN_SHARPNESS = 0.6;

/** A press that moves less than this is a click (pick a body), not a drag (steer). */
const CLICK_MAX_MOVE_PX = 5;
/** A click this close to a body's marker picks it, however small the body looks. */
const PICK_RADIUS_PX = 14;
/** A click this close to a named star picks it (bodies win when both are in reach). */
const STAR_PICK_RADIUS_PX = 10;

/** A moon's label is hidden when it is closer than this to its parent's on screen... */
const MOON_LABEL_HIDE_GAP_PX = 20;
/** ...and fades in until it is this far away. */
const MOON_LABEL_FULL_GAP_PX = 44;
/** How far a label's marker ring reaches left of the body's screen point (.vch-label::before). */
const LABEL_MARKER_PX = 6;
/** Constellation line colour if the host page doesn't set the `--constellation` CSS variable. */
const DEFAULT_CONSTELLATION_COLOR = "#2c3a52";
/** Colour of the line joining the worlds of an event if the host page doesn't set the `--accent` CSS variable. */
const DEFAULT_LINE_UP_COLOR = "#f5c877";
/** Orbit line colour if the host page doesn't set the `--orbit` CSS variable. */
const DEFAULT_ORBIT_COLOR = "#33415a";
/** Spacecraft path colour if the host page doesn't set the `--spacecraft` CSS variable. */
const DEFAULT_SPACECRAFT_COLOR = "#a8834a";

/** Mounts the explorer into `container`. The container must have a size. */
export function mountExplorer(container: HTMLElement, opts: ExplorerOptions = {}): Explorer {
  container.classList.add("vch-root");
  container.tabIndex = 0;

  const canvas = document.createElement("canvas");
  canvas.className = "vch-canvas";
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", "3D view of the solar system. The worlds listed at the bottom of the page travel there without flying.");
  const labels = document.createElement("div");
  labels.className = "vch-labels";
  labels.setAttribute("aria-hidden", "true");
  container.append(canvas, labels);

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    logarithmicDepthBuffer: true, // needed: near plane metres, far plane billions of km
    powerPreference: "high-performance",
  });
  /** Drawing pixels per CSS pixel at full sharpness. */
  const fullPixelRatio = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(fullPixelRatio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV_DEG, 1, 0.002, 2e11);
  scene.add(camera);
  scene.add(new THREE.AmbientLight(0xffffff, 0.02));
  const sunLight = new THREE.PointLight(0xffffff, SUN_INTENSITY, 0, 0); // no falloff: distances are huge
  scene.add(sunLight);

  // 96 × 48 segments: the outline stays round (within 0.05% of the radius) when a body fills the view.
  const sphere = new THREE.SphereGeometry(1, 96, 48);
  /** How many times the telescope enlarges the view; the Sun's filter follows it. */
  const magnify = { value: 1 };
  const items = BODIES.map((info) => {
    const material =
      info.kind === "star"
        ? new THREE.MeshBasicMaterial({ color: info.color })
        : new THREE.MeshStandardMaterial({ color: info.color, roughness: 0.9 });
    const mesh = new THREE.Mesh(sphere, material);
    if (info.shape) mesh.scale.set(info.shape.equatorialKm, info.shape.polarKm, info.shape.sideKm ?? info.shape.equatorialKm);
    else mesh.scale.setScalar(info.radiusKm);
    scene.add(mesh);
    const label = document.createElement("span");
    label.className = info.kind === "moon" ? "vch-label vch-label--moon" : "vch-label";
    label.textContent = info.name;
    labels.append(label);
    return { info, mesh, label };
  });
  const earth = items.find((it) => it.info.name === "Earth");
  const sunRadiusKm = BODIES[0]!.radiusKm;
  /** Per body: its sunlight, and the bodies of its family (planet and moons) that can stand in it. */
  const sunlights = items.map((it) => {
    const uniforms = createSunlightUniforms(sunRadiusKm);
    const family = it.info.parent ?? it.info.name;
    // The largest ones: the small moons' shadows are too small to see.
    const occluders = BODIES.flatMap((b, i) => (b !== it.info && (b.parent ?? b.name) === family ? [i] : []))
      .sort((a, b) => BODIES[b]!.radiusKm - BODIES[a]!.radiusKm)
      .slice(0, MAX_OCCLUDERS);
    occluders.forEach((i, k) => (uniforms.uOccluders.value[k]!.w = outerRadiusKm(BODIES[i]!)));
    if (it.info.name === "Moon") uniforms.uShadowGlow.value.setRGB(...EARTH_SHADOW_GLOW);
    return { uniforms, occluders };
  });
  const earthIndex = BODIES.findIndex((b) => b.name === "Earth");
  const outerRadiiKm = BODIES.map(outerRadiusKm);
  const saturnIndex = BODIES.findIndex((b) => b.name === "Saturn");
  const saturnShape = BODIES[saturnIndex]!.shape!;
  const ringUniforms = createRingUniforms(saturnShape.equatorialKm, saturnShape.polarKm);
  items.forEach((it, i) => {
    const m = it.mesh.material;
    if (m instanceof THREE.MeshBasicMaterial) applySunSurface(m, sunRadiusKm, true, magnify);
    // Earth's is applied with its maps (createEarthLook), so its clouds share it.
    else if (it.info.name !== "Earth") applySunlight(m, sunlights[i]!.uniforms, i === saturnIndex ? ringShadowPatch(ringUniforms) : undefined);
  });
  /** North poles, unit vectors in scene axes, kept by orientBodies. */
  const poles: Vec3[] = BODIES.map(() => [0, 1, 0]);
  // Body-fixed axes (scene axes), reused for every body every frame.
  const axes: BodyAxes = { prime: [0, 0, 0], east90: [0, 0, 0], north: [0, 0, 0] };
  // Body maps and the rings, kept for disposal.
  const bodyTextures: THREE.Texture[] = [];
  let rings: ReturnType<typeof createSaturnRings> | null = null;
  let sunPicture: ReturnType<typeof createSunPicture> | null = null;
  let milkyWay: ReturnType<typeof createMilkyWay> | null = null;
  let destroyed = false;
  /** Per body (BODIES index): starts loading its maps. Run and cleared by startMapsInView. */
  const mapLoaders: ((() => void) | null)[] = BODIES.map(() => null);
  const moonIndex = BODIES.findIndex((b) => b.name === "Moon");
  let loadMoonRelief: (() => void) | null = null;
  const earthLook: EarthLook | null =
    earth && earth.mesh.material instanceof THREE.MeshStandardMaterial
      ? createEarthLook(earth.mesh as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, sphere, earth.info.radiusKm, sunlights[items.indexOf(earth)]!.uniforms)
      : null;
  const atmospheres = items.flatMap((it) => {
    const spec = ATMOSPHERES[it.info.name];
    return spec ? [{ mesh: it.mesh, look: createAtmosphere(it.mesh, sphere, it.info.radiusKm, spec) }] : [];
  });
  const earthSky = earth ? createEarthSky(scene, sphere, earth.info.radiusKm, SUN_INTENSITY) : null;
  const sunGlow = createSunGlow(scene);
  const parentIndex = BODIES.map((b) => (b.parent ? BODIES.findIndex((p) => p.name === b.parent) : -1));

  // Heliocentric positions (km, scene axes, float64), this frame and last frame, reused every frame.
  const posKm: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  const prevKm: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  // Screen positions for labels, reused every frame.
  const screenX = new Float64Array(BODIES.length);
  const screenY = new Float64Array(BODIES.length);
  const onScreen = new Uint8Array(BODIES.length);
  const labelShown = new Uint8Array(BODIES.length);
  /** 1 where a body may have a label this frame. */
  const named = new Uint8Array(BODIES.length);
  /** Names and orbit lines on or off (showGuides). */
  let guides = true;
  // Label decluttering, reused every frame: rank (0 the nearest body, 1 the Sun and planets,
  // 2 moons), distances from the ship (km), body indices in placing order, label sizes (px,
  // measured once) and the boxes of labels placed so far (left, right, top, bottom).
  const labelRank = new Uint8Array(BODIES.length);
  const shipDistanceKm = new Float64Array(BODIES.length);
  const labelOrder = BODIES.map((_, i) => i);
  const byLabelPriority = (a: number, b: number) =>
    labelRank[a]! - labelRank[b]! || shipDistanceKm[a]! - shipDistanceKm[b]!;
  const labelWidth = new Float64Array(BODIES.length);
  const labelHeight = new Float64Array(BODIES.length);
  /** Width of each label's ring where it goes around the disc, px; 0 for the usual small one. */
  const labelRingPx = new Float64Array(BODIES.length);
  let labelBoxes = new Float64Array(BODIES.length * 4);
  /** See setCovered. */
  let coveredBoxes: readonly number[] = [];
  // Spacecraft, once set: tracks, their path lines and positions, and labels (sizes measured once).
  let craftTracks: readonly Spacecraft[] = [];
  let stations: readonly Station[] = [];
  /** Models by name, built when first in view, and the light on them (Earth can stand in it). */
  const models = new Map<string, CraftModel>();
  const modelLight = createSunlightUniforms(sunRadiusKm);
  modelLight.uOccluders.value[0]!.w = BODIES[earthIndex]!.radiusKm;
  let swarm: MoonSwarm | null = null;
  /** The planet whose small moons are shown (BODIES index), or −1. */
  let swarmPlanet = -1;
  /** The dot being named, or −1. */
  let namedDot = -1;
  let craftView: SpacecraftView | null = null;
  let craftLabels: HTMLSpanElement[] = [];
  let craftX = new Float64Array(0);
  let craftY = new Float64Array(0);
  let craftShown = new Uint8Array(0);
  let craftWidth = new Float64Array(0);
  let craftHeight = new Float64Array(0);
  /** Index of the selected spacecraft or station (as in craftView.names), or −1. */
  let selectedCraft = -1;
  // Named stars: the catalogue entries and their directions (unit vectors, scene axes).
  let namedStars: readonly NamedStar[] = [];
  let namedDirs = new Float64Array(0);
  let selectedStar: { star: NamedStar; dir: THREE.Vector3 } | null = null;
  const starLabel = document.createElement("span");
  starLabel.className = "vch-label vch-label--star";
  starLabel.style.display = "none";
  labels.append(starLabel);
  const dotLabel = document.createElement("span");
  dotLabel.className = "vch-label vch-label--moon";
  dotLabel.style.display = "none";
  labels.append(dotLabel);
  // Constellation figures and their name labels, once set.
  let figures: ConstellationFigures | null = null;
  let figureLabels: HTMLSpanElement[] = [];
  let figuresVisible = false;

  const planetIdx = BODIES.flatMap((b, i) => ((b.kind === "planet" || b.kind === "dwarf") && b.ephemeris.kind === "helio" ? [i] : []));
  const orbitColor = getComputedStyle(container).getPropertyValue("--orbit").trim() || DEFAULT_ORBIT_COLOR;
  const planetPosKm = planetIdx.map((i) => posKm[i]!);
  const orbits = createOrbitLines(
    planetIdx.map((i) => (BODIES[i]!.ephemeris as { body: Body }).body),
    orbitColor,
  );
  scene.add(orbits.group);
  const lineUp = createLineUp(getComputedStyle(container).getPropertyValue("--accent").trim() || DEFAULT_LINE_UP_COLOR);
  scene.add(lineUp.line);
  /** 1 for bodies the line joins. */
  const inLineUp = new Uint8Array(BODIES.length);
  let stars: StarField | null = null;

  let simMs = (opts.time ?? new Date()).getTime();
  let rate = opts.rate ?? 1;

  const ship: Ship = {
    positionKm: [0, 0, 0],
    orientation: new THREE.Quaternion(),
    throttle: 0,
    speedKmS: 0,
  };

  function find(name: string): number {
    return items.findIndex((i) => i.info.name.toLowerCase() === name.toLowerCase());
  }

  /** Whether Earth hides the whole Sun from a place `at` km from its centre (scene axes). */
  function inEarthShadow(at: Vec3Km, earthKm: Vec3Km): boolean {
    const sunKm = Math.hypot(...earthKm);
    const r = Math.hypot(...at);
    // Seen from there: the angle between the Sun and Earth's centre, against how wide each looks.
    const apart = Math.acos((at[0] * earthKm[0] + at[1] * earthKm[1] + at[2] * earthKm[2]) / (r * sunKm));
    return apart < Math.asin(BODIES[earthIndex]!.radiusKm / r) - sunRadiusKm / sunKm;
  }

  /** Radius of body `i`, centred at `centreKm`, straight below the ship, km. */
  function surfaceUnderShipKm(i: number, centreKm: Vec3Km): number {
    const x = ship.positionKm[0] - centreKm[0];
    const y = ship.positionKm[1] - centreKm[1];
    const z = ship.positionKm[2] - centreKm[2];
    const pole = poles[i]!;
    return surfaceRadiusKm(BODIES[i]!, (x * pole[0] + y * pole[1] + z * pole[2]) / (Math.hypot(x, y, z) || 1));
  }

  /** Index of the body whose surface is nearest the ship, and that distance in km, for the given positions. */
  function nearestTo(positionsKm: readonly Vec3Km[]): { index: number; surfaceKm: number } {
    let index = 0;
    let surfaceKm = Infinity;
    for (let i = 0; i < positionsKm.length; i++) {
      const d = distanceKm(positionsKm[i]!, ship.positionKm) - surfaceUnderShipKm(i, positionsKm[i]!);
      if (d < surfaceKm) {
        surfaceKm = d;
        index = i;
      }
    }
    return { index, surfaceKm };
  }

  function copyPositions(from: readonly Vec3Km[], to: Vec3Km[]) {
    for (let i = 0; i < from.length; i++) {
      const a = from[i]!;
      const b = to[i]!;
      b[0] = a[0];
      b[1] = a[1];
      b[2] = a[2];
    }
  }

  /** Moves the ship by how far body `index` moved between prevKm and posKm. */
  function rideAlong(index: number) {
    const a = prevKm[index]!;
    const b = posKm[index]!;
    ship.positionKm[0] += b[0] - a[0];
    ship.positionKm[1] += b[1] - a[1];
    ship.positionKm[2] += b[2] - a[2];
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  /** A body (index in BODIES) or spacecraft (index in craftView.names). */
  type Target = { kind: "body" | "craft"; index: number };
  /** Circling a target: where the ship is and where it is settling to. */
  let orbit: { target: Target; now: OrbitPlace; goal: OrbitPlace } | null = null;
  /** On the way to a target. The start is kept relative to body `from`, so it moves with it. */
  let trip: { from: number; fromOffsetKm: Vec3Km; target: Target; end: OrbitPlace; bow: Vec3; startLook: THREE.Quaternion; tS: number; durationS: number } | null =
    null;
  /** Turning towards a direction while staying put. */
  let turn: { from: THREE.Quaternion; to: THREE.Quaternion; tS: number } | null = null;
  let drift = false;
  /** Looking from Earth: at which body, from which place (null: where it is overhead), and turned how far away from it. */
  let lookout: { target: number; place: LookOptions["place"] | null; yawRad: number; pitchRad: number } | null = null;
  /** The camera's height of view, settling towards `goalDeg`. */
  const lens = { deg: FOV_DEG, goalDeg: FOV_DEG };
  /** Per body: how long its light has been on its way, ms; all 0 except while looking from Earth. */
  const lightMs = new Float64Array(BODIES.length);
  let cutTimer = 0;
  const frameShift = { right: 0, down: 0, goalRight: 0, goalDown: 0 };
  const scratchA: Vec3Km = [0, 0, 0];
  const scratchB: Vec3Km = [0, 0, 0];
  const scratchOffset: Vec3Km = [0, 0, 0];
  const scratchLook = new THREE.Quaternion();
  const panEuler = new THREE.Euler();
  const scratchStation: Vec3Km = [0, 0, 0];
  const scratchStationVel: Vec3 = [0, 0, 0];
  const craftWay = { toSun: new THREE.Vector3(), up: new THREE.Vector3(), ahead: new THREE.Vector3() };
  const _v = new THREE.Vector3();
  const _x = new THREE.Vector3();
  const _y = new THREE.Vector3();
  const _z = new THREE.Vector3();
  const _m = new THREE.Matrix4();

  function targetNamed(name: string): Target | null {
    const body = find(name);
    if (body !== -1) return { kind: "body", index: body };
    const craft = craftView?.names.indexOf(name) ?? -1;
    return craft !== -1 && craftView?.present[craft] === 1 ? { kind: "craft", index: craft } : null;
  }

  /** The target's centre at the time shown, km, or null for a spacecraft outside its track. */
  function targetKm(t: Target): Vec3Km | null {
    if (t.kind === "body") return posKm[t.index]!;
    return craftView?.present[t.index] === 1 ? craftView.positionsKm[t.index]! : null;
  }

  /** Direction from Earth's centre to a place on it at the time shown, scene axes, length 1. */
  function towardsPlace(place: { latDeg: number; lonDeg: number }, out: Vec3): Vec3 {
    earthAxesScene(new Date(simMs), axes);
    const lat = THREE.MathUtils.degToRad(place.latDeg);
    const lon = THREE.MathUtils.degToRad(place.lonDeg);
    const [p, e, n] = [axes.prime, axes.east90, axes.north];
    for (const k of [0, 1, 2] as const) out[k] = Math.cos(lat) * (Math.cos(lon) * p[k] + Math.sin(lon) * e[k]) + Math.sin(lat) * n[k];
    return out;
  }

  /** Where to park at a target. */
  function parkAt(t: Target, options: TravelOptions): OrbitPlace {
    if (t.kind === "craft") {
      const c = targetKm(t)!;
      const name = targetName(t);
      if (hasModel(name)) return parkAtModel(name, c);
      // Beyond it, looking back: the Sun a few degrees to one side of it.
      const place = placeFromOffset(c);
      return {
        azimuthRad: place.azimuthRad + SPACECRAFT_OFF_SUN_RAD,
        elevationRad: clampElevation(place.elevationRad - SPACECRAFT_OFF_SUN_RAD / 2),
        distanceKm: SPACECRAFT_STOP_KM,
      };
    }
    const info = BODIES[t.index]!;
    const c = posKm[t.index]!;
    const fovRad = THREE.MathUtils.degToRad(FOV_DEG);
    const isSaturn = t.index === saturnIndex;
    const distanceKm = framingDistanceKm(
      options.frameKm ?? (isSaturn ? MAP_OUTER_KM : outerRadiusKm(info)),
      Math.min(options.fill ?? (isSaturn ? SATURN_FILL : USUAL_FILL), options.maxFill ?? 1),
      fovRad,
      camera.aspect,
    );
    if (options.above) return { ...placeFromOffset(towardsPlace(options.above, [0, 0, 0])), distanceKm };
    // The Sun has no sunlit side: park on the side facing Earth, the face we see from home.
    const home = posKm[earthIndex]!;
    const toSun: Vec3 = info.kind === "star" ? [home[0] - c[0], home[1] - c[1], home[2] - c[2]] : [-c[0], -c[1], -c[2]];
    if (options.sunrise) {
      // The Sun sits just behind the edge: its angle from the centre is the body's angular radius.
      const edgeDeg = THREE.MathUtils.radToDeg(Math.asin(outerRadiusKm(info) / distanceKm));
      return parkingPlace({ phaseDeg: SUNRISE_RIGHT * edgeDeg - 180, elevationDeg: SUNRISE_UP * edgeDeg }, toSun, distanceKm);
    }
    if (options.view || !isSaturn) return parkingPlace(options.view ?? USUAL_VIEW, toSun, distanceKm);
    return litSideOfRings(toSun, distanceKm);
  }

  /** Beside a model of a craft: a station from above and behind with Earth beneath it, Webb from the side its mirror faces. */
  function parkAtModel(name: string, c: Vec3Km): OrbitPlace {
    const distanceKm = framingDistanceKm(modelHalfSizeKm(name), MODEL_FILL, THREE.MathUtils.degToRad(FOV_DEG), camera.aspect);
    craftAxes(name, c);
    const { toSun, up, ahead } = craftWay;
    _x.crossVectors(ahead, up);
    if (_x.dot(toSun) < 0) _x.negate(); // the sunlit side
    if (stations.some((s) => s.name === name)) _v.copy(up).multiplyScalar(0.62).addScaledVector(_x, 0.6).addScaledVector(ahead, -0.5);
    else _v.copy(ahead).multiplyScalar(0.8).addScaledVector(toSun, 0.12).addScaledVector(_x.crossVectors(ahead, toSun), 0.55);
    return { ...placeFromOffset([_v.x, _v.y, _v.z]), distanceKm };
  }

  /** Unit vectors in scene axes for a craft at `c`: to the Sun, away from Earth's centre, and along its path (kept in craftWay). */
  function craftAxes(name: string, c: Vec3Km) {
    const { toSun, up, ahead } = craftWay;
    toSun.set(-c[0], -c[1], -c[2]).normalize();
    const station = stations.find((s) => s.name === name);
    if (!station) {
      // Webb: its real aim isn't known here, so it looks along the ecliptic at right angles to the Sun.
      up.copy(toSun).negate();
      ahead.set(0, 1, 0).cross(up).normalize();
      return;
    }
    const earthKm = posKm[earthIndex]!;
    up.set(c[0] - earthKm[0], c[1] - earthKm[1], c[2] - earthKm[2]).normalize();
    stationStateAt(station, simMs, earthFrame(new Date(simMs)), scratchStation, scratchStationVel);
    ahead.fromArray(scratchStationVel).normalize();
  }

  /** A place at the usual angle to the Sun, SATURN_ABOVE_RINGS_DEG above the ring plane on its sunlit side. */
  function litSideOfRings(toSun: Vec3, distanceKm: number): OrbitPlace {
    const pole = bodyAxesScene((BODIES[saturnIndex]!.ephemeris as { body: Body }).body, new Date(simMs), axes).north;
    const sunSide = Math.sign(pole[0] * toSun[0] + pole[1] * toSun[1] + pole[2] * toSun[2]) || 1;
    let best = parkingPlace(USUAL_VIEW, toSun, distanceKm);
    let bestOff = Infinity;
    for (let elevationDeg = -60; elevationDeg <= 60; elevationDeg++) {
      const place = parkingPlace({ phaseDeg: USUAL_VIEW.phaseDeg, elevationDeg }, toSun, distanceKm);
      const o = placeOffsetKm(place, scratchOffset);
      const sinAbove = (sunSide * (pole[0] * o[0] + pole[1] * o[1] + pole[2] * o[2])) / distanceKm;
      const off = Math.abs(THREE.MathUtils.radToDeg(Math.asin(sinAbove)) - SATURN_ABOVE_RINGS_DEG);
      if (off < bestOff) {
        bestOff = off;
        best = place;
      }
    }
    return best;
  }

  /** Puts the ship at `place` around the target, looking at it. False if the target has no position now. */
  function placeShip(t: Target, place: OrbitPlace): boolean {
    const c = targetKm(t);
    if (!c) return false;
    placeOffsetKm(place, scratchOffset);
    for (const k of [0, 1, 2] as const) ship.positionKm[k] = c[k] + scratchOffset[k];
    scratchOffset[0] *= -1;
    scratchOffset[1] *= -1;
    scratchOffset[2] *= -1;
    lookAlong(scratchOffset, ship.orientation);
    return true;
  }

  /** Puts the telescope away: the view opens out again as the ship moves on. */
  function leaveLookout() {
    clearTimeout(cutTimer);
    canvas.style.opacity = "";
    labels.style.opacity = "";
    lens.goalDeg = FOV_DEG;
    if (!lookout) return;
    lookout = null;
    lightMs.fill(0);
  }

  function lookFromEarth(name: string, options: LookOptions = {}) {
    const index = find(name);
    if (index === -1 || index === earthIndex) return;
    clearTimeout(cutTimer);
    startLoading(index);
    const begin = () => {
      const info = BODIES[index]!;
      const date = new Date(simMs);
      helioPositionsKm(date, posKm);
      seenFromEarthKm(date, posKm, lightMs);
      trip = null;
      orbit = null;
      turn = null;
      ship.throttle = 0;
      ship.speedKmS = 0;
      setSharpness(fullPixelRatio);
      lookout = { target: index, place: options.place ?? null, yawRad: 0, pitchRad: 0 };
      const radiusKm = index === saturnIndex ? MAP_OUTER_KM : outerRadiusKm(info);
      const widthRad = 2 * Math.asin(Math.min(radiusKm / distanceKm(posKm[index]!, posKm[earthIndex]!), 1));
      const maxFill = options.maxFill ?? 1;
      const fieldRad = options.fieldDeg !== undefined ? THREE.MathUtils.degToRad(options.fieldDeg) / maxFill : widthRad / Math.min(options.fill ?? LENS_FILL, maxFill);
      // The field is across the narrower side; the camera's angle is from top to bottom.
      const heightRad = 2 * Math.atan(Math.tan(fieldRad / 2) / Math.min(camera.aspect, 1));
      lens.goalDeg = Math.min(Math.max(THREE.MathUtils.radToDeg(heightRad), MIN_FOV_DEG), FOV_DEG);
      lens.deg = reducedMotion.matches ? lens.goalDeg : Math.min(lens.goalDeg * LENS_START, FOV_DEG);
      canvas.style.opacity = "";
      labels.style.opacity = "";
    };
    if (reducedMotion.matches) {
      begin();
      return;
    }
    for (const el of [canvas, labels]) {
      el.style.transition = `opacity ${CUT_MS}ms`;
      el.style.opacity = "0";
    }
    cutTimer = window.setTimeout(begin, CUT_MS);
  }

  /** One frame of looking from Earth: the ship keeps its place over the ground as Earth turns, and the telescope follows its target. */
  function stepLookout(dtS: number) {
    if (!lookout) return;
    const earthKm = posKm[earthIndex]!;
    const goal = posKm[lookout.target]!;
    const radiusKm = BODIES[earthIndex]!.radiusKm;
    for (const k of [0, 1, 2] as const) scratchA[k] = goal[k] - earthKm[k];
    const farKm = Math.hypot(...scratchA);
    for (const k of [0, 1, 2] as const) scratchA[k] /= farKm;
    if (lookout.place) {
      towardsPlace(lookout.place, scratchB);
      // Once it has set there, on to the nearest place where it is still on the horizon.
      const up = scratchA[0] * scratchB[0] + scratchA[1] * scratchB[1] + scratchA[2] * scratchB[2];
      if (up < 0) {
        for (const k of [0, 1, 2] as const) scratchB[k] -= up * scratchA[k];
        const length = Math.hypot(...scratchB);
        for (const k of [0, 1, 2] as const) scratchB[k] /= length;
      }
    } else for (const k of [0, 1, 2] as const) scratchB[k] = scratchA[k];
    for (const k of [0, 1, 2] as const) scratchOffset[k] = scratchA[k] * farKm - scratchB[k] * radiusKm;
    const sightKm = Math.hypot(...scratchOffset);
    for (const k of [0, 1, 2] as const) ship.positionKm[k] = earthKm[k] + scratchB[k] * radiusKm + (scratchOffset[k] / sightKm) * LOOKOUT_KM;
    const panRad = THREE.MathUtils.degToRad(lens.deg) * 0.5 * dtS;
    const keys = flightKeys.keys;
    if (keys.has("ArrowLeft")) pan(panRad, 0);
    if (keys.has("ArrowRight")) pan(-panRad, 0);
    if (keys.has("ArrowUp")) pan(0, panRad);
    if (keys.has("ArrowDown")) pan(0, -panRad);
    lookAlong(scratchOffset, ship.orientation).multiply(scratchLook.setFromEuler(panEuler.set(lookout.pitchRad, lookout.yawRad, 0, "YXZ")));
  }

  function pan(yawRad: number, pitchRad: number) {
    if (!lookout) return;
    lookout.yawRad = Math.min(Math.max(lookout.yawRad + yawRad, -MAX_PAN_RAD), MAX_PAN_RAD);
    lookout.pitchRad = Math.min(Math.max(lookout.pitchRad + pitchRad, -MAX_PAN_RAD), MAX_PAN_RAD);
  }

  /** Opens or closes the view towards its goal, by ratio, so it feels the same at every power. */
  function stepLens(dtS: number) {
    if (lens.deg !== lens.goalDeg) {
      const share = reducedMotion.matches ? 1 : 1 - Math.exp(-LENS_SETTLE_PER_S * dtS);
      lens.deg *= (lens.goalDeg / lens.deg) ** share;
      if (Math.abs(lens.deg / lens.goalDeg - 1) < 1e-4) lens.deg = lens.goalDeg;
    }
    if (camera.fov === lens.deg) return;
    camera.fov = lens.deg;
    camera.updateProjectionMatrix();
    magnify.value = Math.tan(THREE.MathUtils.degToRad(FOV_DEG) / 2) / Math.tan(THREE.MathUtils.degToRad(lens.deg) / 2);
  }

  function flyTo(name: string, options: TravelOptions = {}) {
    helioPositionsKm(new Date(simMs), posKm);
    copyPositions(posKm, prevKm);
    craftView?.update(simMs, ship.positionKm, posKm[earthIndex]!);
    const target = targetNamed(name);
    if (!target) return;
    leaveLookout();
    // Its map, or its model, is made ready now, to be there on arrival.
    if (target.kind === "body") startLoading(target.index);
    else prepareModel(targetName(target));
    const end = parkAt(target, options);
    setSharpness(fullPixelRatio);
    ship.throttle = 0;
    ship.speedKmS = 0;
    turn = null;
    const durationS = reducedMotion.matches ? 0 : (options.durationS ?? GO_TO_S);
    if (durationS === 0) {
      trip = null;
      orbit = { target, now: end, goal: { ...end } };
      placeShip(target, end);
      return;
    }
    beginTrip(target, end, durationS);
  }

  function beginTrip(target: Target, end: OrbitPlace, durationS: number) {
    const from = nearestTo(posKm).index;
    const c = posKm[from]!;
    const p = ship.positionKm;
    orbit = null;
    const goal = targetKm(target)!;
    const o = placeOffsetKm(end, scratchOffset);
    const arrival: Vec3Km = [goal[0] + o[0], goal[1] + o[1], goal[2] + o[2]];
    const leaveKm = distanceKm(p, c);
    trip = {
      from,
      fromOffsetKm: [p[0] - c[0], p[1] - c[1], p[2] - c[2]],
      target,
      end,
      bow: tripBow(p, arrival, tripStartKm(leaveKm, target, end), end.distanceKm, posKm, outerRadiiKm),
      startLook: ship.orientation.clone(),
      tS: 0,
      durationS,
    };
  }

  /** The distance over which a trip starts gently; between bodies, no less than the size of the place it is going to. */
  function tripStartKm(leaveKm: number, target: Target, end: OrbitPlace): number {
    return target.kind === "body" ? Math.max(leaveKm, end.distanceKm) : leaveKm;
  }

  /** One frame of a trip. */
  function stepTrip(dtS: number) {
    if (!trip) return;
    trip.tS += dtS;
    const c = targetKm(trip.target);
    const progress = Math.min(trip.tS / trip.durationS, 1);
    if (!c) {
      trip = null;
      return;
    }
    if (progress >= 1) {
      orbit = { target: trip.target, now: trip.end, goal: { ...trip.end } };
      trip = null;
      placeShip(orbit.target, orbit.now);
      return;
    }
    const from = posKm[trip.from]!;
    placeOffsetKm(trip.end, scratchOffset);
    for (const k of [0, 1, 2] as const) {
      scratchA[k] = from[k] + trip.fromOffsetKm[k];
      scratchB[k] = c[k] + scratchOffset[k];
    }
    const startKm = tripStartKm(Math.hypot(...trip.fromOffsetKm), trip.target, trip.end);
    const x = tripFraction(easeInOut(progress), distanceKm(scratchA, scratchB), startKm, trip.end.distanceKm);
    tripPointKm(scratchA, scratchB, x, trip.bow, ship.positionKm);
    for (const k of [0, 1, 2] as const) scratchOffset[k] = c[k] - ship.positionKm[k];
    lookAlong(scratchOffset, scratchLook);
    ship.orientation.slerpQuaternions(trip.startLook, scratchLook, easeInOut(progress / 0.5));
  }

  /** Lowest and highest the ship may circle a target from, km from its centre. */
  function orbitLimitsKm(t: Target): [number, number] {
    if (t.kind === "craft") {
      const name = targetName(t);
      return [hasModel(name) ? modelHalfSizeKm(name) * MODEL_KEEP_OUT : 1_000, 1e9];
    }
    const outer = outerRadiusKm(BODIES[t.index]!);
    return [minDistanceFromCentreKm(outer), BODIES[t.index]!.kind === "star" ? MAX_SUN_ORBIT_KM : outer * MAX_ORBIT_RADII];
  }

  /** One frame of circling: keys, slow drift, and settling towards the goal. */
  function stepOrbit(dtS: number) {
    if (!orbit) return;
    const { goal, now, target } = orbit;
    const keys = flightKeys.keys;
    const turnRad = ORBIT_KEY_RAD_S * dtS;
    if (keys.has("ArrowLeft")) goal.azimuthRad -= turnRad;
    if (keys.has("ArrowRight")) goal.azimuthRad += turnRad;
    if (keys.has("ArrowUp")) goal.elevationRad = clampElevation(goal.elevationRad + turnRad);
    if (keys.has("ArrowDown")) goal.elevationRad = clampElevation(goal.elevationRad - turnRad);
    if (drift && !drag && !reducedMotion.matches) goal.azimuthRad += DRIFT_RAD_S * dtS;
    const share = reducedMotion.matches ? 1 : 1 - Math.exp(-SETTLE_PER_S * dtS);
    now.azimuthRad += (goal.azimuthRad - now.azimuthRad) * share;
    now.elevationRad += (goal.elevationRad - now.elevationRad) * share;
    // Distance settles by ratio, so zooming feels the same near and far.
    now.distanceKm *= (goal.distanceKm / now.distanceKm) ** share;
    if (!placeShip(target, now)) orbit = null;
  }

  function approach(factor: number) {
    if (lookout) {
      lens.goalDeg = Math.min(Math.max(lens.goalDeg * factor, MIN_FOV_DEG), FOV_DEG);
      return;
    }
    if (trip) return;
    turn = null;
    if (!orbit) {
      // Free flight: face the nearest body first, then circle it.
      const { index } = nearestTo(posKm);
      const c = posKm[index]!;
      const p = ship.positionKm;
      const place = placeFromOffset([p[0] - c[0], p[1] - c[1], p[2] - c[2]]);
      const target: Target = { kind: "body", index };
      const [min, max] = orbitLimitsKm(target);
      ship.throttle = 0;
      ship.speedKmS = 0;
      beginTrip(target, { ...place, distanceKm: Math.min(Math.max(place.distanceKm, min), max) }, reducedMotion.matches ? 1e-3 : 0.8);
      return;
    }
    const surface = orbit.target.kind === "body" ? outerRadiusKm(BODIES[orbit.target.index]!) : 0;
    const [min, max] = orbitLimitsKm(orbit.target);
    orbit.goal.distanceKm = Math.min(Math.max(surface + (orbit.goal.distanceKm - surface) * factor, min), max);
  }

  /** Turns to a direction (scene axes) without moving. */
  function face(dir: Vec3) {
    leaveLookout();
    ship.throttle = 0;
    ship.speedKmS = 0;
    trip = null;
    orbit = null;
    const to = lookAlong(dir, new THREE.Quaternion());
    if (reducedMotion.matches) {
      turn = null;
      ship.orientation.copy(to);
    } else {
      turn = { from: ship.orientation.clone(), to, tS: 0 };
    }
  }

  function stepTurn(dtS: number) {
    if (!turn) return;
    turn.tS += dtS;
    ship.orientation.slerpQuaternions(turn.from, turn.to, easeInOut(turn.tS / GO_TO_S));
    if (turn.tS >= GO_TO_S) turn = null;
  }

  /** Eases the scene's centre towards the asked place. https://threejs.org/docs/pages/PerspectiveCamera.html#setViewOffset */
  function stepFrameShift(dtS: number, force = false) {
    const f = frameShift;
    if (!force && Math.abs(f.goalRight - f.right) + Math.abs(f.goalDown - f.down) < 1e-4) return;
    const share = reducedMotion.matches || force ? 1 : 1 - Math.exp(-3 * dtS);
    f.right += (f.goalRight - f.right) * share;
    f.down += (f.goalDown - f.down) * share;
    const w = container.clientWidth;
    const h = Math.max(container.clientHeight, 1);
    camera.setViewOffset(w, h, -f.right * w, -f.down * h, w, h);
  }

  // Drag to circle the body the ship is parked at, or to steer in free flight; two fingers or the wheel
  // move closer or farther; a press that barely moves is a click, which picks a body.
  let drag: { x: number; y: number } | null = null;
  let press: { x: number; y: number } | null = null;
  const touches = new Map<number, { x: number; y: number }>();
  let pinchPx = 0;
  const spreadPx = () => {
    const [a, b] = [...touches.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  };
  const onDown = (e: PointerEvent) => {
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    container.focus();
    if (touches.size > 1) {
      drag = null;
      press = null;
      pinchPx = spreadPx();
      return;
    }
    drag = { x: e.clientX, y: e.clientY };
    press = { x: e.clientX, y: e.clientY };
  };
  const onMove = (e: PointerEvent) => {
    if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size > 1) {
      const now = spreadPx();
      if (now > 0 && pinchPx > 0) approach(pinchPx / now);
      pinchPx = now;
      return;
    }
    if (!drag) {
      if (e.pointerType === "mouse") {
        const over = pick(e.clientX, e.clientY);
        namedDot = over && over.kind !== "star" ? -1 : dotAt(e.clientX, e.clientY);
        canvas.style.cursor = over ? "pointer" : "";
      }
      return;
    }
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag = { x: e.clientX, y: e.clientY };
    if (lookout) {
      const radPerPx = THREE.MathUtils.degToRad(lens.deg) / viewHeightPx;
      pan(dx * radPerPx, dy * radPerPx);
    } else if (orbit) {
      orbit.goal.azimuthRad -= dx * ORBIT_RAD_PER_PX;
      orbit.goal.elevationRad = clampElevation(orbit.goal.elevationRad + dy * ORBIT_RAD_PER_PX);
    } else if (!trip) {
      turn = null;
      steerByDrag(ship, dx, dy);
    }
  };
  const release = (e: PointerEvent) => {
    touches.delete(e.pointerId);
    drag = null;
  };
  const onUp = (e: PointerEvent) => {
    const wasClick = press !== null && Math.hypot(e.clientX - press.x, e.clientY - press.y) <= CLICK_MAX_MOVE_PX;
    release(e);
    press = null;
    if (!wasClick) return;
    const picked = pick(e.clientX, e.clientY);
    namedDot = picked && picked.kind !== "star" ? -1 : dotAt(e.clientX, e.clientY);
    if (namedDot === -1) opts.onSelect?.(picked);
  };
  const onCancel = (e: PointerEvent) => {
    release(e);
    press = null;
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const px = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY;
    approach(Math.exp(Math.min(Math.max(px, -300), 300) / WHEEL_PX_PER_E));
  };
  const onZoomKey = (e: KeyboardEvent) => {
    if (e.target !== container || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "+" || e.key === "=") approach(1 / 1.35);
    else if (e.key === "-") approach(1.35);
  };
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onCancel);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  container.addEventListener("keydown", onZoomKey);
  const flightKeys = attachFlightKeys(container);

  /** The view's height in CSS pixels, kept by resize so the frame loop doesn't read layout. */
  let viewHeightPx = 1;
  const resize = () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    viewHeightPx = Math.max(h, 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    stepFrameShift(0, true); // sets the view offset for the new size and updates the projection
  };
  /** The count of slow frames at the current sharpness (SLOW_COUNT), never under 0. */
  let slowCount = 0;

  function setSharpness(pixelRatio: number) {
    slowCount = 0;
    if (pixelRatio === renderer.getPixelRatio()) return;
    renderer.setPixelRatio(pixelRatio);
    if (stars) stars.material.uniforms.uPixelRatio!.value = pixelRatio;
    swarm?.setPixelRatio(pixelRatio);
  }

  /** Draws fewer pixels where the graphics card can't keep up; the next trip starts sharp again. */
  function keepSmooth(elapsedS: number) {
    slowCount = Math.max(slowCount + (elapsedS > SLOW_FRAME_S ? 2 : -1), 0);
    const next = renderer.getPixelRatio() * SHARPNESS_STEP;
    if (slowCount >= SLOW_COUNT && next >= fullPixelRatio * MIN_SHARPNESS) setSharpness(next);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();
  flyTo(opts.focus ?? "Earth", { ...opts.startView, durationS: 0 });

  let last = performance.now();
  let raf = 0;
  let paused = false;
  /** The first frame has been asked for (its shaders are ready). */
  let started = false;

  function frame(now: number) {
    // Clamp: a background tab must not teleport the ship. Floor at 0: the first rAF timestamp
    // can be earlier than the performance.now() taken at mount, which would run time backwards.
    const elapsedS = Math.max((now - last) / 1000, 0);
    const dt = Math.min(elapsedS, 0.1);
    last = now;
    keepSmooth(elapsedS);
    // At real speed the clock keeps up with the real one through a hidden tab or a slow frame. Sped up,
    // it waits instead, so coming back to the tab doesn't land years away.
    simMs += (rate === 1 ? elapsedS : dt) * 1000 * rate;
    const date = new Date(simMs);
    copyPositions(posKm, prevKm);
    helioPositionsKm(date, posKm);
    if (lookout) seenFromEarthKm(date, posKm, lightMs);

    if (craftView && (trip?.target.kind === "craft" || orbit?.target.kind === "craft")) craftView.update(simMs, ship.positionKm, posKm[earthIndex]!);
    if (FLY_KEYS.some((k) => flightKeys.keys.has(k))) {
      leaveLookout();
      trip = null;
      orbit = null;
      turn = null;
    }
    let nearest: number;
    let nearestSurfaceKm: number;
    let atSurface = false;
    if (lookout || trip || orbit) {
      if (lookout) stepLookout(dt);
      else if (trip) stepTrip(dt);
      else stepOrbit(dt);
      ({ index: nearest, surfaceKm: nearestSurfaceKm } = nearestTo(posKm));
    } else {
      // Nearest body before this frame's motion; riding along keeps the distance to it unchanged.
      ({ index: nearest, surfaceKm: nearestSurfaceKm } = nearestTo(prevKm));
      // Ride along with the nearest body, so a parked ship stays parked while bodies orbit.
      rideAlong(nearest);
      stepTurn(dt);
      stepFlight(ship, flightKeys.keys, dt, nearestSurfaceKm);
      atSurface = keepAboveSurface(ship, posKm[nearest]!, surfaceUnderShipKm(nearest, posKm[nearest]!));
    }
    stepFrameShift(dt);
    stepLens(dt);

    // Floating origin: the camera sits at 0,0,0; everything is placed relative to the ship.
    camera.quaternion.copy(ship.orientation);
    for (let i = 0; i < items.length; i++) {
      const p = posKm[i]!;
      items[i]!.mesh.position.set(p[0] - ship.positionKm[0], p[1] - ship.positionKm[1], p[2] - ship.positionKm[2]);
    }
    startMapsInView();
    orientBodies(date);
    sunLight.position.copy(items[0]!.mesh.position);
    // Lines drawn to explain the layout of space would only cross the telescope's view.
    orbits.group.visible = guides && !lookout;
    lineUp.line.visible = !lookout;
    orbits.update(simMs, planetPosKm, ship.positionKm);
    lineUp.update(ship.positionKm);
    craftView?.update(simMs, ship.positionKm, posKm[earthIndex]!);
    updateModels();
    if (swarm) {
      swarm.group.position.copy(items[swarmPlanet]!.mesh.position);
      swarm.update(moonDays(date));
    }
    camera.updateMatrixWorld();
    if (earth && earthLook) {
      // Earth → Sun, ship-relative scene axes → view space, for the night-side city lights.
      earthLook.sunDirView
        .copy(items[0]!.mesh.position)
        .sub(earth.mesh.position)
        .transformDirection(camera.matrixWorldInverse);
    }
    for (const a of atmospheres) {
      a.look.sunDirView.copy(items[0]!.mesh.position).sub(a.mesh.position).transformDirection(camera.matrixWorldInverse);
    }
    updateSunlight();
    if (earth && earthSky) {
      earthSky.update(earth.mesh.position, items[0]!.mesh.position, camera.matrixWorldInverse);
      // Looking from Earth, neither the ground nor the air is in the way: towards the horizon the air would be a haze over everything.
      earth.mesh.visible = !lookout;
      if (lookout) earthSky.hide();
    }
    sunGlow.update(items[0]!.mesh.position, sunRadiusKm, magnify.value);
    // A telescope spreads its faint glow out; left alone it would be a grey wash (stylised).
    milkyWay?.material.color.setScalar(1 / magnify.value);

    updateLabels(nearest);
    renderer.render(scene, camera);
    opts.onFrame?.({
      time: date,
      speedKmS: ship.speedKmS,
      target: lookout ? "Earth" : trip || !orbit ? null : targetName(orbit.target),
      magnified: magnify.value,
      lookingFromEarth: lookout !== null,
      travelling: trip !== null,
      nearest: { name: BODIES[nearest]!.name, surfaceKm: Math.max(nearestSurfaceKm, 0) },
      sunDistanceKm: distanceKm(posKm[0]!, ship.positionKm),
      atSurface,
    });
    raf = requestAnimationFrame(frame);
  }

  function targetName(t: Target): string {
    return (t.kind === "body" ? BODIES[t.index]?.name : craftView?.names[t.index]) ?? "";
  }

  /** Width of a craft's model on screen this frame, CSS px; 0 for one without a model. */
  function modelPx(i: number): number {
    const name = craftView?.names[i] ?? "";
    if (craftView?.present[i] !== 1 || !hasModel(name)) return 0;
    const pxPerRad = viewHeightPx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    return ((2 * modelHalfSizeKm(name)) / distanceKm(craftView.positionsKm[i]!, ship.positionKm)) * pxPerRad;
  }

  /** Builds a craft's model, if it has one, and shows it once its shaders are ready. */
  function prepareModel(name: string) {
    if (models.has(name) || !hasModel(name)) return;
    const model = createCraftModel(name, modelLight);
    models.set(name, model);
    void addReady(scene, model.group);
  }

  /** Places and turns the models near enough to see. */
  function updateModels() {
    if (!craftView) return;
    for (let i = 0; i < craftView.names.length; i++) {
      const name = craftView.names[i]!;
      const seen = modelPx(i) >= MODEL_MIN_PX;
      if (seen) prepareModel(name);
      const model = models.get(name);
      if (!model) continue;
      model.group.visible = seen;
      if (!seen) continue;
      const p = craftView.positionsKm[i]!;
      model.group.position.set(p[0] - ship.positionKm[0], p[1] - ship.positionKm[1], p[2] - ship.positionKm[2]);
      craftAxes(name, p);
      model.turn(craftWay);
    }
  }

  /** The small moon whose dot is within DOT_PICK_PX of a point (client pixels) and nearest it, or −1. */
  function dotAt(clientX: number, clientY: number): number {
    if (!swarm) return -1;
    const rect = canvas.getBoundingClientRect();
    let best = -1;
    let bestPx = DOT_PICK_PX;
    for (let i = 0; i < swarm.names.length; i++) {
      _v.fromArray(swarm.offsetsKm, i * 3).add(swarm.group.position).project(camera);
      if (_v.z >= 1) continue; // behind the camera
      const offPx = Math.hypot(clientX - rect.left - ((_v.x + 1) / 2) * rect.width, clientY - rect.top - ((1 - _v.y) / 2) * rect.height);
      if (offPx <= bestPx) {
        best = i;
        bestPx = offPx;
      }
    }
    return best;
  }

  /** This frame's Sun and shadow-casting bodies in view space, for every lit material. */
  function updateSunlight() {
    const view = camera.matrixWorldInverse;
    _v.copy(items[0]!.mesh.position).applyMatrix4(view);
    modelLight.uSunView.value.copy(_v);
    _x.copy(items[earthIndex]!.mesh.position).applyMatrix4(view);
    const shade = modelLight.uOccluders.value[0]!;
    shade.set(_x.x, _x.y, _x.z, shade.w);
    for (const s of sunlights) {
      s.uniforms.uSunView.value.copy(_v);
      s.occluders.forEach((i, k) => {
        _x.copy(items[i]!.mesh.position).applyMatrix4(view);
        const o = s.uniforms.uOccluders.value[k]!;
        o.set(_x.x, _x.y, _x.z, o.w);
      });
    }
    ringUniforms.uPlanetView.value.copy(items[saturnIndex]!.mesh.position).applyMatrix4(view);
    ringUniforms.uPoleView.value.set(...poles[saturnIndex]!).transformDirection(view);
  }

  function startLoading(index: number) {
    const start = mapLoaders[index];
    mapLoaders[index] = null;
    start?.();
  }

  /** Width of a body's disc on screen this frame, CSS px, wherever the camera points. */
  function discPx(i: number): number {
    const pxPerRad = viewHeightPx / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    return 2 * Math.asin(Math.min(outerRadiusKm(BODIES[i]!) / distanceKm(posKm[i]!, ship.positionKm), 1)) * pxPerRad;
  }

  /**
   * Starts loading a body's maps the first time its disc is MAP_LOAD_PX across, wherever the
   * camera points (turning round mustn't reveal a plain body). Uses this frame's posKm.
   */
  function startMapsInView() {
    for (let i = 0; i < mapLoaders.length; i++) {
      if (!mapLoaders[i] || discPx(i) < MAP_LOAD_PX) continue;
      startLoading(i);
    }
    if (loadMoonRelief && discPx(moonIndex) >= RELIEF_LOAD_PX) {
      loadMoonRelief();
      loadMoonRelief = null;
    }
  }

  /**
   * Changes a mesh's material without a pause: the changed version is first made ready on a copy, in the
   * background, and the mesh keeps its old look until then.
   * https://threejs.org/docs/pages/WebGLRenderer.html#compileAsync
   */
  async function dress<M extends THREE.Material>(mesh: THREE.Mesh<THREE.BufferGeometry, M>, change: (material: M) => void) {
    const { material } = mesh;
    const copy = material.clone();
    // clone() leaves these two behind.
    copy.onBeforeCompile = material.onBeforeCompile;
    copy.customProgramCacheKey = material.customProgramCacheKey;
    change(copy);
    const stand = new THREE.Mesh(mesh.geometry, copy);
    await renderer.compileAsync(stand, camera, scene);
    if (!destroyed) {
      change(material);
      material.needsUpdate = true; // adding maps changes the shader (three.js manual, "How to update things")
      stand.material = material;
      renderer.compile(stand, camera, scene); // takes over the copy's program before the copy lets go of it
    }
    copy.dispose();
  }

  /** Adds an object once its shaders are ready, so its first frame doesn't stall. */
  async function addReady(parent: THREE.Object3D, object: THREE.Object3D) {
    await renderer.compileAsync(object, camera, scene);
    if (!destroyed) parent.add(object);
  }

  /** Puts body `index`'s map on it, and Saturn's rings if given. Returns the names that failed. */
  async function applyBodyMaps(index: number, url: string, ringsUrl?: string): Promise<string[]> {
    const item = items[index]!;
    const urls: Record<string, string> = { [item.info.name]: url };
    if (ringsUrl) urls[RINGS_KEY] = ringsUrl;
    const { loaded, failed } = await loadTextures(urls);
    for (const [name, texture] of Object.entries(loaded)) {
      if (!texture) continue;
      if (destroyed) {
        texture.dispose();
        continue;
      }
      bodyTextures.push(texture);
      if (name === RINGS_KEY) {
        if (rings) continue;
        texture.colorSpace = THREE.SRGBColorSpace;
        ringUniforms.uRingMap.value = texture;
        rings = createSaturnRings(ringUniforms, sunlights[saturnIndex]!.uniforms);
        await addReady(item.mesh, rings);
        continue;
      }
      // Colour textures are sRGB (three.js manual, "Color management").
      texture.colorSpace = THREE.SRGBColorSpace;
      const spec = MAP_SPECS[item.info.name];
      await dress<THREE.MeshBasicMaterial | THREE.MeshStandardMaterial>(item.mesh, (m) => {
        m.map = texture;
        m.color.set(0xffffff); // the map carries the colour; white leaves it unchanged
        if (spec && m instanceof THREE.MeshStandardMaterial) applyMapSpec(m, texture, spec);
      });
    }
    return failed;
  }

  /**
   * Turns every body's mesh to its real orientation at `date`. three.js SphereGeometry puts texture
   * u = 0.5 (longitude 0°) on local +x, the top row (north) on local +y, and u = 0.25 (90° W)
   * on local +z, so local axes map to body-fixed axes as x → prime, y → north, z → −east90.
   */
  function orientBodies(date: Date) {
    for (let i = 0; i < items.length; i++) {
      orientationScene(BODIES[i]!, lightMs[i]! > 0 ? new Date(simMs - lightMs[i]!) : date, axes);
      const pole = poles[i]!;
      pole[0] = axes.north[0];
      pole[1] = axes.north[1];
      pole[2] = axes.north[2];
      _x.fromArray(axes.prime);
      _y.fromArray(axes.north);
      _z.fromArray(axes.east90).negate();
      items[i]!.mesh.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    }
  }

  /** Whether a label's text goes left of its marker: it would be cut off at the right edge, and there is room on the left. */
  function goesLeft(x: number, widthPx: number): boolean {
    const w = container.clientWidth;
    return x <= w && x + widthPx > w && x - widthPx >= 0;
  }

  /** Moves a label to its marker's place on screen. */
  function moveLabel(label: HTMLElement, x: number, y: number, widthPx: number) {
    const left = goesLeft(x, widthPx);
    label.classList.toggle("vch-label--left", left);
    label.style.transform = `translate(${x}px, ${y}px) translate(${left ? "-100%" : "0"}, -50%)`;
  }

  /** Whether a box (screen px) touches any of the first `count` numbers of `boxes`, four to a box. */
  function touchesAny(boxes: ArrayLike<number>, count: number, left: number, right: number, top: number, bottom: number): boolean {
    for (let k = 0; k < count; k += 4) {
      if (left < boxes[k + 1]! && right > boxes[k]! && top < boxes[k + 3]! && bottom > boxes[k + 2]!) return true;
    }
    return false;
  }

  /** Labels placed so far this frame; their boxes are in labelBoxes. */
  let placedLabels = 0;

  /**
   * Reserves the box a label at (x, y) would cover (screen px: the marker on the anchor and
   * the text beside it, centred vertically). False, reserving nothing, if it overlaps a label already placed or the page's own words.
   */
  function reserveLabel(x: number, y: number, widthPx: number, heightPx: number): boolean {
    const toLeft = goesLeft(x, widthPx);
    const left = x - (toLeft ? widthPx : LABEL_MARKER_PX);
    const right = x + (toLeft ? LABEL_MARKER_PX : widthPx);
    const top = y - heightPx / 2;
    const bottom = y + heightPx / 2;
    if (touchesAny(coveredBoxes, coveredBoxes.length, left, right, top, bottom)) return false;
    if (touchesAny(labelBoxes, placedLabels * 4, left, right, top, bottom)) return false;
    const k = placedLabels * 4;
    labelBoxes[k] = left;
    labelBoxes[k + 1] = right;
    labelBoxes[k + 2] = top;
    labelBoxes[k + 3] = bottom;
    placedLabels++;
    return true;
  }

  /** Whether body `near` hides something at this place relative to the ship, km: it lies beyond the body and inside its outline. */
  function hiddenBy(near: number, x: number, y: number, z: number): boolean {
    const c = items[near]!.mesh.position;
    const far = Math.hypot(x, y, z);
    const nearKm = shipDistanceKm[near]!;
    if (far <= nearKm) return false;
    return (x * c.x + y * c.y + z * c.z) / (far * nearKm) > Math.sqrt(Math.max(1 - (outerRadiiKm[near]! / nearKm) ** 2, 0));
  }

  /** Projects spacecraft `i` and shows its label if it is in view, not behind the nearest body, and has room (w × h: view size, px). */
  function placeCraftLabel(i: number, w: number, h: number, nearest: number) {
    const label = craftLabels[i];
    if (!label) return;
    let shown = false;
    const wanted = i === selectedCraft || (guides && (i < craftTracks.length || discPx(earthIndex) >= STATION_LABEL_EARTH_PX));
    if (craftView?.present[i] === 1 && wanted && modelPx(i) <= LABEL_MAX_DISC_PX) {
      const p = craftView.positionsKm[i]!;
      _v.set(p[0] - ship.positionKm[0], p[1] - ship.positionKm[1], p[2] - ship.positionKm[2]);
      const behind = hiddenBy(nearest, _v.x, _v.y, _v.z);
      _v.project(camera);
      craftX[i] = ((_v.x + 1) / 2) * w;
      craftY[i] = ((1 - _v.y) / 2) * h;
      if (!behind && _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1) {
        label.style.display = "block";
        if (craftWidth[i] === 0) {
          // Measured once, the first time the label is shown; the text never changes.
          craftWidth[i] = label.offsetWidth;
          craftHeight[i] = label.offsetHeight;
        }
        shown = reserveLabel(craftX[i]!, craftY[i]!, craftWidth[i]!, craftHeight[i]!);
      }
    }
    craftShown[i] = shown ? 1 : 0;
    label.style.display = shown ? "block" : "none";
    if (shown) moveLabel(label, craftX[i]!, craftY[i]!, craftWidth[i]!);
  }

  /**
   * Projects each body and places its label, marker centred on the body. Labels behind the camera
   * or off screen are hidden. The rest are placed in turn: the `nearest` body's first, then the
   * Sun and planets, then moons, each group nearest first; a label that would overlap one already
   * placed is hidden. A moon's label fades out as it closes on its parent's on screen
   * (seen from farther away), and is hidden when they meet.
   */
  function updateLabels(nearest: number) {
    const w = container.clientWidth;
    const h = container.clientHeight;
    for (let i = 0; i < items.length; i++) {
      _v.copy(items[i]!.mesh.position).project(camera);
      onScreen[i] = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1 ? 1 : 0;
      screenX[i] = ((_v.x + 1) / 2) * w;
      screenY[i] = ((1 - _v.y) / 2) * h;
      shipDistanceKm[i] = items[i]!.mesh.position.length();
      labelRank[i] = i === nearest || inLineUp[i] === 1 ? 0 : BODIES[i]!.kind === "moon" ? 2 : 1;
    }
    for (let i = 0; i < items.length; i++) {
      // Too big to need a name, or behind the nearest body.
      const at = items[i]!.mesh.position;
      const behind = i !== nearest && hiddenBy(nearest, at.x, at.y, at.z);
      named[i] = guides && !behind && discPx(i) <= (i === lookout?.target && i !== 0 ? LOOKOUT_LABEL_MAX_DISC_PX : LABEL_MAX_DISC_PX) ? 1 : 0;
    }
    labelOrder.sort(byLabelPriority);
    placedLabels = 0;
    // The selected spacecraft's label first, so the one the card is about is always marked.
    if (selectedCraft !== -1) placeCraftLabel(selectedCraft, w, h, nearest);
    for (const i of labelOrder) {
      const label = items[i]!.label;
      let opacity = onScreen[i] === 1 && named[i] === 1 ? 1 : 0;
      // Through the telescope small discs matter, so the ring goes around them and the name beside them.
      const disc = lookout && opacity > 0 ? discPx(i) * (i === saturnIndex ? MAP_OUTER_KM / outerRadiusKm(BODIES[i]!) : 1) : 0;
      const ringPx = disc > RINGED_FROM_PX ? Math.round(disc) + 6 : 0;
      const p = parentIndex[i]!;
      if (opacity > 0 && p !== -1 && onScreen[p] === 1) {
        const gapPx = Math.hypot(screenX[i]! - screenX[p]!, screenY[i]! - screenY[p]!);
        opacity = Math.min(Math.max((gapPx - MOON_LABEL_HIDE_GAP_PX) / (MOON_LABEL_FULL_GAP_PX - MOON_LABEL_HIDE_GAP_PX), 0), 1);
      }
      if (opacity > 0) {
        label.style.display = "block";
        if (labelWidth[i] === 0) {
          // Measured once, the first time the label is shown; the text never changes.
          labelWidth[i] = label.offsetWidth;
          labelHeight[i] = label.offsetHeight;
        }
        if (!reserveLabel(screenX[i]!, screenY[i]!, labelWidth[i]! + ringPx / 2, labelHeight[i]!)) opacity = 0;
      }
      labelShown[i] = opacity > 0 ? 1 : 0;
      label.style.display = opacity > 0 ? "block" : "none";
      if (opacity > 0) {
        if (labelRingPx[i] !== ringPx) {
          labelRingPx[i] = ringPx;
          label.classList.toggle("vch-label--ringed", ringPx > 0);
          label.style.setProperty("--ring", `${ringPx}px`);
        }
        label.style.opacity = opacity === 1 ? "" : opacity.toFixed(2);
        moveLabel(label, screenX[i]!, screenY[i]!, labelWidth[i]! + ringPx / 2);
      }
    }
    // Other spacecraft after every body: their labels never hide a planet's.
    for (let i = 0; i < craftLabels.length; i++) {
      if (i !== selectedCraft) placeCraftLabel(i, w, h, nearest);
    }
    const dot = swarm?.names[namedDot];
    if (swarm && dot !== undefined) {
      _v.fromArray(swarm.offsetsKm, namedDot * 3).add(swarm.group.position).project(camera);
      dotLabel.textContent = dot;
      dotLabel.style.transform = `translate(${((_v.x + 1) / 2) * w}px, ${((1 - _v.y) / 2) * h}px) translateY(-50%)`;
    }
    dotLabel.style.display = dot !== undefined && _v.z < 1 ? "block" : "none";
    let starVisible = false;
    if (selectedStar) {
      _v.copy(selectedStar.dir).project(camera);
      starVisible = _v.z < 1 && Math.abs(_v.x) < 1.1 && Math.abs(_v.y) < 1.1;
      if (starVisible) {
        starLabel.style.transform = `translate(${((_v.x + 1) / 2) * w}px, ${((1 - _v.y) / 2) * h}px) translateY(-50%)`;
      }
    }
    starLabel.style.display = starVisible ? "block" : "none";
    if (!figures || !figuresVisible) return;
    for (let i = 0; i < figureLabels.length; i++) {
      const label = figureLabels[i]!;
      const d = figures.labelDirs[i]!;
      _v.set(d[0], d[1], d[2]).project(camera);
      const on = _v.z < 1 && Math.abs(_v.x) < 1 && Math.abs(_v.y) < 1;
      label.style.display = on ? "block" : "none";
      if (on) label.style.transform = `translate(${((_v.x + 1) / 2) * w}px, ${((1 - _v.y) / 2) * h}px) translate(-50%, -50%)`;
    }
  }

  /** A spacecraft's heliocentric position this frame (km, scene axes), or null if unknown or outside its track. */
  function craftPositionKm(name: string): Vec3Km | null {
    const i = craftView?.names.indexOf(name) ?? -1;
    return i !== -1 && craftView?.present[i] === 1 ? craftView.positionsKm[i]! : null;
  }

  /** A body under the point if there is one (see pickAt), else a named star within reach, else null. */
  function pick(clientX: number, clientY: number): Picked | null {
    const body = pickAt(clientX, clientY);
    if (body !== -1) return { kind: "body", name: BODIES[body]!.name };
    const craft = pickSpacecraftAt(clientX, clientY);
    if (craft !== -1) return { kind: "spacecraft", name: craftView!.names[craft]! };
    const star = pickStarAt(clientX, clientY);
    return star ? { kind: "star", star } : null;
  }

  /** The spacecraft whose shown label is under the point, or whose marker is within PICK_RADIUS_PX, or −1. */
  function pickSpacecraftAt(clientX: number, clientY: number): number {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = -1;
    let bestPx = Infinity;
    for (let i = 0; i < craftLabels.length; i++) {
      if (craftShown[i] !== 1) continue;
      const offPx = Math.hypot(x - craftX[i]!, y - craftY[i]!);
      const half = craftHeight[i]! / 2;
      const onLabel = x >= craftX[i]! && x <= craftX[i]! + craftWidth[i]! && y >= craftY[i]! - half && y <= craftY[i]! + half;
      if ((onLabel || offPx <= PICK_RADIUS_PX) && offPx < bestPx) {
        best = i;
        bestPx = offPx;
      }
    }
    return best;
  }

  /** The named star nearest the point (client pixels) within STAR_PICK_RADIUS_PX, or null. */
  function pickStarAt(clientX: number, clientY: number): NamedStar | null {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best: NamedStar | null = null;
    let bestPx = STAR_PICK_RADIUS_PX;
    for (let i = 0; i < namedStars.length; i++) {
      _v.set(namedDirs[i * 3]!, namedDirs[i * 3 + 1]!, namedDirs[i * 3 + 2]!).project(camera);
      if (_v.z >= 1) continue; // behind the camera
      const offPx = Math.hypot(x - ((_v.x + 1) / 2) * rect.width, y - ((1 - _v.y) / 2) * rect.height);
      if (offPx <= bestPx) {
        best = namedStars[i]!;
        bestPx = offPx;
      }
    }
    return best;
  }

  /**
   * The body under a point (client pixels), or −1. A click inside a body's drawn disc picks the
   * nearest such body; otherwise a click on a shown label, or within PICK_RADIUS_PX of its marker,
   * picks the closest marker. Uses the screen positions from the last frame.
   */
  function pickAt(clientX: number, clientY: number): number {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const pxPerTan = rect.height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let disc = -1;
    let discDistance = Infinity;
    let marker = -1;
    let markerPx = Infinity;
    for (let i = 0; i < items.length; i++) {
      if (onScreen[i] !== 1) continue;
      const offPx = Math.hypot(x - screenX[i]!, y - screenY[i]!);
      // The camera sits at the origin, so the mesh position is the ship-relative position in km.
      const distance = items[i]!.mesh.position.length();
      const radiusPx = Math.tan(Math.asin(Math.min(1, BODIES[i]!.radiusKm / distance))) * pxPerTan;
      if (offPx <= radiusPx && distance < discDistance) {
        disc = i;
        discDistance = distance;
      }
      if (labelShown[i] !== 1) continue;
      const halfHeight = labelHeight[i]! / 2;
      const onLabel =
        x >= screenX[i]! && x <= screenX[i]! + labelWidth[i]! && y >= screenY[i]! - halfHeight && y <= screenY[i]! + halfHeight;
      if ((onLabel || offPx <= PICK_RADIUS_PX) && offPx < markerPx) {
        marker = i;
        markerPx = offPx;
      }
    }
    return disc !== -1 ? disc : marker;
  }
  // The first frame waits for its shaders, so the page answers while they are made.
  void renderer.compileAsync(scene, camera).then(() => {
    if (destroyed) return;
    last = performance.now();
    started = true;
    if (!paused) raf = requestAnimationFrame(frame);
  });

  return {
    setTime(t) {
      // A parked ship jumps with the body it is parked at, rather than being left in empty space.
      // (Circling and trips are measured from their target, so they follow by themselves.)
      const { index } = nearestTo(posKm);
      copyPositions(posKm, prevKm);
      simMs = t.getTime();
      helioPositionsKm(t, posKm);
      rideAlong(index);
      copyPositions(posKm, prevKm);
    },
    time() {
      return new Date(simMs);
    },
    setRate(r) {
      rate = r;
    },
    flyTo,
    lookFromEarth,
    showLineUp(names) {
      inLineUp.fill(0);
      const indices = names.map(find).filter((i) => i !== -1);
      for (const i of indices) inLineUp[i] = 1;
      lineUp.join(indices.map((i) => posKm[i]!));
    },
    approach,
    faceSky(raHours, decDeg) {
      face(raDecToSceneUnit(raHours, decDeg, [0, 0, 0]));
    },
    setPaused(on) {
      if (paused === on || destroyed) return;
      paused = on;
      if (on) cancelAnimationFrame(raf);
      else if (started) raf = requestAnimationFrame(frame);
    },
    setDrift(on) {
      drift = on;
    },
    setFrameShift(right, down) {
      frameShift.goalRight = right;
      frameShift.goalDown = down;
    },
    setCovered(boxes) {
      coveredBoxes = boxes;
    },
    showGuides(visible) {
      guides = visible;
    },
    measure(name) {
      const earthIdx = find("Earth");
      const idx = find(name);
      const at = idx !== -1 ? posKm[idx] : craftPositionKm(name);
      if (!at || earthIdx === -1) return null;
      return {
        fromShipKm: distanceKm(at, ship.positionKm),
        fromEarthKm: distanceKm(at, posKm[earthIdx]!),
        fromSunKm: distanceKm(at, posKm[0]!),
      };
    },
    setSpacecraft(tracks, newStations) {
      craftView?.dispose();
      for (const l of craftLabels) l.remove();
      craftTracks = tracks;
      stations = newStations;
      selectedCraft = -1;
      const color = getComputedStyle(container).getPropertyValue("--spacecraft").trim() || DEFAULT_SPACECRAFT_COLOR;
      craftView = createSpacecraftView(tracks, stations, color);
      craftView.update(simMs, ship.positionKm, posKm[earthIndex]!);
      scene.add(craftView.group);
      craftLabels = craftView.names.map((name) => {
        const label = document.createElement("span");
        label.className = "vch-label vch-label--craft";
        label.textContent = name;
        label.style.display = "none";
        labels.append(label);
        return label;
      });
      const n = craftView.names.length;
      craftX = new Float64Array(n);
      craftY = new Float64Array(n);
      craftShown = new Uint8Array(n);
      craftWidth = new Float64Array(n);
      craftHeight = new Float64Array(n);
      labelBoxes = new Float64Array((BODIES.length + n) * 4);
    },
    spacecraft(name) {
      const i = craftTracks.findIndex((t) => t.name === name);
      const track = craftTracks[i];
      const earthIdx = find("Earth");
      const at: Vec3Km = [0, 0, 0];
      const vel: Vec3 = [0, 0, 0];
      if (!track || earthIdx === -1 || !spacecraftStateAt(track, simMs, at, vel)) return null;
      return {
        fromShipKm: distanceKm(at, ship.positionKm),
        fromEarthKm: distanceKm(at, posKm[earthIdx]!),
        fromSunKm: Math.hypot(...at),
        speedKmS: Math.hypot(...vel),
        error: interpolationError(track, simMs) ?? { posKm: 0, speedKmS: 0 },
        predicted: simMs > track.fetchedUtcMs,
        fetched: new Date(track.fetchedUtcMs),
      };
    },
    station(name) {
      const s = stations.find((x) => x.name === name);
      if (!s || !stationPresent(s, simMs)) return null;
      const date = new Date(simMs);
      const at: Vec3Km = [0, 0, 0];
      const vel: Vec3 = [0, 0, 0];
      stationStateAt(s, simMs, earthFrame(date), at, vel);
      earthAxesScene(date, axes);
      const along = (a: Vec3) => a[0] * at[0] + a[1] * at[1] + a[2] * at[2];
      const r = Math.hypot(...at);
      const sinLat = along(axes.north) / r;
      const earthKm = posKm[earthIndex]!;
      const here: Vec3Km = [earthKm[0] + at[0], earthKm[1] + at[1], earthKm[2] + at[2]];
      return {
        fromShipKm: distanceKm(here, ship.positionKm),
        fromEarthKm: r,
        fromSunKm: Math.hypot(...here),
        altitudeKm: r - surfaceRadiusKm(BODIES[earthIndex]!, sinLat),
        speedKmS: Math.hypot(...vel),
        latDeg: THREE.MathUtils.radToDeg(Math.asin(sinLat)),
        lonDeg: THREE.MathUtils.radToDeg(Math.atan2(along(axes.east90), along(axes.prime))),
        sunlit: !inEarthShadow(at, earthKm),
        trust: stationTrust(s, simMs),
        measured: new Date(s.epochUtcMs),
        periodMin: s.periodMs / 60_000,
      };
    },
    showMoons(planet, outer) {
      swarm?.dispose();
      swarm = null;
      namedDot = -1;
      swarmPlanet = planet === null ? -1 : find(planet);
      if (swarmPlanet === -1) return 0;
      const style = getComputedStyle(container);
      const color = (name: string, fallback: string) => style.getPropertyValue(name).trim() || fallback;
      const moons = [...MOON_ELEMENTS.filter((m) => m.smallMoonOf === planet), ...outer];
      swarm = createMoonSwarm(
        moons,
        { with: color("--muted", DEFAULT_MOON_COLOR), against: color("--retrograde", DEFAULT_RETROGRADE_COLOR) },
        renderer.getPixelRatio(),
      );
      scene.add(swarm.group);
      return moons.length;
    },
    selectSpacecraft(name) {
      selectedCraft = name === null ? -1 : (craftView?.names.indexOf(name) ?? -1);
      craftView?.showPath(selectedCraft);
    },
    setStars(catalogue) {
      if (stars) disposeStarField(stars);
      stars = createStarField(catalogue, renderer.getPixelRatio());
      scene.add(stars);
      namedStars = catalogue.named;
      namedDirs = new Float64Array(namedStars.length * 3);
      const dir: [number, number, number] = [0, 0, 0];
      namedStars.forEach((n, i) => {
        const o = n.index * STAR_STRIDE;
        raDecToSceneUnit(catalogue.stars[o]!, catalogue.stars[o + 1]!, dir);
        namedDirs.set(dir, i * 3);
      });
    },
    setConstellations(data) {
      figures?.dispose();
      for (const l of figureLabels) l.remove();
      const color = getComputedStyle(container).getPropertyValue("--constellation").trim() || DEFAULT_CONSTELLATION_COLOR;
      figures = createConstellationFigures(data, color);
      figures.lines.visible = figuresVisible;
      scene.add(figures.lines);
      figureLabels = data.constellations.map((c) => {
        const label = document.createElement("span");
        label.className = "vch-label vch-label--constellation";
        label.textContent = c.name;
        label.style.display = "none";
        labels.append(label);
        return label;
      });
    },
    showConstellations(visible) {
      figuresVisible = visible;
      if (figures) figures.lines.visible = visible;
      if (!visible) for (const l of figureLabels) l.style.display = "none";
    },
    selectStar(star, turnToFace = false) {
      const i = star ? namedStars.indexOf(star) : -1;
      if (!star || i === -1) {
        selectedStar = null;
        return;
      }
      const dir = new THREE.Vector3(namedDirs[i * 3], namedDirs[i * 3 + 1], namedDirs[i * 3 + 2]);
      selectedStar = { star, dir };
      starLabel.textContent = star.name;
      if (!turnToFace) return;
      face([dir.x, dir.y, dir.z]);
    },
    loadEarthMaps(urls) {
      const index = find("Earth");
      if (!earthLook || index === -1) return Promise.reject(new Error("Vicharan: no Earth mesh to dress"));
      return new Promise((resolve, reject) => {
        mapLoaders[index] = () => {
          earthLook.load(urls, dress, addReady).then((failed) => {
            if (failed.length > 0) reject(new Error(`maps couldn't load: ${failed.join(", ")}`));
            else resolve();
          }, reject);
        };
      });
    },
    loadBodyMaps(maps, onFailed) {
      const reliefUrl = maps.moonRelief;
      const moon = items[moonIndex]?.mesh;
      if (reliefUrl && moon) {
        loadMoonRelief = () => {
          void loadTextures({ relief: reliefUrl }).then(({ loaded }) => {
            if (!loaded.relief) return; // logged by loadTextures; the Moon stays smooth
            if (destroyed) return loaded.relief.dispose();
            bodyTextures.push(loaded.relief);
            const relief = loaded.relief;
            void dress(moon as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>, (m) => applyMoonRelief(m, relief));
          });
        };
      }
      for (const [name, url] of Object.entries(maps.bodies)) {
        const index = find(name);
        if (index === -1 || name === "Earth") {
          onFailed([name]);
          continue;
        }
        const ringsUrl = name === "Saturn" ? maps.saturnRings : undefined;
        mapLoaders[index] = () => {
          void applyBodyMaps(index, url, ringsUrl).then((failed) => {
            if (failed.length > 0) onFailed(failed);
          });
        };
      }
    },
    async loadSunPicture(url) {
      const { loaded } = await loadTextures({ "Sun picture": url });
      const texture = loaded["Sun picture"];
      if (!texture) throw new Error("the Sun picture couldn't load");
      const sun = items.find((it) => it.info.kind === "star");
      if (destroyed || !sun || sunPicture) {
        texture.dispose();
        return;
      }
      bodyTextures.push(texture);
      sunPicture = createSunPicture(texture, sphere, sunRadiusKm, magnify);
      await addReady(sun.mesh, sunPicture);
    },
    async loadMilkyWay(url) {
      const { loaded } = await loadTextures({ "Milky Way": url });
      const texture = loaded["Milky Way"];
      if (!texture) throw new Error("the Milky Way couldn't load");
      if (destroyed || milkyWay) {
        texture.dispose();
        return;
      }
      milkyWay = createMilkyWay(texture);
      await addReady(scene, milkyWay);
    },
    destroy() {
      destroyed = true;
      clearTimeout(cutTimer);
      lineUp.dispose();
      earthLook?.dispose();
      for (const a of atmospheres) a.look.dispose();
      earthSky?.dispose();
      sunGlow.dispose();
      for (const t of bodyTextures) t.dispose();
      if (rings) {
        rings.geometry.dispose();
        rings.material.dispose();
      }
      sunPicture?.material.dispose();
      if (milkyWay) {
        milkyWay.geometry.dispose();
        milkyWay.material.map?.dispose();
        milkyWay.material.dispose();
      }
      cancelAnimationFrame(raf);
      ro.disconnect();
      flightKeys.detach();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onCancel);
      canvas.removeEventListener("wheel", onWheel);
      container.removeEventListener("keydown", onZoomKey);
      if (stars) disposeStarField(stars);
      figures?.dispose();
      craftView?.dispose();
      for (const m of models.values()) m.dispose();
      swarm?.dispose();
      orbits.dispose();
      sphere.dispose();
      for (const it of items) (it.mesh.material as THREE.Material).dispose();
      renderer.dispose();
      canvas.remove();
      labels.remove();
    },
  };
}

export type { BodyInfo, EarthMapUrls };
