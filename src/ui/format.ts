import { AU_KM } from "../sky/bodies";

/** Distance for people: AU beyond 100 million km, millions of km beyond a million, else km. */
export function formatKm(km: number): string {
  if (km >= 1e8) return `${(km / AU_KM).toFixed(2)} AU`;
  if (km >= 1e6) return `${(km / 1e6).toFixed(2)} million km`;
  return `${Math.round(km).toLocaleString("en")} km`;
}

/**
 * Like formatKm, but keeps only the digits an error of `errorKm` leaves, marked "≈" when any were
 * dropped (as Kaksha shows its spacecraft).
 */
export function formatKmWithin(km: number, errorKm: number): string {
  const [unitKm, suffix, decimals] = km >= 1e8 ? [AU_KM, "AU", 2] : km >= 1e6 ? [1e6, "million km", 2] : [1, "km", 0];
  if (errorKm <= (unitKm * 10 ** -decimals) / 2) return formatKm(km);
  // The power of ten at or above the error is the finest digit kept.
  const stepKm = 10 ** Math.ceil(Math.log10(errorKm));
  if (unitKm === 1) return `≈ ${(Math.round(km / stepKm) * stepKm).toLocaleString("en")} km`;
  const d = Math.min(decimals, Math.max(0, -Math.ceil(Math.log10(stepKm / unitKm))));
  return `≈ ${(km / unitKm).toFixed(d)} ${suffix}`;
}

/** A speed in km/s to 0.1 km/s, or to the digits an error of `errorKmS` leaves, marked "≈". */
export function formatSpeedWithin(kmS: number, errorKmS: number): string {
  if (errorKmS <= 0.05) return `${kmS.toFixed(1)} km/s`;
  const step = 10 ** Math.ceil(Math.log10(errorKmS));
  return `≈ ${(Math.round(kmS / step) * step).toLocaleString("en")} km/s`;
}

/** A period given in hours: hours under two days, days under two years, else years (of 365.25 days). */
export function formatHours(hours: number): string {
  const h = Math.abs(hours);
  if (h < 48) return `${round(h)} hours`;
  return formatDays(h / 24);
}

export function formatDays(days: number): string {
  if (days < 730) return `${round(days)} days`;
  return `${round(days / 365.25)} years`;
}

/** A light travel time: seconds, then minutes and seconds, then hours and minutes. */
export function formatLightTime(seconds: number): string {
  if (seconds < 60) return `${seconds.toFixed(seconds < 10 ? 2 : 1)} seconds`;
  // Rounded to whole seconds first, so it never reads "8 min 60 s".
  const wholeS = Math.round(seconds);
  const totalMin = Math.floor(wholeS / 60);
  if (totalMin < 60) return `${totalMin} min ${wholeS % 60} s`;
  return `${Math.floor(totalMin / 60)} h ${totalMin % 60} min`;
}

/** How long until something, or since: "in 3 hours", "in 81 days", "2.0 years ago". */
export function formatWait(ms: number): string {
  if (Math.abs(ms) < 3_600_000) return ms < 0 ? "within the last hour" : "within the hour";
  return ms < 0 ? `${formatSpan(-ms)} ago` : `in ${formatSpan(ms)}`;
}

/** A length of time to one unit: "40 minutes", "3 hours", "81 days", "2.0 years". */
export function formatSpan(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 90) return minutes === 1 ? "1 minute" : `${minutes} minutes`;
  const hours = ms / 3_600_000;
  if (hours < 48) return `${Math.round(hours)} hours`;
  const days = hours / 24;
  return days < 730 ? `${Math.round(days)} days` : `${(days / 365.25).toFixed(1)} years`;
}

/** How long something lasts, to the minute: "25 minutes", "3 h 29 min". */
export function formatLasting(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  return minutes < 60 ? formatSpan(ms) : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

/** "12.3° N, 45.6° W", with `decimals` places. */
export function formatPlace(latDeg: number, lonDeg: number, decimals = 1): string {
  return `${Math.abs(latDeg).toFixed(decimals)}° ${latDeg < 0 ? "S" : "N"}, ${Math.abs(lonDeg).toFixed(decimals)}° ${lonDeg < 0 ? "W" : "E"}`;
}

/** Indian Standard Time is UTC + 5:30, with no summer time. Used for every date, though India kept other times before 1945. */
const IST_OFFSET_MS = 5.5 * 3_600_000;

/** An instant as Indian Standard Time, "YYYY-MM-DDTHH:MM:SS". */
export function toIst(t: Date): string {
  return new Date(t.getTime() + IST_OFFSET_MS).toISOString().slice(0, 19);
}

/** The instant of a toIst text; NaN if it isn't one. */
export function istToMs(text: string): number {
  return Date.parse(`${text}Z`) - IST_OFFSET_MS;
}

/** "2026-12-29 04:20 IST" */
export function formatIst(t: Date): string {
  return `${toIst(t).slice(0, 16).replace("T", " ")} IST`;
}

/** The day in India, "29 December 2026". */
export function formatIstDay(t: Date): string {
  return new Date(t.getTime() + IST_OFFSET_MS).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
}

/** The month in India, "December 2026". */
export function formatIstMonth(t: Date): string {
  return new Date(t.getTime() + IST_OFFSET_MS).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** When the day in India that `t` falls on began. */
export function istDayStart(t: Date): Date {
  return new Date(Math.floor((t.getTime() + IST_OFFSET_MS) / 86_400_000) * 86_400_000 - IST_OFFSET_MS);
}

/** The time of day in India, "04:20 IST". */
export function formatIstTime(t: Date): string {
  return `${toIst(t).slice(11, 16)} IST`;
}

/** Three significant figures at most, with thousands separators. */
function round(v: number): string {
  return Number(v.toPrecision(3)).toLocaleString("en");
}
