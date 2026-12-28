import { AU_KM, BODIES, type BodyInfo } from "../sky/bodies";

/**
 * The solar system as a line: the Sun at the left, each world at its average distance from it on a
 * logarithmic scale, and the ship riding along. It is also how to travel: every world is a button.
 * The moons of the world being visited appear as a second row.
 */

/** Average distance from the Sun (semi-major axis), millions of km: NASA planetary fact sheets. */
const MEAN_DISTANCE_MKM: Readonly<Record<string, number>> = {
  Mercury: 57.909,
  Venus: 108.21,
  Earth: 149.598,
  Mars: 227.956,
  Jupiter: 778.479,
  Saturn: 1432.041,
  Uranus: 2867.043,
  Neptune: 4514.953,
  Pluto: 5869.656,
};
/** The line starts here, so the Sun (at 0, which a log scale can't show) sits at its left end. */
const START_AU = 0.21;
const END_AU = (MEAN_DISTANCE_MKM.Pluto! * 1e6) / AU_KM;

/** Place on the line, 0 (Sun) to 1 (Pluto), for a distance from the Sun. Pure. */
export function railFraction(fromSunKm: number): number {
  const f = Math.log(fromSunKm / AU_KM / START_AU) / Math.log(END_AU / START_AU);
  return Math.min(Math.max(f, 0), 1);
}

/** Dot size, px: grows with the cube root of the radius, so Pluto shows and the Sun fits. Not to scale. */
function dotPx(body: BodyInfo): number {
  return Math.round(Math.min(5 + Math.cbrt(body.radiusKm / 1_000) * 3.1, 24));
}

/** Craft that belong with Earth, and their short names on the line. */
const EARTH_CRAFT: Readonly<Record<string, string>> = {
  "International Space Station": "ISS",
  "Hubble Space Telescope": "Hubble",
  "James Webb Space Telescope": "Webb",
  "Tiangong space station": "Tiangong",
};
const familyOf = (name: string | null) => (name !== null && name in EARTH_CRAFT ? "Earth" : (BODIES.find((b) => b.name === name)?.parent ?? name));

export interface Rail {
  /** Tells it which spacecraft can be visited, so Earth's row can offer its own. */
  setCraft(names: readonly string[]): void;
  /** Marks where the visitor is (a world, a spacecraft, or null) and shows its family's moons. */
  setCurrent(name: string | null): void;
  /** Moves the ship's pointer; cheap enough for every frame. `at`: the body the ship is parked at, if any. */
  moveShip(fromSunKm: number, at: string | null): void;
}

export function createRail(root: HTMLElement, onGo: (name: string) => void): Rail {
  const worlds = root.querySelector<HTMLElement>("#rail-worlds")!;
  const moons = root.querySelector<HTMLElement>("#rail-moons")!;
  const ship = root.querySelector<HTMLElement>("#rail-ship")!;
  const places = new Map<string, number>();
  const buttons = new Map<string, HTMLButtonElement>();

  const button = (name: string, text = name) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = text;
    if (text !== name) b.setAttribute("aria-label", text === "ISS" ? "ISS, International Space Station" : name);
    b.addEventListener("click", () => onGo(name));
    return b;
  };
  for (const body of BODIES) {
    if (body.parent) continue;
    const at = body.kind === "star" ? 0 : railFraction(MEAN_DISTANCE_MKM[body.name]! * 1e6);
    places.set(body.name, at);
    const li = document.createElement("li");
    li.style.setProperty("--at", `${(at * 100).toFixed(2)}%`);
    li.style.setProperty("--dot", `${dotPx(body)}px`);
    li.style.setProperty("--tone", `#${body.color.toString(16).padStart(6, "0")}`);
    const b = button(body.name);
    buttons.set(body.name, b);
    li.append(b);
    worlds.append(li);
  }

  let width = 0;
  new ResizeObserver(() => {
    width = worlds.clientWidth;
  }).observe(worlds);
  let family: string | null = null;
  let shownPx = Number.NaN;
  let craft: readonly string[] = [];
  let current: string | null = null;
  /** The second row's buttons, by the name they go to. */
  const around = new Map<string, HTMLButtonElement>();

  function fillFamily(planet: string | null) {
    family = planet;
    around.clear();
    for (const b of BODIES) if (b.parent && b.parent === planet) around.set(b.name, button(b.name));
    if (planet === "Earth") for (const name of craft) if (name in EARTH_CRAFT) around.set(name, button(name, EARTH_CRAFT[name]));
    moons.replaceChildren(
      ...[...around.values()].map((b) => {
        const li = document.createElement("li");
        li.append(b);
        return li;
      }),
    );
    moons.scrollLeft = 0;
  }

  function markAround() {
    for (const [name, b] of around) {
      if (name === current) {
        b.setAttribute("aria-current", "location");
        b.scrollIntoView({ block: "nearest", inline: "nearest" });
      } else b.removeAttribute("aria-current");
    }
  }

  return {
    setCraft(names) {
      craft = names;
      if (family !== "Earth") return;
      fillFamily("Earth");
      markAround();
    },
    setCurrent(name) {
      current = name;
      const planet = familyOf(name);
      for (const [n, b] of buttons) {
        if (n === planet) {
          b.setAttribute("aria-current", "location");
          b.scrollIntoView({ block: "nearest", inline: "center" });
        } else b.removeAttribute("aria-current");
      }
      if (planet !== family) fillFamily(planet);
      markAround();
    },
    moveShip(fromSunKm, at) {
      const parent = familyOf(at);
      const goal = (places.get(parent ?? "") ?? railFraction(fromSunKm)) * width;
      // Glides to a parked place instead of jumping from "distance now" to "average distance".
      const px = Number.isNaN(shownPx) ? goal : shownPx + (goal - shownPx) * 0.15;
      if (Math.abs(px - shownPx) < 0.05) return;
      shownPx = px;
      ship.style.transform = `translateX(${px.toFixed(1)}px)`;
    },
  };
}
