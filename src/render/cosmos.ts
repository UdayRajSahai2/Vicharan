import { PlanetOrbitalPeriod } from "astronomy-engine";
import * as THREE from "three";
import { BODIES, helioPositionKm } from "../sky/bodies";
import { comovingMpc, LY_KM, MPC_KM, OLDEST_LIGHT_Z, PC_KM } from "../sky/cosmology";
import { CAR_PARK, type CosmosData, GALAXY_BYTES, isCosmosData, PLACE, STAR_BYTES } from "../sky/cosmos-data";
import { AU_KM, raDecToSceneUnit, type Vec3, type Vec3Km } from "../sky/frames";
import { armRadiusKpc, ARMS, BAR, DISC_SCALE_KPC, SUN_TO_CENTRE_KPC } from "../sky/milky-way-arms";
import { type BodyAxes, earthAxesScene } from "../sky/rotation";
import { logAcrossAt, STOP_AT_S } from "../sky/scales";
import {
  airFragment, discVertex, dotFragment, earthFragment, flatVertex, galaxyBakeFragment, galaxyFragment, groundFragment, lineFragment, lineVertex,
  oldestLightFragment, plainGalaxyFragment, skyFragment, starVertex, surfaceVertex, surveyVertex,
} from "./cosmos-shaders";
import { loadTextures } from "./textures";

/**
 * "How big?": one unbroken pull-back from a clifftop to the oldest light, 25 powers of ten.
 *
 * Each layer has its own origin (km from the clifftop, float64, scene axes) and unit. Every frame it is placed
 * relative to the camera and divided by the camera's distance from what it looks at, so the numbers that reach
 * the graphics card are near 1 whatever the scale. This is the floating origin of explorer.ts, scaled as well.
 */
export interface Cosmos {
  /** Draws the view `seconds` into the pull-back. */
  draw(seconds: number): void;
  /** Moves the picture aside for the words: shares of the view's width (right) and height (up). */
  setShift(right: number, up: number): void;
  resize(): void;
  dispose(): void;
}

const EARTH_RADIUS_KM = BODIES.find((b) => b.name === "Earth")!.radiusKm;
/** Half the angle the view spans, as a tangent: 50° from top to bottom, up to 64° on a tall screen. */
const HALF_VIEW = Math.tan((25 * Math.PI) / 180);
const HALF_VIEW_TALL = 0.62;
/** The slow turn around whatever is in view, radians a second: it is what makes the depth show. */
const TURN_RAD_S = 0.0065;
const KPC_KM = PC_KM * 1000;
const RAD = Math.PI / 180;

/** Directions in scene axes. Galactic north and centre: IAU 1958 system in J2000 (ESA Hipparcos Catalogue vol. 1, §1.5.3). */
const unit = (raDeg: number, decDeg: number) => new THREE.Vector3(...raDecToSceneUnit(raDeg / 15, decDeg, [0, 0, 0]));
const GALACTIC_NORTH = unit(192.85948, 27.12825);
const TO_CENTRE = unit(266.40499, -28.93617);
const TO_SUN = TO_CENTRE.clone().negate();
/** The way the Sun goes around the galaxy (galactic longitude 90°). */
const SPINWARD = new THREE.Vector3().crossVectors(GALACTIC_NORTH, TO_CENTRE);

/**
 * The two big neighbours. Places: distances 761 kpc (Li et al. 2021) and 840 kpc (Breuval et al. 2023). Size
 * (radius at the 25th-magnitude edge), position angle and tilt: RC3 (de Vaucouleurs et al. 1991) and Corbelli et al. 2010, 2014.
 */
const SPIRALS = [
  { name: "Andromeda Galaxy", ra: 10.6847, dec: 41.2688, kpc: 761, radiusKpc: 21, angleDeg: 38, tiltDeg: 77, color: 0xa9c4ff },
  { name: "Triangulum Galaxy", ra: 23.4621, dec: 30.6599, kpc: 840, radiusKpc: 8.7, angleDeg: 23, tiltDeg: 54, color: 0x9fc0ff },
] as const;
/** The nearest bright stars, light-years (HYG v4.1, from Hipparcos). */
const NEAR_STARS = [
  { name: "Alpha Centauri", ra: 219.9, dec: -60.834, ly: 4.32 },
  { name: "Sirius", ra: 101.287, dec: -16.716, ly: 8.6 },
  { name: "Procyon", ra: 114.825, dec: 5.225, ly: 11.46 },
  { name: "Epsilon Eridani", ra: 53.233, dec: -9.458, ly: 10.5 },
] as const;
/** Clusters of galaxies to name. Redshifts are the median of the survey around each, relative to the oldest light like its dots, so the name sits on them. */
const CLUSTERS = [
  { name: "Virgo Cluster", ra: 187.7, dec: 12.39, z: 0.0051 },
  { name: "Perseus Cluster", ra: 49.95, dec: 41.51, z: 0.0173 },
  { name: "Coma Cluster", ra: 194.95, dec: 27.98, z: 0.0239 },
  { name: "Shapley Supercluster", ra: 201.98, dec: -31.5, z: 0.0493 },
] as const;
const SURVEY_LOOK = {
  nearby: { color: 0xffe2b8, px: 2.3, alpha: 0.75 },
  galaxies: { color: 0xffcf98, px: 1.9, alpha: 0.42 },
  far: { color: 0xff9a6b, px: 1.8, alpha: 0.42 },
  quasars: { color: 0x86b4ff, px: 1.9, alpha: 0.5 },
} as const;

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(Math.max((v - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
/** Fades in while the view widens from a to b, and out from c to d, km. */
const between = (log: number, a: number, b: number, c = Infinity, d = Infinity) =>
  smooth(Math.log10(a), Math.log10(b), log) * (c === Infinity ? 1 : 1 - smooth(Math.log10(c), Math.log10(d), log));

interface Layer {
  object: THREE.Object3D;
  originKm: Vec3Km;
  unitKm: number;
  /** How strongly it shows for a view 10^log km across; 0 skips it. */
  alpha: (log: number) => number;
  uniforms: Record<string, THREE.IUniform>;
}

interface Name {
  el: HTMLElement;
  atKm: Vec3Km;
  alpha: (log: number) => number;
}

export interface CosmosOptions {
  container: HTMLElement;
  /** The moment shown: Earth's turn, the Moon and the planets. */
  time: Date;
  /** Where public/data/ is served, with its slash. */
  dataUrl: string;
  /** Hears the names of whatever couldn't be loaded. */
  onMissing: (what: string[]) => void;
  /** Something arrived that the current picture may be missing. */
  onChange: () => void;
}

/** Loads the first scenes, then the rest behind them. Rejects if there is nothing to start with. */
export async function mountCosmos({ container, time, dataUrl, onMissing, onChange }: CosmosOptions): Promise<Cosmos> {
  const url = `${dataUrl}cosmos/`;
  const res = await fetch(`${url}cosmos.json`);
  const data: unknown = res.ok ? await res.json() : null;
  if (!isCosmosData(data)) throw new Error("cosmos.json didn't load or failed validation");
  const groundMaps = await loadTextures(Object.fromEntries(data.ground.map((g) => [g.file, url + g.file])));
  if (groundMaps.failed.length > 0) onMissing(["some pictures of the ground"]);

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true"); // the words beside it say what it shows
  const names = document.createElement("div");
  names.className = "vch-labels";
  names.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, depth: false, powerPreference: "high-performance" });
  const pixelRatio = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.sortObjects = false; // layers are added back to front
  container.append(canvas, names);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.01, 100);
  const trash: { dispose(): void }[] = [renderer];
  const keep = <T extends { dispose(): void }>(thing: T): T => {
    trash.push(thing);
    return thing;
  };
  let disposed = false;
  const layers: Layer[] = [];
  const labels: Name[] = [];
  const shift = new THREE.Vector2();
  const goalShift = new THREE.Vector2();
  const pxPerTan = { value: 1 };
  const blank = keep(new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1));
  blank.needsUpdate = true;

  function picture(texture: THREE.Texture, colour = true): THREE.Texture {
    if (colour) texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return keep(texture);
  }
  function material(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, add: boolean, side: THREE.Side = THREE.FrontSide) {
    return keep(
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: { uShift: { value: shift }, uAlpha: { value: 1 }, ...uniforms },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        side,
      }),
    );
  }
  /** Adds a layer at its place in the drawing order (`order`, low first: far things). */
  function layer(object: THREE.Mesh | THREE.Points | THREE.Line, order: number, originKm: Vec3Km, unitKm: number, alpha: Layer["alpha"]) {
    object.frustumCulled = false;
    object.userData.order = order;
    const i = scene.children.findIndex((c) => (c.userData.order as number) > order);
    scene.add(object);
    if (i !== -1) scene.children.splice(i, 0, scene.children.pop()!);
    layers.push({ object, originKm, unitKm, alpha, uniforms: (object.material as THREE.ShaderMaterial).uniforms });
    keep(object.geometry);
  }
  const plus = (a: Vec3Km, v: THREE.Vector3, km: number): Vec3Km => [a[0] + v.x * km, a[1] + v.y * km, a[2] + v.z * km];
  function name(text: string, atKm: Vec3Km, alpha: Layer["alpha"], look = "") {
    const el = document.createElement("span");
    el.className = `vch-label ${look}`;
    el.textContent = text;
    el.style.display = "none";
    names.append(el);
    labels.push({ el, atKm, alpha });
  }
  function points(attributes: Record<string, [Float32Array, number]>): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    for (const [key, [array, size]] of Object.entries(attributes)) g.setAttribute(key, new THREE.BufferAttribute(array, size));
    return g;
  }

  // --- Where things are, km from the clifftop -----------------------------------------
  const axes: BodyAxes = { prime: [0, 0, 0], east90: [0, 0, 0], north: [0, 0, 0] };
  earthAxesScene(time, axes);
  const [prime, east90, north] = [axes.prime, axes.east90, axes.north].map((v) => new THREE.Vector3(...v)) as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
  /** Straight up at a place on Earth. */
  const upAt = (latDeg: number, lonDeg: number) => {
    const c = Math.cos(latDeg * RAD);
    return new THREE.Vector3()
      .addScaledVector(prime, c * Math.cos(lonDeg * RAD))
      .addScaledVector(east90, c * Math.sin(lonDeg * RAD))
      .addScaledVector(north, Math.sin(latDeg * RAD));
  };
  const up = upAt(PLACE.latDeg, PLACE.lonDeg);
  const earthKm = plus([0, 0, 0], up, -EARTH_RADIUS_KM);
  const planets = BODIES.flatMap((b) => (b.ephemeris.kind === "helio" && (b.kind === "planet" || b.kind === "dwarf") ? [{ info: b, body: b.ephemeris.body }] : []));
  const moon = BODIES.find((b) => b.name === "Moon")!;
  const moonBody = moon.ephemeris.kind === "helio" ? moon.ephemeris.body : null;
  const earthBody = planets.find((p) => p.info.name === "Earth")!.body;
  const earthHelio = helioPositionKm(earthBody, time);
  const toSun = new THREE.Vector3(...earthHelio).negate().normalize();
  const sunKm: Vec3Km = [earthKm[0] - earthHelio[0], earthKm[1] - earthHelio[1], earthKm[2] - earthHelio[2]];
  const centreKm = plus(sunKm, TO_CENTRE, SUN_TO_CENTRE_KPC * KPC_KM);
  const andromeda = SPIRALS[0];
  const andromedaKm = plus(sunKm, unit(andromeda.ra, andromeda.dec), andromeda.kpc * KPC_KM);

  // --- The ground and Earth ---------------------------------------------------------------
  const eyes: { layer: Record<string, THREE.IUniform>; originKm: Vec3Km; unitKm: number }[] = [];
  const gains = evenOut(data.ground.map((g) => ({ bbox: g.bbox, image: groundMaps.loaded[g.file]?.image as ImageBitmap | undefined })));
  data.ground.forEach((g, i) => {
    const map = groundMaps.loaded[g.file];
    if (!map) return;
    const [west, south, east, northDeg] = g.bbox;
    const geometry = new THREE.PlaneGeometry(1, 1, 24, 24);
    const at = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    for (let k = 0; k < at.count; k++) {
      const v = upAt(south + uv.getY(k) * (northDeg - south), west + uv.getX(k) * (east - west)).sub(up).multiplyScalar(EARTH_RADIUS_KM);
      at.setXYZ(k, v.x, v.y, v.z);
    }
    const landsat = g.km > 20 && g.km < 500;
    const mesh = new THREE.Mesh(geometry, material(surfaceVertex, groundFragment, { uMap: { value: picture(map) }, uFill: { value: landsat ? 1 : 0 }, uGain: { value: gains[i]! }, uEdge: { value: g.km < 1 ? 0.12 : 0.24 } }, false));
    layer(mesh, 100 - i, [0, 0, 0], 1, (log) => 1 - smooth(Math.log10(g.km * 2.2), Math.log10(g.km * 9), log));
  });
  const sphere = keep(new THREE.SphereGeometry(1, 128, 64));
  const turned = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(prime, north, east90.clone().negate()));
  const local = (v: THREE.Vector3) => v.clone().applyQuaternion(turned.clone().invert());
  const earthMaps = { uDay: { value: blank as THREE.Texture }, uNight: { value: blank as THREE.Texture }, uClouds: { value: blank as THREE.Texture }, uCloudy: { value: 0 } };
  const earthUniforms = { ...earthMaps, uSun: { value: local(toSun) }, uEye: { value: new THREE.Vector3() } };
  const earth = new THREE.Mesh(sphere, material(surfaceVertex, earthFragment, earthUniforms, false));
  const airUniforms = { uSun: earthUniforms.uSun, uEye: earthUniforms.uEye };
  const airMaterial = material(surfaceVertex, airFragment, airUniforms, true);
  const air = new THREE.Mesh(keep(new THREE.SphereGeometry(1.04, 96, 48)), airMaterial);
  earth.quaternion.copy(turned);
  air.quaternion.copy(turned);
  layer(air, 80, earthKm, EARTH_RADIUS_KM, (log) => between(log, 300, 3_000, 3e7, 3e8));
  layer(earth, 81, earthKm, EARTH_RADIUS_KM, (log) => (log < 9 ? 1 : 0));
  eyes.push({ layer: earthUniforms, originKm: earthKm, unitKm: EARTH_RADIUS_KM });

  // --- The Moon, the planets and the Sun ----------------------------------------------------
  const line = (samples: Vec3[], unitKm: number, originKm: Vec3Km, color: number, order: number, alpha: Layer["alpha"]) => {
    const g = points({ position: [new Float32Array(samples.flat().map((v) => v / unitKm)), 3] });
    layer(new THREE.Line(g, material(lineVertex, lineFragment, { uColor: { value: new THREE.Color(color) } }, false)), order, originKm, unitKm, alpha);
  };
  const DAY_MS = 86_400_000;
  /** Points along a body's path from now, relative to another body (or the Sun). */
  const path = (body: Parameters<typeof helioPositionKm>[0], days: number, steps: number, around?: typeof body) =>
    Array.from({ length: steps + 1 }, (_, k): Vec3 => {
      const at = new Date(time.getTime() + (k / steps) * days * DAY_MS);
      const p = helioPositionKm(body, at);
      const o = around === undefined ? [0, 0, 0] : helioPositionKm(around, at);
      return [p[0] - o[0]!, p[1] - o[1]!, p[2] - o[2]!];
    });
  const dots = (list: { atKm: Vec3Km; radiusKm: number; px: number; light: number; color: number }[], originKm: Vec3Km, unitKm: number, order: number, alpha: Layer["alpha"], add = true) => {
    const c = new THREE.Color();
    const g = points({
      position: [new Float32Array(list.flatMap((d) => d.atKm.map((v, k) => (v - originKm[k]!) / unitKm))), 3],
      tint: [new Float32Array(list.flatMap((d) => c.set(d.color).toArray())), 3],
      look: [new Float32Array(list.flatMap((d) => [d.radiusKm / unitKm, d.px * pixelRatio, d.light])), 3],
    });
    layer(new THREE.Points(g, material(discVertex, dotFragment, { uPxPerTan: pxPerTan, uUnit: { value: 1 } }, add)), order, originKm, unitKm, alpha);
  };
  if (moonBody !== null) {
    const moonHelio = helioPositionKm(moonBody, time);
    const moonKm: Vec3Km = [sunKm[0] + moonHelio[0], sunKm[1] + moonHelio[1], sunKm[2] + moonHelio[2]];
    const seen = (log: number) => between(log, 6e4, 5e5, 1.5e7, 1e8);
    line(path(moonBody, 27.3217, 160, earthBody), 1e6, earthKm, 0x5d7296, 70, seen);
    dots([{ atKm: moonKm, radiusKm: moon.radiusKm, px: 7, light: 2.4, color: 0xd9d5cc }], earthKm, 1e6, 82, (log) => between(log, 6e4, 5e5, 2e7, 2e8));
    name("Moon", moonKm, seen, "vch-label--moon");
  }
  const system = (log: number) => between(log, 2e7, 5e8, 1.5e11, 4e12);
  for (const p of planets) {
    const helio = helioPositionKm(p.body, time);
    const atKm: Vec3Km = [sunKm[0] + helio[0], sunKm[1] + helio[1], sunKm[2] + helio[2]];
    line(path(p.body, PlanetOrbitalPeriod(p.body), 256), AU_KM, sunKm, p.info.name === "Earth" ? 0x7d95bf : 0x50648a, 60, system);
    dots([{ atKm, radiusKm: p.info.radiusKm, px: 8, light: 2.2, color: p.info.color }], sunKm, AU_KM, 65, system);
    const near = Math.hypot(...helio) * 1.1;
    name(p.info.name, atKm, (log) => (p.info.name === "Earth" ? between(log, 3e7, 2e8, near * 14, near * 22) : between(log, near * 0.9, near * 1.4, near * 10, near * 16)));
  }
  // The Sun stays marked until it is one star among many.
  dots([{ atKm: sunKm, radiusKm: BODIES[0]!.radiusKm * 1.2, px: 22, light: 3, color: 0xffe2ad }], sunKm, AU_KM, 66, (log) => between(log, 1e7, 1e8, 60 * LY_KM, 500 * LY_KM));
  name("Sun", sunKm, (log) => between(log, 3e8, 2e9, 120 * LY_KM, 500 * LY_KM));

  for (const s of NEAR_STARS) name(s.name, plus(sunKm, unit(s.ra, s.dec), s.ly * LY_KM), (log) => between(log, 4 * LY_KM, 10 * LY_KM, 45 * LY_KM, 90 * LY_KM));

  // --- The Milky Way, from inside and from outside ----------------------------------------------
  const spiralNormal = (s: (typeof SPIRALS)[number]) => {
    const out = unit(s.ra, s.dec);
    const northward = new THREE.Vector3(...raDecToSceneUnit(0, 90, [0, 0, 0])).addScaledVector(out, -Math.sin(s.dec * RAD)).normalize();
    const eastward = new THREE.Vector3().crossVectors(northward, out);
    const long = northward.clone().multiplyScalar(Math.cos(s.angleDeg * RAD)).addScaledVector(eastward, Math.sin(s.angleDeg * RAD));
    const short = new THREE.Vector3().crossVectors(out, long);
    // Tilt: the angle between the disc's axis and the line of sight.
    const normal = out.clone().multiplyScalar(-Math.cos(s.tiltDeg * RAD)).addScaledVector(short, Math.sin(s.tiltDeg * RAD));
    return { long, across: new THREE.Vector3().crossVectors(normal, long), normal };
  };
  const disc = keep(new THREE.PlaneGeometry(2, 2));
  const place = (mesh: THREE.Mesh, x: THREE.Vector3, y: THREE.Vector3) => mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y)));
  const HALF_KPC = 19;
  const galaxySeen = (log: number) => between(log, 5e3 * LY_KM, 5e4 * LY_KM, 4e7 * LY_KM, 4e8 * LY_KM) * (1 - 0.45 * smooth(Math.log10(3e5 * LY_KM), Math.log10(3e6 * LY_KM), log));
  const baked = keep(new THREE.WebGLRenderTarget(1536, 1536, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }));
  {
    const tan = (deg: number) => Math.tan(deg * RAD);
    const bake = new THREE.ShaderMaterial({
      vertexShader: flatVertex,
      fragmentShader: galaxyBakeFragment(ARMS.length),
      uniforms: {
        uShape: { value: ARMS.map((a) => new THREE.Vector4(a.fromDeg, a.toDeg, a.kinkDeg, a.kinkKpc)) },
        uPitch: { value: ARMS.map((a) => new THREE.Vector4(tan(a.pitchBelowDeg), tan(a.pitchAboveDeg), a.widthKpc, 0)) },
        uEnds: { value: ARMS.map((a) => new THREE.Vector2(a.fromDeg - a.extendBelowDeg, a.toDeg + a.extendAboveDeg)) },
        uHalfKpc: { value: HALF_KPC },
      },
      depthTest: false,
    });
    const flat = new THREE.Scene();
    const quad = new THREE.Mesh(disc, bake);
    quad.frustumCulled = false;
    flat.add(quad);
    renderer.setRenderTarget(baked);
    renderer.render(flat, camera);
    renderer.setRenderTarget(null);
    bake.dispose();
  }
  const milkyWay = new THREE.Mesh(disc, material(surfaceVertex, galaxyFragment, { uMap: { value: baked.texture } }, true, THREE.DoubleSide));
  place(milkyWay, TO_SUN, SPINWARD);
  layer(milkyWay, 40, centreKm, HALF_KPC * KPC_KM, galaxySeen);
  layer(new THREE.Points(galaxyDust(), material(discVertex, dotFragment, { uPxPerTan: pxPerTan, uUnit: { value: 1 } }, true)), 41, centreKm, KPC_KM, (log) => between(log, 5e3 * LY_KM, 5e4 * LY_KM, 2.5e5 * LY_KM, 9e5 * LY_KM) * 0.42 * crowding());
  name("The Sun and all of us", sunKm, (log) => between(log, 1.5e4 * LY_KM, 6e4 * LY_KM, 3e5 * LY_KM, 9e5 * LY_KM), "vch-label--star");

  // --- The Local Group --------------------------------------------------------------------------
  const group = (log: number) => between(log, 1.5e5 * LY_KM, 1.2e6 * LY_KM, 8e7 * LY_KM, 5e8 * LY_KM);
  for (const s of SPIRALS) {
    const atKm = plus(sunKm, unit(s.ra, s.dec), s.kpc * KPC_KM);
    const mesh = new THREE.Mesh(disc, material(surfaceVertex, plainGalaxyFragment, { uColor: { value: new THREE.Color(s.color) } }, true, THREE.DoubleSide));
    const { long, across } = spiralNormal(s);
    place(mesh, long, across);
    layer(mesh, 39, atKm, s.radiusKpc * KPC_KM, group);
    name(s.name, atKm, (log) => between(log, 1e6 * LY_KM, 2.5e6 * LY_KM, 1.4e7 * LY_KM, 3e7 * LY_KM));
  }
  dots(
    data.localGroup.map((g) => ({
      atKm: [sunKm[0] + g.atKpc[0] * KPC_KM, sunKm[1] + g.atKpc[1] * KPC_KM, sunKm[2] + g.atKpc[2] * KPC_KM],
      radiusKm: g.radiusKpc * KPC_KM,
      px: Math.min(Math.max(2.6 + (-g.absMag - 8) * 0.45, 2.6), 8),
      light: Math.min(Math.max(0.45 + (-g.absMag - 8) * 0.09, 0.45), 1.3),
      color: 0xc9d6f5,
    })),
    sunKm,
    KPC_KM,
    38,
    group,
  );
  name("Milky Way", centreKm, (log) => between(log, 1e6 * LY_KM, 2.5e6 * LY_KM, 6e7 * LY_KM, 1.5e8 * LY_KM));
  for (const [catalogue, label] of [["LMC", "Large Magellanic Cloud"]] as const) {
    const g = data.localGroup.find((x) => x.name === catalogue);
    if (g) name(label, [sunKm[0] + g.atKpc[0] * KPC_KM, sunKm[1] + g.atKpc[1] * KPC_KM, sunKm[2] + g.atKpc[2] * KPC_KM], (log) => between(log, 2.5e5 * LY_KM, 5e5 * LY_KM, 1.5e6 * LY_KM, 3e6 * LY_KM));
  }
  for (const c of CLUSTERS) {
    const km = comovingMpc(c.z) * MPC_KM;
    name(c.name, plus(sunKm, unit(c.ra, c.dec), km), (log) => between(log, km * 1.1, km * 2.2, 2.2e9 * LY_KM, 4e9 * LY_KM));
  }

  // --- Behind the first scenes: maps, stars, galaxies, the oldest light -----------------------------
  const missing = (what: string) => (err: unknown) => {
    if (disposed) return;
    console.error(`Vicharan: couldn't load ${what}`, err);
    onMissing([what]);
  };
  async function binary(file: string, bytes: number): Promise<ArrayBuffer> {
    const r = await fetch(url + file);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const buffer = await r.arrayBuffer();
    if (buffer.byteLength !== bytes) throw new Error(`${file} has the wrong size`);
    return buffer;
  }
  async function loadEarth() {
    const { loaded, failed } = await loadTextures({ day: `${dataUrl}2k_earth_daymap.jpg`, night: `${dataUrl}2k_earth_nightmap.jpg`, clouds: `${dataUrl}2k_earth_clouds.jpg`, sky: `${dataUrl}milky-way.png` });
    if (disposed) return Object.values(loaded).forEach((t) => t.dispose());
    if (loaded.day) earthMaps.uDay.value = picture(loaded.day);
    if (loaded.night) earthMaps.uNight.value = picture(loaded.night);
    if (loaded.clouds) earthMaps.uClouds.value = picture(loaded.clouds);
    if (loaded.sky) sky(picture(loaded.sky), (log) => between(log, 500, 8_000, 300 * LY_KM, 9e3 * LY_KM));
    if (failed.length > 0) throw new Error(failed.join(", "));
  }
  /** A map of the whole sky, right ascension 0h in the centre and increasing to the left (scripts/make-milky-way.ts). */
  const skyTurn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(unit(0, 0), unit(0, 90), unit(270, 0)));
  const skySphere = keep(new THREE.SphereGeometry(1, 96, 48));
  const skyUv = skySphere.getAttribute("uv");
  for (let i = 0; i < skyUv.count; i++) skyUv.setX(i, 1 - skyUv.getX(i));
  function sky(map: THREE.Texture, alpha: Layer["alpha"]) {
    const mesh = new THREE.Mesh(skySphere, material(surfaceVertex, skyFragment, { uMap: { value: map } }, true, THREE.BackSide));
    mesh.quaternion.copy(skyTurn);
    mesh.userData.sky = true;
    layer(mesh, 0, [0, 0, 0], 1, alpha);
  }
  async function loadStars() {
    const n = (data as CosmosData).stars.count;
    const buffer = await binary("stars.bin", n * STAR_BYTES);
    if (disposed) return;
    const mags = new Int8Array(buffer, n * 12, n);
    const colours = new Int8Array(buffer, n * 13, n);
    const tint = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) starTint(colours[i]! / 10, tint, i * 3);
    const g = points({ position: [new Float32Array(buffer, 0, n * 3), 3], tint: [tint, 3], absMag: [Float32Array.from(mags, (m) => m / 10), 1] });
    const uniforms = { uPixelRatio: { value: pixelRatio }, uBoost: { value: 0 }, uEye: { value: new THREE.Vector3() } };
    const stars = new THREE.Points(g, material(starVertex, dotFragment, uniforms, true));
    stars.userData.stars = true;
    layer(stars, 50, sunKm, PC_KM, (log) => between(log, 500, 8_000, 6e3 * LY_KM, 4e4 * LY_KM));
    eyes.push({ layer: uniforms, originKm: sunKm, unitKm: PC_KM });
  }
  /** A small view packs the same dots into fewer pixels, so each is dimmed: 1 on a laptop, about a half on a phone. */
  const crowding = () => Math.min((Math.min(width, height) * pixelRatio) / 900, 1) ** 1.3;
  async function loadGalaxies() {
    const sets = (data as CosmosData).galaxies;
    const buffer = await binary("galaxies.bin", sets.reduce((sum, s) => sum + s.count, 0) * GALAXY_BYTES);
    if (disposed) return;
    let at = 0;
    for (const s of sets) {
      const g = new THREE.BufferGeometry();
      // Normalised: −1 to 1, so the layer's unit is the survey's reach.
      g.setAttribute("position", new THREE.BufferAttribute(new Int16Array(buffer, at, s.count * 3), 3, true));
      at += s.count * GALAXY_BYTES;
      const look = SURVEY_LOOK[s.id];
      const uniforms = { uColor: { value: new THREE.Color(look.color) }, uPx: { value: look.px * pixelRatio } };
      const seen: Record<typeof s.id, Layer["alpha"]> = {
        nearby: (log) => between(log, 4e6 * LY_KM, 8e7 * LY_KM) * (1 - 0.97 * smooth(Math.log10(1.5e9 * LY_KM), Math.log10(2e10 * LY_KM), log)),
        galaxies: (log) => between(log, 2.5e8 * LY_KM, 2.5e9 * LY_KM) * (1 - 0.94 * smooth(Math.log10(4e9 * LY_KM), Math.log10(3.6e10 * LY_KM), log)),
        far: (log) => between(log, 1.5e9 * LY_KM, 1e10 * LY_KM) * (1 - 0.55 * smooth(Math.log10(1.2e10 * LY_KM), Math.log10(4e10 * LY_KM), log)),
        quasars: (log) => between(log, 4e9 * LY_KM, 2.4e10 * LY_KM),
      };
      // Smaller on screen, the same dots pile up: each is dimmed so the shape survives.
      const fade = (log: number) => crowding() * (1 - 0.9 * smooth(Math.log10(2e10 * LY_KM), Math.log10(1.1e11 * LY_KM), log)) * (1 - smooth(Math.log10(1.6e11 * LY_KM), Math.log10(5e11 * LY_KM), log));
      layer(new THREE.Points(g, material(surveyVertex, dotFragment, uniforms, true)), 20, sunKm, s.reachMpc * MPC_KM, (log) => seen[s.id](log) * look.alpha * fade(log));
    }
  }
  async function loadOldestLight() {
    const { loaded } = await loadTextures({ light: `${url}oldest-light.png` });
    if (!loaded.light) throw new Error("no picture");
    if (disposed) return loaded.light.dispose();
    const map = picture(loaded.light, false);
    const radiusKm = comovingMpc(OLDEST_LIGHT_Z) * MPC_KM;
    const eye = { value: new THREE.Vector3() };
    const solid = { value: 0 };
    // The far half first, seen through; then the near half, which closes over everything at the end.
    for (const [order, side, uSolid] of [[10, THREE.BackSide, { value: 1 }], [30, THREE.FrontSide, solid]] as const) {
      const mesh = new THREE.Mesh(skySphere, material(surfaceVertex, oldestLightFragment, { uMap: { value: map }, uEye: eye, uSolid }, false, side));
      mesh.quaternion.copy(skyTurn);
      layer(mesh, order, sunKm, radiusKm, (log) => between(log, 4.5e10 * LY_KM, 9.5e10 * LY_KM) * (side === THREE.BackSide ? 0.55 : 1));
    }
    eyes.push({ layer: { uEye: eye }, originKm: sunKm, unitKm: radiusKm });
    closing = solid;
  }
  let closing: THREE.IUniform<number> | null = null;
  const arrived = () => {
    if (!disposed) onChange();
  };
  void loadEarth().catch(missing("Earth's maps")).then(arrived);
  void loadStars().catch(missing("the nearby stars")).then(arrived);
  void loadGalaxies().catch(missing("the galaxies")).then(arrived);
  void loadOldestLight().catch(missing("the oldest light")).then(arrived);

  // --- The camera -------------------------------------------------------------------------------
  /** Where the camera sits from what it looks at (`out`), and what is up, by how wide the view is. */
  const facing = (out: THREE.Vector3, upward: THREE.Vector3) => {
    const z = out.clone().normalize();
    const x = new THREE.Vector3().crossVectors(upward, z).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, new THREE.Vector3().crossVectors(z, x), z));
  };
  const eclipticNorth = new THREE.Vector3(0, 1, 0);
  /** From above the plane of the planets, `highDeg` up, turned `roundDeg` from over the clifftop. */
  const overPlane = (roundDeg: number, highDeg: number) => {
    const flat = new THREE.Vector3(up.x, 0, up.z).normalize().applyAxisAngle(eclipticNorth, roundDeg * RAD);
    return flat.multiplyScalar(Math.cos(highDeg * RAD)).addScaledVector(eclipticNorth, Math.sin(highDeg * RAD));
  };
  const overGalaxy = TO_SUN.clone().applyAxisAngle(GALACTIC_NORTH, -50 * RAD).multiplyScalar(Math.cos(50 * RAD)).addScaledVector(GALACTIC_NORTH, Math.sin(50 * RAD));
  const toAndromeda = unit(andromeda.ra, andromeda.dec);
  const besideGroup = new THREE.Vector3().crossVectors(toAndromeda, GALACTIC_NORTH).normalize().addScaledVector(GALACTIC_NORTH, 0.35);
  const views = (
    [
      [1_500, facing(up, north)],
      [2e4, facing(up.clone().applyAxisAngle(north, 24 * RAD), north)],
      [1e6, facing(overPlane(24, 34), eclipticNorth)],
      [1.2e10, facing(overPlane(60, 38), eclipticNorth)],
      [14 * LY_KM, facing(overPlane(95, 22), eclipticNorth)],
      [1_500 * LY_KM, facing(overPlane(130, 25), eclipticNorth)],
      [1e5 * LY_KM, facing(overGalaxy, GALACTIC_NORTH)],
      [4.6e6 * LY_KM, facing(besideGroup, GALACTIC_NORTH)],
      [9e8 * LY_KM, facing(unit(95, 22), unit(275, 68))],
      [1e12 * LY_KM, facing(unit(75, 12), unit(255, 78))],
    ] as const
  ).map(([km, q]) => ({ log: Math.log10(km), q }));

  /** The car park, km from the point everything is centred on: the view opens over it. */
  const carPark = upAt(CAR_PARK.latDeg, CAR_PARK.lonDeg).sub(up).multiplyScalar(EARTH_RADIUS_KM);
  const cam: Vec3Km = [0, 0, 0];
  const focus: Vec3Km = [0, 0, 0];
  const turnQ = new THREE.Quaternion();
  const Y = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  let width = 1;
  let height = 1;
  let lastSeconds = 0;

  /** Moves the focus towards a place once the view is wide enough to hold it; before that it hardly stirs. */
  function lookTowards(at: Vec3Km, acrossKm: number, share = 0.55) {
    const off = Math.hypot(at[0] - focus[0], at[1] - focus[1], at[2] - focus[2]);
    const w = Math.tanh(((share * acrossKm) / off) ** 2);
    for (let k = 0; k < 3; k++) focus[k] = focus[k]! + (at[k]! - focus[k]!) * w;
  }

  function draw(seconds: number) {
    lastSeconds = seconds;
    const log = logAcrossAt(seconds);
    const acrossKm = 10 ** log;
    const halfTall = width >= height ? HALF_VIEW : Math.min((HALF_VIEW * height) / width, HALF_VIEW_TALL);
    const halfNarrow = width >= height ? halfTall : (halfTall * width) / height;
    const distanceKm = acrossKm / 2 / halfNarrow;
    camera.fov = (2 * Math.atan(halfTall)) / RAD;
    camera.aspect = width / height;
    pxPerTan.value = (height * pixelRatio) / 2 / halfTall;

    let i = 0;
    while (i < views.length - 2 && log > views[i + 1]!.log) i++;
    const [a, b] = [views[i]!, views[i + 1]!];
    camera.quaternion.copy(a.q).slerp(b.q, smooth(a.log, b.log, log));
    const turning = Math.max(seconds - STOP_AT_S[2]!, 0) * TURN_RAD_S * smooth(4.3, 6, log);
    camera.quaternion.multiply(turnQ.setFromAxisAngle(Y, turning));

    carPark.toArray(focus).forEach((_, k) => (focus[k] = focus[k]! * (1 - smooth(-0.5, 0.7, log))));
    lookTowards(earthKm, acrossKm);
    if (log > 6.5) lookTowards(sunKm, acrossKm, 0.4);
    if (log > 15) lookTowards(centreKm, acrossKm, 0.5);
    if (log > 17) {
      const wide = smooth(Math.log10(4e5 * LY_KM), Math.log10(3e6 * LY_KM), log);
      for (let k = 0; k < 3; k++) focus[k] = focus[k]! + ((andromedaKm[k]! - centreKm[k]!) / 2) * wide;
    }
    if (log > 19) lookTowards(sunKm, acrossKm, 0.03);
    v.set(0, 0, distanceKm).applyQuaternion(camera.quaternion);
    cam[0] = focus[0] + v.x;
    cam[1] = focus[1] + v.y;
    cam[2] = focus[2] + v.z;

    // Aside for the words, except while the ground is so wide that it doesn't matter where its middle is.
    shift.copy(goalShift).multiplyScalar(2 * Math.max(1 - smooth(-0.3, 1, log), smooth(3.2, 4.4, log)));
    earthMaps.uCloudy.value = between(log, 2_500, 1.1e4);
    if (closing) closing.value = smooth(Math.log10(1.2e11 * LY_KM), Math.log10(3.5e11 * LY_KM), log) * 0.94;
    for (const e of eyes) {
      const eye = e.layer.uEye!.value as THREE.Vector3;
      eye.set((cam[0] - e.originKm[0]) / e.unitKm, (cam[1] - e.originKm[1]) / e.unitKm, (cam[2] - e.originKm[2]) / e.unitKm);
      if (e.layer === earthUniforms) eye.applyQuaternion(turnQ.copy(turned).invert());
      else if (!e.layer.uBoost) eye.applyQuaternion(turnQ.copy(skyTurn).invert());
      else e.layer.uBoost.value = Math.max(5 * Math.log10(Math.max(acrossKm / PC_KM / 12, 1)) * 0.5, 0);
    }
    for (const l of layers) {
      const alpha = l.alpha(log);
      l.object.visible = alpha > 0.002;
      if (!l.object.visible) continue;
      l.uniforms.uAlpha!.value = alpha;
      const k = l.unitKm / distanceKm;
      if (l.object.userData.sky) continue; // directions only: it stays around the camera
      l.object.scale.setScalar(k);
      if (l.uniforms.uUnit) l.uniforms.uUnit.value = k;
      l.object.position.set((l.originKm[0] - cam[0]) / distanceKm, (l.originKm[1] - cam[1]) / distanceKm, (l.originKm[2] - cam[2]) / distanceKm);
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    drawNames(log, distanceKm);
  }

  const taken: number[] = [];
  /** Names, in the order they were added; one that would run into another waits. */
  function drawNames(log: number, distanceKm: number) {
    taken.length = 0;
    for (const n of labels) {
      const alpha = n.alpha(log);
      let shown = false;
      if (alpha > 0.02) {
        v.set((n.atKm[0] - cam[0]) / distanceKm, (n.atKm[1] - cam[1]) / distanceKm, (n.atKm[2] - cam[2]) / distanceKm).applyMatrix4(camera.matrixWorldInverse);
        if (v.z < 0) {
          v.applyMatrix4(camera.projectionMatrix);
          const at = ((v.x + shift.x + 1) / 2) * width;
          const y = ((1 - v.y - shift.y) / 2) * height;
          const w = (n.el.textContent!.length + 3) * 7.6;
          // Near the right edge the name goes on the left of its marker.
          const left = at + w > width - 8;
          const x = left ? at - w : at;
          const clear = at < width && x > 8 && y > 70 && y < height - 90;
          if (clear && !taken.some((_, k) => k % 3 === 0 && x < taken[k + 1]! && x + w > taken[k]! && Math.abs(y - taken[k + 2]!) < 22)) {
            taken.push(x, x + w, y);
            shown = true;
            n.el.style.opacity = alpha.toFixed(2);
            n.el.classList.toggle("vch-label--left", left);
            n.el.style.transform = `translate(${at.toFixed(1)}px, ${y.toFixed(1)}px) translate(${left ? "-100%" : "0"}, -50%)`;
          }
        }
      }
      n.el.style.display = shown ? "block" : "none";
    }
  }

  function resize() {
    width = Math.max(container.clientWidth, 1);
    height = Math.max(container.clientHeight, 1);
    renderer.setSize(width, height, false);
    draw(lastSeconds);
  }
  resize();

  return {
    draw,
    setShift(right, upward) {
      goalShift.set(right, upward);
    },
    resize,
    dispose() {
      disposed = true;
      for (const t of trash) t.dispose();
      renderer.forceContextLoss();
      canvas.remove();
      names.remove();
    },
  };
}

/**
 * The pictures of the ground come from different cameras, seasons and years. Each is given one tint so its average
 * matches the wider picture around it, from the outside in; detail is untouched. Linear RGB multipliers.
 */
function evenOut(pictures: readonly { bbox: readonly number[]; image: ImageBitmap | undefined }[]): THREE.Vector3[] {
  const SIZE = 16;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  const gains = pictures.map(() => new THREE.Vector3(1, 1, 1));
  if (!g) return gains;
  g.imageSmoothingQuality = "high";
  /** Mean colour of the part of a picture inside `inside`. The bitmaps are stored south up. */
  const mean = (image: ImageBitmap, bbox: readonly number[], inside: readonly number[]) => {
    const x = (deg: number) => ((deg - bbox[0]!) / (bbox[2]! - bbox[0]!)) * image.width;
    const y = (deg: number) => ((deg - bbox[1]!) / (bbox[3]! - bbox[1]!)) * image.height;
    const [left, low] = [Math.max(x(inside[0]!), 0), Math.max(y(inside[1]!), 0)];
    g.drawImage(image, left, low, Math.min(x(inside[2]!), image.width) - left, Math.min(y(inside[3]!), image.height) - low, 0, 0, SIZE, SIZE);
    const sum = new THREE.Vector3();
    const c = new THREE.Color();
    const d = g.getImageData(0, 0, SIZE, SIZE).data;
    for (let i = 0; i < d.length; i += 4) {
      c.setRGB(d[i]! / 255, d[i + 1]! / 255, d[i + 2]! / 255, THREE.SRGBColorSpace);
      sum.add(new THREE.Vector3(c.r, c.g, c.b));
    }
    return sum;
  };
  for (let i = pictures.length - 2; i >= 0; i--) {
    const [own, wider] = [pictures[i]!, pictures[i + 1]!];
    if (!own.image || !wider.image) continue;
    gains[i]!.copy(gains[i + 1]!).multiply(mean(wider.image, wider.bbox, own.bbox)).divide(mean(own.image, own.bbox, own.bbox)).clampScalar(0.55, 1.8);
  }
  return gains;
}

/** A star's colour from its B−V, deepened as in the main scene so the classes can be told apart. Stylised. */
function starTint(bv: number, out: Float32Array, at: number) {
  const cool = Math.min(Math.max((bv - 0.35) / 1.3, 0), 1);
  const hot = Math.min(Math.max((0.35 - bv) / 0.6, 0), 1);
  out[at] = 1 - 0.55 * hot;
  out[at + 1] = 1 - 0.3 * hot - 0.52 * cool;
  out[at + 2] = 1 - 0.85 * cool;
}

/** Grains of light that give the Milky Way's disc its thickness: along the measured arms, across the disc and in the bar. The same every time. */
function galaxyDust(): THREE.BufferGeometry {
  const COUNT = 26_000;
  let seed = 20261229;
  // mulberry32, a small seeded generator.
  const random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const position = new Float32Array(COUNT * 3);
  const tint = new Float32Array(COUNT * 3);
  const look = new Float32Array(COUNT * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < COUNT; i++) {
    const kind = random();
    let x: number;
    let y: number;
    let z: number;
    let rgb: readonly [number, number, number];
    if (kind < 0.55) {
      const a = ARMS[Math.floor(random() * ARMS.length)]!;
      const from = a.fromDeg - a.extendBelowDeg;
      const deg = from + random() * (a.toDeg + a.extendAboveDeg - from);
      const at = armRadiusKpc(a, deg);
      const r = at + normal() * Math.max(a.widthKpc + 0.042 * (at - a.kinkKpc), 0.16) * 1.3;
      [x, y, z] = [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD), normal() * 0.09];
      rgb = [0.62, 0.76, 1];
    } else if (kind < 0.85) {
      const r = -DISC_SCALE_KPC * 1.5 * Math.log((1 - random()) * (1 - random()));
      const deg = random() * 360;
      [x, y, z] = [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD), normal() * 0.28];
      rgb = [1, 0.86, 0.68];
    } else {
      const [along, across] = [normal() * BAR.halfLengthKpc * 0.4, normal() * 0.75];
      const [c, s] = [Math.cos(BAR.angleDeg * RAD), Math.sin(BAR.angleDeg * RAD)];
      [x, y, z] = [along * c - across * s, along * s + across * c, normal() * 0.5];
      rgb = [1, 0.78, 0.52];
    }
    const light = Math.hypot(x, y) > 17 ? 0 : 0.1 + 0.42 * random() ** 4;
    p.set(0, 0, 0).addScaledVector(TO_SUN, x).addScaledVector(SPINWARD, y).addScaledVector(GALACTIC_NORTH, z).toArray(position, i * 3);
    tint.set(rgb, i * 3);
    look.set([0.004, 2, light], i * 3);
  }
  const g = new THREE.BufferGeometry();
  for (const [key, array] of [["position", position], ["tint", tint], ["look", look]] as const) g.setAttribute(key, new THREE.BufferAttribute(array, 3));
  return g;
}
