import { describe, expect, it } from "vitest";
import { parseUtcInput, toUtcInput } from "./time-controls";

describe("parseUtcInput", () => {
  it("reads the box as UTC, with or without seconds", () => {
    expect(parseUtcInput("2026-12-06T18:30")?.toISOString()).toBe("2026-12-06T18:30:00.000Z");
    expect(parseUtcInput("2026-12-06T18:30:15")?.toISOString()).toBe("2026-12-06T18:30:15.000Z");
  });
  it("refuses other text and times outside 1900–2100", () => {
    expect(parseUtcInput("")).toBeNull();
    expect(parseUtcInput("2026-12-06")).toBeNull();
    expect(parseUtcInput("2026-13-06T00:00")).toBeNull();
    expect(parseUtcInput("1899-12-31T23:59")).toBeNull();
    expect(parseUtcInput("2101-01-01T00:00")).toBeNull();
  });
  it("round-trips with toUtcInput", () => {
    const t = new Date("2031-03-20T09:41:07Z");
    expect(parseUtcInput(toUtcInput(t))?.getTime()).toBe(t.getTime());
  });
});
