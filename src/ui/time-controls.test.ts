import { describe, expect, it } from "vitest";
import { toIst } from "./format";
import { parseIstInput } from "./time-controls";

describe("parseIstInput", () => {
  it("reads the box as Indian Standard Time, 5:30 ahead of UTC, with or without seconds", () => {
    expect(parseIstInput("2026-12-06T18:30")?.toISOString()).toBe("2026-12-06T13:00:00.000Z");
    expect(parseIstInput("2026-12-06T18:30:15")?.toISOString()).toBe("2026-12-06T13:00:15.000Z");
  });
  it("refuses other text and times outside 1900–2100", () => {
    expect(parseIstInput("")).toBeNull();
    expect(parseIstInput("2026-12-06")).toBeNull();
    expect(parseIstInput("2026-13-06T00:00")).toBeNull();
    expect(parseIstInput("1899-12-31T23:59")).toBeNull();
    expect(parseIstInput("2101-01-01T05:30")).toBeNull();
  });
  it("round-trips with toIst", () => {
    const t = new Date("2031-03-20T09:41:07Z");
    expect(parseIstInput(toIst(t))?.getTime()).toBe(t.getTime());
  });
});
