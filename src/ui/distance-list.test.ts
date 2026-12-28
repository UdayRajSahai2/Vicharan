import { describe, expect, it } from "vitest";
import { orderByDistance } from "./distance-list";

describe("orderByDistance", () => {
  it("puts the nearest body first and leaves the input alone", () => {
    const entries = [
      { name: "Sun", fromShipKm: 1.5e8, fromSunKm: null },
      { name: "Moon", fromShipKm: 4e5, fromSunKm: 1.5e8 },
      { name: "Earth", fromShipKm: 4e4, fromSunKm: 1.5e8 },
    ];
    expect(orderByDistance(entries)).toEqual(["Earth", "Moon", "Sun"]);
    expect(entries[0]!.name).toBe("Sun");
  });
});
