/** The Missions panel's data (public/data/missions.json, written by scripts/make-missions.ts). Pure. */
const PLACES = ["people", "moon", "mars", "venus", "mercury", "sun", "jupiter", "saturn", "outer", "beyond", "small", "telescopes", "stations", "earth"] as const;
export type Place = (typeof PLACES)[number];

const STATUSES = ["working", "ended", "lost", "planned"] as const;
export type MissionStatus = (typeof STATUSES)[number];

export interface Mission {
  name: string;
  /** Launch day, UTC, YYYY-MM-DD; absent for planned ones, which have `when`. */
  launched?: string;
  /** Planned launch, in words. */
  when?: string;
  /** Who sent it; absent for crewed flights, where `crew` says more. */
  by?: string;
  places: Place[];
  status: MissionStatus;
  crew?: string;
  /** What it was for, and what came of it. */
  note: string;
}

export interface MissionData {
  format: "vicharan-missions-1";
  /** The day the lists were last checked, YYYY-MM-DD. */
  asOf: string;
  missions: Mission[];
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isDay = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isText = (v: unknown, max: number) => typeof v === "string" && v.length <= max;

export function isMissionData(v: unknown): v is MissionData {
  return (
    isRecord(v) &&
    v.format === "vicharan-missions-1" &&
    isDay(v.asOf) &&
    Array.isArray(v.missions) &&
    v.missions.every(
      (m) =>
        isRecord(m) &&
        isText(m.name, 80) &&
        (m.status === "planned" ? isText(m.when, 40) : isDay(m.launched)) &&
        (STATUSES as readonly unknown[]).includes(m.status) &&
        Array.isArray(m.places) &&
        m.places.length > 0 &&
        m.places.every((p) => (PLACES as readonly unknown[]).includes(p)) &&
        (m.by === undefined || isText(m.by, 80)) &&
        (m.crew === undefined || isText(m.crew, 400)) &&
        isText(m.note, 200),
    )
  );
}
