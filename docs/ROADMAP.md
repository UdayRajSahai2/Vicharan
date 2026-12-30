# Roadmap

## M0: Skeleton (done)
- Sun and 8 planets at the current time (astronomy-engine), true radii, J2000 ecliptic.
- Floating origin with a logarithmic depth buffer, so the whole solar system draws in one scene.
- Keyboard and drag flight; speed scales with distance; the ship rides along with the nearest body.
- Jump to a body; HUD showing time, nearest body, distance from the Sun and speed.
- Embed protocol (`postMessage`) ready for Kaksha.

## M1: Real sky (built; awaiting the manual QC pass and frame-rate measurement)
- **Stars:** `pnpm data:stars` reduces HYG v4.1 to 8,920 stars (magnitude ≤ 6.5) in `public/data/stars.json`, credited in the page footer. Points coloured by spectral class, with a "Star colours" legend.
- **Moons:** the Moon (`HelioVector(Body.Moon)`) and the Galilean moons (`JupiterMoons`), checked against JPL Horizons in `src/sky/bodies.test.ts`.
- Orbit lines for the planets: one period of each real path, starting at the planet.
- The ship stops at a body's surface instead of flying through it.
- Also: Vitest added (`pnpm test`, `pnpm check`); per-explorer key state; no per-body allocation in the frame loop.

## M2: Looks good (weeks 2 to 3)
- Planet textures at 1k to 2k. Record the source and licence of each in `docs/data-sources.md`.
  - Earth started early at the user's request (2026-12-06): day map, night lights on the night side, a cloud layer and shiny oceans, with Earth's real rotation and tilt.
  - Sun, Mercury, Venus, Moon, Mars, Jupiter, Saturn (with rings), Uranus and Neptune maps with real rotation and tilt, also 2026-12-06 at the user's request. Galilean moons still plain.
- **Milky Way** behind the stars, from NASA SVS Deep Star Maps 2020 (Gaia DR2, Tycho-2, Hipparcos-2), added 2026-12-06 at the user's request: `pnpm data:milky-way`.
- Sun glow (a sprite, not bloom), an atmosphere rim on Earth, Venus and Mars (a cheap shader). Built 2026-12-06.
- **Click to open** (added 2026-12-06 at the user's request): click or tap a body or its label to go there and open a card with live distances and light time, plus NASA fact-sheet figures; named stars too, with a "Look at" list. Built 2026-12-06.
- **Constellations** (added 2026-12-06 at the user's request): the 88 IAU figures and names from Stellarium, off by default; star cards name their constellation. Built 2026-12-06.
- **Time controls** (added 2026-12-06 at the user's request): play, pause, rate from ×1 to ×1,000,000, and a date box (1900–2100; UTC until 2026-12-29, then Indian Standard Time at the user's request); reuses `setTime` and `setRate`. Hidden in the Kaksha embed, which drives time itself. Built 2026-12-06.
- Label decluttering: hide labels that overlap, and fade them by distance. Built 2026-12-06: the nearest body's label wins, then the Sun and planets, then moons; a moon's label fades as it closes on its planet's on screen.
- A panel listing nearby bodies with distances (name to be our own; not "In your vicinity"). It is also the text alternative to the scene that ACCESSIBILITY.md requires. Built 2026-12-06 as "Distances": a table of every body, nearest first, with distance from the ship and from the Sun; each name goes there. Open by default on wide screens, closed on phones, hidden in the Kaksha embed.
- No WebGL (a QC.md requirement): the page explains why and still shows the table, measured from Earth. Built 2026-12-14.

## M3: Vehicles (built 2026-12-06; awaiting the manual QC pass and frame-rate measurement)
- Deep-space spacecraft: reuse Kaksha's Horizons fetch, or a Vicharan script into `public/data/spacecraft/*.json`, interpolated with cubic Hermite as Kaksha does.
  - Built as `pnpm data:spacecraft` (asks Horizons with `VICHARAN_CONTACT`, or `--from-kaksha` reuses Kaksha's cached responses) into one file, `public/data/spacecraft.json`: 14 spacecraft (Kaksha's list less Mars Reconnaissance Orbiter). Click a marker, or its name in Distances, for a card with live distances, speed, light time, and the estimated interpolation error.
- Show each path solid up to the fetch time and dashed after it, matching Kaksha's convention. Built.
- Flying to a spacecraft and staying with it: built 2026-12-28 (M5).

## M5: The journey (built 2026-12-28 at the user's request: "complete whatever is incomplete")
This brought several "Later" items forward. Still to do by hand: the QC pass on the target laptop (GTX 1050), a screen-reader pass and a real phone.
- **Opening and journey:** a sunrise over Earth, then nine stops from home to the galactic centre and back, one real fact and one live figure each; the visitor sets the pace.
- **New look and layout:** the solar system as a line to travel along, one card per world with a short story, the Anek typeface.
- **Light:** eclipses and shadows, computed air on Earth, ring scattering, relief on the Moon, edge darkening on the Sun, flattened giants.
- **Moments:** the next eclipses, season and Io shadow pass, each with a "Watch" button. Replaced by Events in M8.
- **Pluto**, and real maps and rotation for the Galilean moons.
- **Travel:** eased trips to worlds and spacecraft, circling, zoom by wheel, pinch, keys or buttons (so it works by touch).
- **Links to a view:** `?focus=` and `?t=` open a world and a time. The "Copy link" button was removed on 2026-12-28 at the user's request.
- **Optional sound**, off until asked for.
- A Content-Security-Policy in the built page.

## M6: Every moon, every mission (built 2026-12-28 at the user's request)
Still to do by hand: as for M5, a real phone, a screen reader and the target laptop.
- **All the moons:** 26 more to visit, Titan and Charon among them, and "Show all its moons" for the hundreds of small ones.
- **Stations and telescopes:** the ISS, Hubble, Tiangong and Webb at their true size and place. This changes an earlier rule that craft around Earth belong to Kaksha: only these three are here, and ordinary satellites stay in Kaksha.
- **Missions:** past, present and planned, by place and status.
- **Logo**, icons and a web app manifest.
- **Phones:** one menu, a card that leaves room for the world, layouts for both orientations, lower sharpness instead of stutter.

## M7: How big? (built 2026-12-29 at the user's request)
Still to do by hand: as for M5, a real phone, a screen reader and the target laptop.
- **One pull-back, 130 seconds:** from a car park at the Grand Canyon, past Earth, the planets, the stars, the Milky Way and the mapped galaxies, to the oldest light. Thirteen stops, from 200 metres across to 900 billion light-years.
- **The visitor is in charge:** play, pause, Next, a slider, wheel and pinch, Leave at any moment. With reduced motion it waits and jumps from stop to stop.
- Its 4.8 MB of data loads only when it is opened. Hidden in the Kaksha embed.

## M8: Events (built 2026-12-30 at the user's request)
Still to do by hand: as for M5, a real phone, a screen reader and the target laptop.
- **Events, past and future,** for every world shown: eclipses, transits, phases and distance of the Moon, seasons, oppositions, conjunctions, widest angles from the Sun, planets side by side, and the shadows and eclipses of other planets' moons. This replaces Moments.
- **Two ways to watch:** from space, with a line between the worlds that line up, or from Earth through a telescope.
- **On the day shown:** whatever date the clock is set to, the page names what happens in the sky that day.
- Hidden in the Kaksha embed.

## M4: Embed (week 5)
- Kaksha `/solar` loads Vicharan in an iframe and syncs time ([EMBEDDING.md](EMBEDDING.md)).
- Deploy Vicharan as a static site: GitHub Pages at `vicharan.udaybuilds.com` ([ADR-0001](decisions/ADR-0001-github-pages.md)). Workflow written 2026-12-16 (`.github/workflows/deploy.yml`); waiting for the repository, the domain settings and the first deploy.
- **Speed for many visitors** (added 2026-12-06): drop unused files from `public/`; GPU-compressed textures (KTX2; the encoder needs approval); load a body's maps when the ship comes near; long cache lifetimes on fingerprinted files (not possible on GitHub Pages, which caches for 10 minutes: ADR-0001); a scheduled daily build for live clouds and the live Sun instead of fetching per visitor.
  - Built 2026-12-14: a body's maps (Earth's four, Saturn's with its rings) are fetched the first time its disc is 1 px across on screen. A visit starting at Earth fetches the Sun's, Earth's and the Moon's, and skips 2.9 MB of planet maps until the ship gets near.

## Later
- **Daily real clouds** from NASA GIBS (VIIRS true colour), fetched by a scheduled script before each deploy and dated in the HUD; the fixed cloud map when `?t=` is far from that day.
  - Trial built 2026-12-06 at the user's request: `pnpm data:live-clouds`, viewed with `?clouds=live`. Still to decide: whether it ships, the schedule and host, filling the polar-night gap, and the twilight seam between passes.
- **Live Sun**: NASA SDO's latest picture of the Sun's surface (sunspots as they are today), wrapped onto the side facing Earth and dated in the HUD; the fixed map elsewhere and when `?t=` is far from the picture.
  - Trial built 2026-12-06 at the user's request: `pnpm data:live-sun`, viewed with `?sun=live`. Still to decide: whether it ships, the schedule and host (as for clouds), and whether to add a far-side estimate.
- Asteroids (a bright subset from the JPL Small-Body Database).
- Saved journeys (localStorage).
