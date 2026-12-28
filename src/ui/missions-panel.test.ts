import { describe, expect, it } from "vitest";
import raw from "../../public/data/missions.json";
import { isMissionData } from "../sky/missions-data";
import { filterMissions } from "./missions-panel";

describe("missions", () => {
  const data: unknown = raw;
  if (!isMissionData(data)) throw new Error("missions.json failed validation");
  const { missions } = data;

  it("lists them oldest first, then the planned ones", () => {
    const all = filterMissions(missions, { place: "all", status: "all" });
    expect(all).toHaveLength(missions.length);
    expect(all[0]!.name).toBe("Sputnik 1");
    expect(all.at(-1)!.status).toBe("planned");
  });
  it("filters by place and by status", () => {
    const names = filterMissions(missions, { place: "saturn", status: "ended" }).map((m) => m.name);
    expect(names).toContain("Pioneer 11");
    expect(names.some((n) => n.startsWith("Cassini"))).toBe(true);
    expect(names).not.toContain("Voyager 1");
  });
  it("has every crewed landing on the Moon", () => {
    const moon = filterMissions(missions, { place: "moon", status: "ended" }).map((m) => m.name);
    for (const n of [11, 12, 14, 15, 16, 17]) expect(moon).toContain(`Apollo ${n}`);
  });
  it("says of every mission what it was for, and who flew or sent it", () => {
    // "Lander. Lost at launch." isn't a description: the shortest real one is longer.
    expect(missions.filter((m) => m.note.length < 30).map((m) => m.name)).toEqual([]);
    expect(missions.filter((m) => !m.crew && !m.by).map((m) => m.name)).toEqual([]);
    const { note: _, ...without } = missions[0]!;
    expect(isMissionData({ ...data, missions: [without] })).toBe(false);
  });
});
