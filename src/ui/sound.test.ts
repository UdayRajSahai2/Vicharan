import { describe, expect, it } from "vitest";
import { BODIES } from "../sky/bodies";
import { bodyNoteHz, noteHz } from "./sound";

describe("noteHz", () => {
  it("is a whole number of octaves above the real frequency", () => {
    const year = 365.256 * 86_400;
    const octaves = Math.log2(noteHz(year) * year);
    expect(octaves).toBeCloseTo(Math.round(octaves), 9);
  });
  it("lands every world in the same low octave", () => {
    for (const b of BODIES) {
      const hz = bodyNoteHz(b.name);
      expect(hz, b.name).toBeGreaterThanOrEqual(82);
      expect(hz, b.name).toBeLessThan(164.0001);
    }
  });
});
