import { describe, expect, it } from "vitest";
import { formatDays, formatHours, formatIst, formatIstDay, formatIstMonth, formatIstTime, formatKm, formatKmWithin, formatLasting, formatLightTime, formatPlace, formatSpan, formatSpeedWithin, formatWait, istDayStart } from "./format";

describe("format", () => {
  it("formats distances", () => {
    expect(formatKm(384_400)).toBe("384,400 km");
    expect(formatKm(54_600_000)).toBe("54.60 million km");
    expect(formatKm(149_597_870.7 * 19.2)).toBe("19.20 AU");
  });
  it("keeps only the digits an error leaves", () => {
    expect(formatKmWithin(384_400, 0.3)).toBe("384,400 km");
    expect(formatKmWithin(384_412, 40)).toBe("≈ 384,400 km");
    expect(formatKmWithin(54_612_345, 4_000)).toBe("54.61 million km");
    expect(formatKmWithin(54_612_345, 40_000)).toBe("≈ 54.6 million km");
    expect(formatKmWithin(149_597_870.7 * 5.3172, 600_000)).toBe("5.32 AU");
    expect(formatKmWithin(149_597_870.7 * 5.3172, 6_000_000)).toBe("≈ 5.3 AU");
    expect(formatSpeedWithin(17.04, 0.001)).toBe("17.0 km/s");
    expect(formatSpeedWithin(43.6, 8)).toBe("≈ 40 km/s");
  });
  it("formats periods", () => {
    expect(formatHours(23.9)).toBe("23.9 hours");
    expect(formatHours(-5_832.5)).toBe("243 days");
    expect(formatDays(687)).toBe("687 days");
    expect(formatDays(30_589)).toBe("83.7 years");
  });
  it("formats light time", () => {
    expect(formatLightTime(1.28)).toBe("1.28 seconds");
    expect(formatLightTime(499)).toBe("8 min 19 s");
    expect(formatLightTime(2.7 * 3600)).toBe("2 h 42 min");
  });
});

describe("formatLightTime rounding", () => {
  it("never shows 60 seconds", () => expect(formatLightTime(539.7)).toBe("9 min 0 s"));
});

describe("Indian Standard Time", () => {
  it("is 5:30 ahead of UTC, and carries the day, month and year over midnight", () => {
    const t = new Date("2026-12-31T18:30:00Z");
    expect(formatIst(t)).toBe("2027-01-01 00:00 IST");
    expect(formatIstDay(t)).toBe("1 January 2027");
    expect(formatIstTime(new Date("2026-12-28T22:50:00Z"))).toBe("04:20 IST");
  });
});

describe("formatWait", () => {
  it.each([
    [10 * 60_000, "within the hour"],
    [5.4 * 3_600_000, "in 5 hours"],
    [81.2 * 86_400_000, "in 81 days"],
    [2 * 365.25 * 86_400_000, "in 2.0 years"],
    [-10 * 60_000, "within the last hour"],
    [-30 * 3_600_000, "30 hours ago"],
    [-3 * 365.25 * 86_400_000, "3.0 years ago"],
  ])("%d ms", (ms, text) => expect(formatWait(ms)).toBe(text));
});

describe("spans, places and days", () => {
  it("formats a span to one unit", () => {
    expect(formatSpan(60_000)).toBe("1 minute");
    expect(formatSpan(89 * 60_000)).toBe("89 minutes");
    expect(formatSpan(5.4 * 3_600_000)).toBe("5 hours");
  });
  it("formats how long something lasts, to the minute", () => {
    expect(formatLasting(25 * 60_000)).toBe("25 minutes");
    expect(formatLasting(208.6 * 60_000)).toBe("3 h 29 min");
  });
  it("formats a place on Earth", () => {
    expect(formatPlace(25.5, 33.2, 0)).toBe("26° N, 33° E");
    expect(formatPlace(-12.34, -45.6)).toBe("12.3° S, 45.6° W");
  });
  it("starts the day in India at 18:30 UTC", () => {
    expect(istDayStart(new Date("2026-12-30T18:29:59Z")).toISOString()).toBe("2026-12-29T18:30:00.000Z");
    expect(istDayStart(new Date("2026-12-30T18:30:00Z")).toISOString()).toBe("2026-12-30T18:30:00.000Z");
    expect(istDayStart(new Date("1900-01-01T00:00:00Z")).toISOString()).toBe("1899-12-31T18:30:00.000Z");
    expect(formatIstMonth(new Date("2026-12-31T19:00:00Z"))).toBe("January 2027");
  });
});
