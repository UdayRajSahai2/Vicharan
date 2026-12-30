# Vicharan

**Vicharan** (विचरण, "roaming freely") is a fly-through of today's solar system in the browser. Planets, moons and spacecraft are placed where they really are at this moment, at their true size and distance. A guided journey runs from Earth to the centre of the Milky Way and back.

![Vicharan's opening view: the night side of Earth with city lights over East Asia, the Sun rising behind it and the Milky Way beyond](docs/images/opening.png)

It is a static site: no server, no accounts and no tracking. The priorities are fixed in this order: **true first, smooth second, beautiful third**.

**Contents:** [What you can do](#what-you-can-do) · [Quick start](#quick-start) · [Controls](#controls) · [Architecture](#architecture) · [Accuracy](#accuracy) · [Data pipeline](#data-pipeline) · [Quality](#quality) · [Deployment](#deployment) · [Documentation](#documentation) · [Credits and licences](#credits-and-licences)

## What you can do

- **Take the journey.** Nine stops: Earth, the Moon, the Sun, Jupiter, Saturn, Neptune, Voyager 1, the Milky Way, and home.
- **See how big it all is.** "How big?" pulls back without a cut from a car park at the Grand Canyon to the oldest light there is, through real photographs, stars and galaxies.
- **Visit worlds.** The Sun, the planets, Pluto and every major moon, plus 347 small outer moons you can switch on at the giant planets.
- **Find spacecraft.** 14 deep-space craft, including the Voyagers, New Horizons and James Webb, and the ISS, Hubble and Tiangong around Earth.
- **Read about 805 missions.** Past, current and planned, each with a short note on what it was for.
- **Watch events, past and future.** Eclipses, transits, phases of the Moon, seasons, planets side by side, the shadows of Jupiter's moons and more, from space or as seen from Earth through a telescope. Set any date and the page names what happens in the sky that day.
- **Look at the stars.** 8,920 naked-eye stars coloured by spectral class, and the 88 constellations.
- **Move time.** Run the clock from real time to 11.6 days per second, or set any date from 1900 to 2100.

## Quick start

You need [Node.js](https://nodejs.org/) 24 (see [.nvmrc](.nvmrc)), [pnpm](https://pnpm.io/) 12 and a browser with WebGL 2.

```bash
git clone https://github.com/UdayRajSahai2/Vicharan.git
cd Vicharan
pnpm install
pnpm dev
```

Open http://localhost:5180. All the data is in the repository, so nothing else needs downloading.

| Command | What it does |
|---|---|
| `pnpm dev` | Development server on port 5180 |
| `pnpm check` | Type check, tests and build: the gate for every change |
| `pnpm test` | Unit tests only |
| `pnpm build` | Type check and static build into `dist/` |
| `pnpm preview` | Serve the build on port 5180 |

### URL options

| Option | Effect |
|---|---|
| `?focus=Mars` | Start at a world or spacecraft (`?focus=Voyager%201`) |
| `?t=2027-08-02T10:00:00Z` | Start at a UTC time, from 1900 to 2100 |
| `?embed=1` | Hide the page's own controls, for use in an iframe |

## Controls

| Do this | To |
|---|---|
| Drag, or arrow keys | Circle the world you are at |
| Scroll, pinch, <kbd>+</kbd> <kbd>−</kbd>, or the buttons | Move closer or farther |
| Click or tap a world, spacecraft or bright star | Go there, or read about it |
| <kbd>W</kbd> <kbd>S</kbd> | Fly freely: throttle up and down |
| <kbd>A</kbd> <kbd>D</kbd>, <kbd>Q</kbd> <kbd>E</kbd>, <kbd>B</kbd> | Turn, roll, brake |
| <kbd>Esc</kbd> | Close whatever is open |

## Architecture

TypeScript (strict), [three.js](https://threejs.org/) for rendering, [astronomy-engine](https://github.com/cosinekitty/astronomy) for positions, and [Vite](https://vite.dev/) for the build. Those two libraries are the only runtime dependencies; the interface is plain DOM and CSS.

```mermaid
flowchart LR
  sources["NASA/JPL, HYG, USGS,<br/>CelesTrak, Wikipedia"] -->|"scripts/, run by hand<br/>or at deploy"| data["public/data/"]

  subgraph browser["In the browser"]
    main["main.ts<br/>page, URL, data loading"]
    explorer["explorer.ts<br/>scene, camera, frame loop"]
    sky["sky/<br/>where things are"]
    flight["flight/<br/>how the ship moves"]
    render["render/<br/>how things look"]
    ui["ui/<br/>panels, cards, clock"]
  end

  data -->|"checked on load"| main
  main --> explorer
  main --> ui
  explorer --> sky
  explorer --> flight
  explorer --> render
  host["Host page (Kaksha)"] <-->|postMessage| main
```

| Path | Responsibility |
|---|---|
| [`src/sky/`](src/sky) | Positions, rotation, orbits and catalogues. Pure functions of time: no DOM, network or clock |
| [`src/flight/`](src/flight) | Free flight, trips and circling |
| [`src/render/`](src/render) | three.js materials and models: sunlight, shadows, air, rings, stars, spacecraft |
| [`src/ui/`](src/ui) | Panels, cards, the journey, the clock and sound |
| [`src/explorer.ts`](src/explorer.ts) | `mountExplorer()`: owns the scene and the frame loop, and does no network requests |
| [`src/main.ts`](src/main.ts) | Page wiring: URL options, data loading and embed messages |
| [`scripts/`](scripts) | Data scripts, never run in the browser |

### Key design decisions

- **Floating origin.** Graphics cards work in 32-bit floats, far too coarse for billions of kilometres. Positions stay in 64-bit kilometres on the CPU, and each frame is drawn relative to the ship at 0, 0, 0.
- **Logarithmic depth buffer.** A spacecraft a few metres wide and Neptune, 4.5 billion km away, can be drawn in the same frame.
- **One reference frame.** Everything is heliocentric J2000 ecliptic, in km, and time is UTC in the code and in links. The page shows and reads Indian Standard Time. Units are part of the names (`radiusKm`, `simMs`).
- **Data is fetched ahead of time.** Scripts write static files that ship with the site, so a visit depends on no third-party service.
- **External input is checked.** Data files, URL options and messages from other pages go through hand-written guards. A bad file loses one feature, not the page.
- **Work happens off the frame.** Textures decode in the background and materials compile before they are swapped in. If frames still run slow, sharpness drops in steps, to 60% at the lowest.

The rules behind these are in [docs/SOFTWARE_ARCHITECT.md](docs/SOFTWARE_ARCHITECT.md), and hosting is covered by [ADR-0001](docs/decisions/ADR-0001-github-pages.md).

### Embedding

Vicharan is also designed to run in an iframe as the Beyond Earth view of Kaksha, a sister project that tracks satellites around Earth. A host can set the time, its speed and the destination. Only origins listed in `VITE_ALLOWED_PARENTS` are obeyed. The protocol is in [docs/EMBEDDING.md](docs/EMBEDDING.md).

## Accuracy

Positions are tested against [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/):

| What | Largest error found | Compared over |
|---|---|---|
| Planets and Pluto, seen from the Sun | 16 arcseconds (Neptune) | Two dates in 2026 |
| Moon, from Earth | 13 km | Two dates in 2026 |
| Titan | 957 km, 0.08% of its orbit | 2000 to 2050 |
| Charon | 1 km | 2000 to 2050 |
| ISS and Hubble | 15 km, with fresh orbit data | Two days |
| Eclipse times, against NASA's catalogues | 15 seconds | Every eclipse from 2001 to 2100 |

Some things are deliberately not real:

- Flight ignores physics and is far faster than light.
- Sunlight is equally bright at every distance.
- Clouds and storms are fixed pictures.
- Star colours are computed, then deepened so the classes can be told apart.
- The small outer moons are approximate, within 10% of their orbit's size.

[docs/known-limits.md](docs/known-limits.md) lists every approximation and stylisation.

## Data pipeline

Each dataset has a script (`pnpm data:<name>`) that writes to `public/data/`. Downloads are cached in `scripts/.cache/`, which is not committed. The full list of commands is in [AGENTS.md](AGENTS.md#commands).

- **Space station orbits** go stale within days. `pnpm data:stations` refreshes them, and so does every deploy, once a day at least.
- **Spacecraft paths** need `VICHARAN_CONTACT` set to an email or URL, because JPL's fair-use policy asks for one.

Sources, licences and check dates are in [docs/data-sources.md](docs/data-sources.md).

## Quality

- **Tests** run on [Vitest](https://vitest.dev/) and cover positions, rotation, eclipses, flight, data guards and formatting. Reference data is committed, so tests never use the network.
- **Performance** aims for 60 fps on a GTX 1050 laptop, and never below 30. This has not been measured on that machine yet.
- **Accessibility** is designed to align with WCAG 2.2 AA: keyboard control, reduced motion, and a text version when WebGL is missing. It has not been tested with a screen reader yet.
- **Security:** the build ships a Content Security Policy that allows only its own origin.

## Deployment

Every push to `main`, and a daily schedule, runs [deploy.yml](.github/workflows/deploy.yml), which refreshes the station orbits, runs `pnpm check` and publishes `dist/` to GitHub Pages. A failed check stops the deploy.

To set it up once:

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. Set a custom domain there. The build expects to be served from the root of a domain, not from `/Vicharan/`.
3. To allow embedding, add the repository variable `VITE_ALLOWED_PARENTS` with a comma-separated list of origins.

## Documentation

| Read | For |
|---|---|
| [AGENTS.md](AGENTS.md) | Project rules, commands and the definition of done |
| [docs/README.md](docs/README.md) | Index of all the guides |
| [docs/ROADMAP.md](docs/ROADMAP.md) | What is built and what comes next |
| [docs/SKY_REVIEW.md](docs/SKY_REVIEW.md) | Checks for anything that changes a position, size or time |
| [docs/QC.md](docs/QC.md) | Manual test checklist |

To contribute, read [AGENTS.md](AGENTS.md) first, keep the change small, cite the source of every physical constant, and make sure `pnpm check` passes.

## Credits and licences

- **Positions:** [astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT) and [NASA/JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)
- **Stars:** [HYG Database](https://github.com/astronexus/HYG-Database) v4.1 (CC BY-SA 4.0)
- **Constellations:** [Stellarium](https://github.com/Stellarium/stellarium/tree/master/skycultures/modern) (CC BY-SA 4.0)
- **Maps of the Sun, planets and Moon:** [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0)
- **Maps of other moons and Pluto:** [USGS Astrogeology](https://astrogeology.usgs.gov/) and NASA/JPL-Caltech
- **Milky Way and Moon relief:** [NASA's Scientific Visualization Studio](https://svs.gsfc.nasa.gov/); Gaia DR2: ESA/Gaia/DPAC
- **Station orbits:** [CelesTrak](https://celestrak.org/)
- **Missions:** NASA Space Science Data Coordinated Archive and Wikipedia (CC BY-SA 4.0)
- **Typeface:** [Anek](https://github.com/EkType/Anek) by Ek Type (SIL OFL 1.1)

The data files keep their own licences, listed in [docs/data-sources.md](docs/data-sources.md). No licence has been chosen for the source code yet, so all rights are reserved. Vicharan is not affiliated with or endorsed by NASA, ESA or JPL.

Made with love by Uday Raj Sahai.
