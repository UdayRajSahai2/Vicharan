import { describe, expect, it } from "vitest";
import data from "../../public/data/constellations.json";
import { isConstellationData, reduceStellariumFigures } from "./constellations";

describe("reduceStellariumFigures", () => {
  const index = {
    constellations: [
      { id: "CON modern Ori", lines: [[1, 2, 3]], common_name: { native: "Orion", english: "Orion", byname: "Hunter" } },
      { id: "CON modern Scl", lines: [[2, 3]], common_name: { native: "Sculptor", english: "Sculptor" } },
    ],
  };
  const pos = (hip: number): [number, number] | undefined => (hip <= 3 ? [hip, -hip] : undefined);

  it("turns HIP paths into J2000 segments, with names, sorted by name", () => {
    const out = reduceStellariumFigures(index, pos, "test");
    expect(out.constellations.map((c) => [c.abbr, c.name, c.meaning])).toEqual([
      ["Ori", "Orion", "Hunter"],
      ["Scl", "Sculptor", ""],
    ]);
    expect(out.constellations[0]?.segments).toEqual([1, -1, 2, -2, 2, -2, 3, -3]);
    expect(isConstellationData(out)).toBe(true);
  });

  it("refuses a line through an unknown star", () => {
    expect(() => reduceStellariumFigures({ constellations: [{ ...index.constellations[0], lines: [[1, 9]] }] }, pos, "t")).toThrow(/9/);
  });
});

describe("isConstellationData", () => {
  it("accepts the committed public/data/constellations.json, with all 88 constellations", () => {
    expect(isConstellationData(data)).toBe(true);
    expect(data.constellations).toHaveLength(88);
  });
  it("rejects malformed data", () => {
    const good = { format: "vicharan-constellations-1", source: "s", licence: "l", constellations: [{ abbr: "Ori", name: "Orion", meaning: "", segments: [1, 2, 3, 4] }] };
    expect(isConstellationData(good)).toBe(true);
    const c = good.constellations[0]!;
    expect(isConstellationData({ ...good, constellations: [{ ...c, segments: [1, 2, 3] }] })).toBe(false);
    expect(isConstellationData({ ...good, constellations: [{ ...c, segments: [25, 2, 3, 4] }] })).toBe(false);
    expect(isConstellationData({ ...good, constellations: [{ ...c, abbr: "<i>" }] })).toBe(false);
  });
});
