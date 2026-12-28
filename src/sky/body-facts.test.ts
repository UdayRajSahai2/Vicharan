import { describe, expect, it } from "vitest";
import { BODY_FACTS } from "./body-facts";
import { BODIES } from "./bodies";

describe("BODY_FACTS", () => {
  it("has figures for every body, and only for bodies", () => {
    expect(Object.keys(BODY_FACTS).sort()).toEqual(BODIES.map((b) => b.name).sort());
  });
  it("gives an orbit to everything but the Sun", () => {
    for (const b of BODIES) expect(BODY_FACTS[b.name]?.orbitDays !== undefined).toBe(b.kind !== "star");
  });
});
