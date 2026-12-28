import { MAX_UTC_MS, MIN_UTC_MS } from "./ui/time-controls";

/**
 * Messages between a host page (Kaksha) and Vicharan running in an iframe.
 * Every message carries `source: "vicharan"` or `source: "kaksha"` so stray
 * postMessage traffic is ignored, and the receiver checks the sender's origin.
 */
export type HostToVicharan =
  | { source: "kaksha"; type: "setTime"; iso: string }
  | { source: "kaksha"; type: "setRate"; rate: number }
  | { source: "kaksha"; type: "flyTo"; name: string };

export type VicharanToHost =
  | { source: "vicharan"; type: "ready" }
  | { source: "vicharan"; type: "nearest"; name: string };

/** Fastest clock a host may set, simulated seconds per real second, forwards or back. */
const MAX_HOST_RATE = 1e7;

export function isHostMessage(data: unknown): data is HostToVicharan {
  if (typeof data !== "object" || data === null) return false;
  const d = data as Record<string, unknown>;
  if (d.source !== "kaksha") return false;
  if (d.type === "setTime") return typeof d.iso === "string" && inRange(Date.parse(d.iso));
  if (d.type === "setRate") return typeof d.rate === "number" && Math.abs(d.rate) <= MAX_HOST_RATE;
  if (d.type === "flyTo") return typeof d.name === "string";
  return false;
}

/** False for NaN too. */
function inRange(utcMs: number): boolean {
  return utcMs >= MIN_UTC_MS && utcMs <= MAX_UTC_MS;
}
