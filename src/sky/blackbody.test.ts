import { describe, expect, it } from "vitest";
import stars from "../../public/data/stars.json";
import { type CmfRow, blackbodyLinearSrgb, colourAt } from "./blackbody";

describe("blackbodyLinearSrgb", () => {
  // A flat, equal-energy observer: X = Y = Z for any spectrum, which is D65-ish white in sRGB
  // only up to the white-point difference, so just check the scaling and order of channels.
  const flat: CmfRow[] = Array.from({ length: 401 }, (_, i) => ({ nm: 380 + i, x: 1, y: 1, z: 1 }));
  it("scales so the brightest channel is 1", () => {
    const c = blackbodyLinearSrgb(5_000, flat);
    expect(Math.max(...c)).toBeCloseTo(1, 12);
  });
});

describe("the shipped star colour table (stars.json, built from the CIE 1931 table)", () => {
  const out: [number, number, number] = [0, 0, 0];
  it("is red-orange when cool, blue when hot, near white around 6,500 K", () => {
    const [r3, g3, b3] = colourAt(stars.colours, 3_000, out).slice();
    expect(r3).toBe(1);
    expect(b3).toBeLessThan(g3!);
    expect(b3).toBeLessThan(0.25);
    const [r20, , b20] = colourAt(stars.colours, 20_000, out).slice();
    expect(b20).toBe(1);
    expect(r20).toBeLessThan(0.5);
    // A 6,504 K blackbody is close to, not exactly, the D65 white point.
    for (const c of colourAt(stars.colours, 6_504, out)) expect(c).toBeGreaterThan(0.93);
  });
  it("gets bluer steadily as temperature rises", () => {
    let last = -Infinity;
    for (let t = 2_000; t <= 40_000; t *= 1.1) {
      const [r, , b] = colourAt(stars.colours, t, out);
      expect(b / r).toBeGreaterThan(last);
      last = b / r;
    }
  });
});
