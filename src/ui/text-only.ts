import { BODIES, helioPositionsKm, type Vec3Km } from "../sky/bodies";
import { distanceKm } from "../sky/frames";
import { formatKm } from "./format";

/** One body's centre-to-centre distances, km. */
export interface TextOnlyRow {
  name: string;
  /** Null for Earth itself. */
  fromEarthKm: number | null;
  /** Null for the Sun itself. */
  fromSunKm: number | null;
}

/** Every body in BODIES, nearest Earth first, at `atUtc`. Pure (no DOM, no clock). */
export function distancesFromEarth(atUtc: Date): TextOnlyRow[] {
  const positionsKm: Vec3Km[] = BODIES.map(() => [0, 0, 0]);
  helioPositionsKm(atUtc, positionsKm);
  const earthIndex = BODIES.findIndex((b) => b.name === "Earth");
  const sunIndex = BODIES.findIndex((b) => b.kind === "star");
  const earth = positionsKm[earthIndex];
  const sun = positionsKm[sunIndex];
  if (!earth || !sun) throw new Error("text-only: BODIES has no Earth or Sun");
  return BODIES.map((b, i) => {
    const p = positionsKm[i]!;
    return {
      name: b.name,
      fromEarthKm: i === earthIndex ? null : distanceKm(p, earth),
      fromSunKm: i === sunIndex ? null : distanceKm(p, sun),
    };
  }).sort((a, b) => (a.fromEarthKm ?? -1) - (b.fromEarthKm ?? -1));
}

/**
 * When the 3D view can't start (no WebGL 2, or the renderer failed): the page explains why and
 * keeps the text version of the scene, the Distances table, now measured from Earth since there is
 * no ship. The 3D controls are hidden because they would do nothing.
 */
export function showTextOnly(opts: { root: HTMLElement; hud: HTMLElement; distances: HTMLDetailsElement; atUtc: Date; webgl2: boolean }) {
  const { root, hud, distances, atUtc } = opts;
  document.body.dataset.textOnly = "true";
  root.replaceChildren(); // drop the half-made canvas and its "3D view" label
  root.removeAttribute("tabindex");
  hud.textContent = opts.webgl2
    ? "The 3D view couldn't start on this device. Reloading the page may help.\n" +
      "The distances in the table are still worked out, for the time it shows."
    : "The 3D view needs WebGL 2, which this browser has turned off or doesn't support.\n" +
      "Try another browser, or turn on hardware acceleration in this one.\n" +
      "The distances in the table are still worked out, for the time it shows.";

  const fromShipHeader = distances.querySelector("thead th:nth-child(2)");
  const caption = distances.querySelector("caption");
  const tbody = distances.querySelector("tbody");
  if (!fromShipHeader || !caption || !tbody) return;
  fromShipHeader.textContent = "From Earth";
  caption.textContent = `At ${atUtc.toISOString().slice(0, 16).replace("T", " ")} UTC, to each centre`;
  tbody.replaceChildren(
    ...distancesFromEarth(atUtc).map((r) => {
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      th.textContent = r.name;
      const fromEarth = document.createElement("td");
      fromEarth.textContent = r.fromEarthKm === null ? "—" : formatKm(r.fromEarthKm);
      const fromSun = document.createElement("td");
      fromSun.textContent = r.fromSunKm === null ? "—" : formatKm(r.fromSunKm);
      tr.append(th, fromEarth, fromSun);
      return tr;
    }),
  );
  distances.removeAttribute("name");
  distances.open = true;
}
