/**
 * Downloads Solar System Scope's 2k maps for the Sun, planets, Moon and Saturn's rings into
 * public/data/, unmodified. Licence: CC BY 4.0 (https://www.solarsystemscope.com/textures/).
 * Earth's maps were added by hand earlier and are not fetched here.
 *
 * Run by hand (Node 24 runs TypeScript directly):
 *   node scripts/fetch-planet-textures.ts
 *
 * Polite: one request at a time, a pause between requests, eleven requests in total.
 * Skips files that already exist. Optional: set VICHARAN_CONTACT (an email or URL) for the User-Agent.
 */
import { existsSync, writeFileSync } from "node:fs";

const FILES = [
  "2k_sun.jpg",
  "2k_mercury.jpg",
  "2k_venus_atmosphere.jpg",
  "2k_moon.jpg",
  "2k_mars.jpg",
  "2k_jupiter.jpg",
  "2k_saturn.jpg",
  "2k_saturn_ring_alpha.png",
  "2k_uranus.jpg",
  "2k_neptune.jpg",
] as const;

const contact = process.env.VICHARAN_CONTACT;
const userAgent = contact ? `vicharan-data-script (${contact})` : "vicharan-data-script";

for (const name of FILES) {
  const dst = new URL(`../public/data/${name}`, import.meta.url);
  if (existsSync(dst)) {
    console.log(`${name}: already there`);
    continue;
  }
  const res = await fetch(`https://www.solarsystemscope.com/textures/download/${name}`, {
    headers: { "User-Agent": userAgent },
  });
  const type = res.headers.get("content-type") ?? "";
  if (!res.ok || !type.startsWith("image/")) throw new Error(`${name}: HTTP ${res.status}, ${type}`);
  const bytes = Buffer.from(await res.arrayBuffer());
  writeFileSync(dst, bytes);
  console.log(`${name}: ${Math.round(bytes.length / 1024)} KB`);
  await new Promise((r) => setTimeout(r, 1000));
}
