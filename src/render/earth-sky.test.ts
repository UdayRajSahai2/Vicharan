import { describe, expect, it } from "vitest";
import { sunThroughAir, tablePlace } from "./earth-sky";

const R = 6371;

describe("sunlight through Earth's air", () => {
  it("overhead at sea level, keeps the share Beer's law gives for the published coefficients", () => {
    // exp(−(5.802e-3 × 8 + 8.396e-3 × 1.2)) for red, exp(−(33.1e-3 × 8 + 8.396e-3 × 1.2)) for blue.
    const [red, , blue] = sunThroughAir(R, 0, 1);
    expect(red).toBeCloseTo(0.945, 2);
    expect(blue).toBeCloseTo(0.7597, 2);
  });
  it("turns red at the horizon and leaves nearly everything at the top of the air", () => {
    const [red, green, blue] = sunThroughAir(R, 0, 0);
    expect(red).toBeGreaterThan(4 * green);
    expect(green).toBeGreaterThan(100 * blue);
    expect(sunThroughAir(R, 60, 0)[2]).toBeGreaterThan(0.98);
  });
  it("spreads the table from the horizon to overhead at every height", () => {
    expect(tablePlace(R, 0, 0).up).toBeCloseTo(0, 6);
    expect(tablePlace(R, 1, 0.5).heightKm).toBe(15);
    expect(tablePlace(R, 1, 0.5).up).toBeCloseTo(1, 12);
    // From 60 km up the ground's edge is 7.8° below level.
    expect((Math.asin(tablePlace(R, 0, 1).up) * 180) / Math.PI).toBeCloseTo(-7.8, 1);
  });
});
