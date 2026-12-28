import { formatKm, formatKmWithin } from "./format";

/** One row: centre-to-centre distances in km, as `Explorer.measure` gives them. */
export interface DistanceEntry {
  name: string;
  fromShipKm: number;
  /** Null for the Sun itself. */
  fromSunKm: number | null;
  /** Estimated position error (spacecraft); the numbers keep only the digits it leaves. */
  errorKm?: number;
}

/** Names nearest the ship first. Pure. */
export function orderByDistance(entries: readonly DistanceEntry[]): string[] {
  return [...entries].sort((a, b) => a.fromShipKm - b.fromShipKm).map((e) => e.name);
}

export interface DistanceList {
  /** Adds rows (e.g. spacecraft, once loaded); each name's button calls `onGo`. */
  addRows(names: readonly string[], onGo: (name: string) => void): void;
  /** Rows without an entry (e.g. a spacecraft outside its data) are hidden. */
  update(entries: readonly DistanceEntry[], atUtc: Date): void;
}

interface Row {
  tr: HTMLTableRowElement;
  fromShip: HTMLTableCellElement;
  fromSun: HTMLTableCellElement;
}

/**
 * Bodies and spacecraft as a table, nearest first: the text version of the scene
 * (docs/ACCESSIBILITY.md). Each name is a button. While keyboard focus is inside, rows keep their
 * order (only the numbers change), so the focused button never turns into another name.
 */
export function createDistanceList(
  root: HTMLElement,
  names: readonly string[],
  onGo: (name: string) => void,
): DistanceList {
  const caption = root.querySelector("caption");
  const tbody = root.querySelector("tbody");
  if (!caption || !tbody) throw new Error("distance list: missing caption or tbody");
  const rows = new Map<string, Row>();

  function addRows(list: readonly string[], go: (name: string) => void) {
    for (const name of list) {
      if (rows.has(name)) continue;
      const tr = document.createElement("tr");
      const th = document.createElement("th");
      th.scope = "row";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = name;
      button.addEventListener("click", () => go(name));
      th.append(button);
      const fromShip = document.createElement("td");
      const fromSun = document.createElement("td");
      tr.append(th, fromShip, fromSun);
      tbody!.append(tr);
      rows.set(name, { tr, fromShip, fromSun });
    }
  }
  addRows(names, onGo);

  const setText = (el: Element, text: string) => {
    if (el.textContent !== text) el.textContent = text;
  };

  return {
    addRows,
    update(entries, atUtc) {
      setText(caption, `At ${atUtc.toISOString().slice(0, 16).replace("T", " ")} UTC, to each centre`);
      const present = new Set<string>();
      for (const e of entries) {
        const row = rows.get(e.name);
        if (!row) continue;
        present.add(e.name);
        const fmt = (km: number) => (e.errorKm === undefined ? formatKm(km) : formatKmWithin(km, e.errorKm));
        setText(row.fromShip, fmt(e.fromShipKm));
        setText(row.fromSun, e.fromSunKm === null ? "—" : fmt(e.fromSunKm));
      }
      for (const [name, row] of rows) row.tr.hidden = !present.has(name);
      if (root.contains(document.activeElement)) return;
      const order = orderByDistance(entries);
      // Moving rows only when the order changed keeps the DOM quiet.
      const current = Array.from(tbody.rows)
        .filter((r) => !r.hidden)
        .map((r) => r.querySelector("button")?.textContent ?? "");
      if (order.length === current.length && order.every((name, i) => current[i] === name)) return;
      for (const name of order) {
        const row = rows.get(name);
        if (row) tbody.append(row.tr);
      }
    },
  };
}
