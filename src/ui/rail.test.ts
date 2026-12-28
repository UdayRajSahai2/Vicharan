import { describe, expect, it } from "vitest";
import { AU_KM } from "../sky/bodies";
import { railFraction } from "./rail";

describe("railFraction", () => {
  it("runs from the Sun to Pluto and stays on the line beyond both ends", () => {
    expect(railFraction(1)).toBe(0);
    expect(railFraction(39.24 * AU_KM)).toBeCloseTo(1, 2);
    expect(railFraction(170 * AU_KM)).toBe(1);
  });
  it("gives equal ratios of distance equal steps", () => {
    const step = (a: number, b: number) => railFraction(b * AU_KM) - railFraction(a * AU_KM);
    expect(step(1, 2)).toBeCloseTo(step(10, 20), 12);
  });
});
