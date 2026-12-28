import { describe, expect, it } from "vitest";
import { isHostMessage } from "./embed-protocol";

describe("isHostMessage", () => {
  it("accepts each valid message from Kaksha", () => {
    expect(isHostMessage({ source: "kaksha", type: "setTime", iso: "2026-11-21T00:00:00Z" })).toBe(true);
    expect(isHostMessage({ source: "kaksha", type: "setRate", rate: 0 })).toBe(true);
    expect(isHostMessage({ source: "kaksha", type: "flyTo", name: "Mars" })).toBe(true);
  });

  it("rejects stray or malformed messages", () => {
    expect(isHostMessage(null)).toBe(false);
    expect(isHostMessage("setTime")).toBe(false);
    expect(isHostMessage({ source: "other", type: "flyTo", name: "Mars" })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "setTime", iso: "not a date" })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "setRate", rate: Number.NaN })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "setRate", rate: Number.POSITIVE_INFINITY })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "setRate", rate: 1e9 })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "setTime", iso: "+100000-01-01T00:00:00Z" })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "flyTo" })).toBe(false);
    expect(isHostMessage({ source: "kaksha", type: "unknown" })).toBe(false);
  });
});
