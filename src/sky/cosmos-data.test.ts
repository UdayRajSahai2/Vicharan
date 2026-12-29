import { describe, expect, it } from "vitest";
import data from "../../public/data/cosmos/cosmos.json";
import { isCosmosData } from "./cosmos-data";

describe("isCosmosData", () => {
  it("accepts the published file", () => {
    expect(isCosmosData(data)).toBe(true);
  });
  it("rejects anything else, and picture names that could lead elsewhere", () => {
    expect(isCosmosData(null)).toBe(false);
    expect(isCosmosData({ ...data, format: "other" })).toBe(false);
    expect(isCosmosData({ ...data, stars: { count: -1 } })).toBe(false);
    expect(isCosmosData({ ...data, galaxies: [] })).toBe(false);
    expect(isCosmosData({ ...data, ground: [{ ...data.ground[0], file: "../../elsewhere.jpg" }] })).toBe(false);
  });
});
