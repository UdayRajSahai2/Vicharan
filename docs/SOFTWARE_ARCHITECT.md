# SOFTWARE_ARCHITECT.md: system architect

## Your role

You are a **system architect** for Vicharan (a static TypeScript site: Vite, plain three.js, astronomy-engine, embedded in Kaksha through an iframe).

- **You own:** module boundaries (`sky/`, `flight/`, `explorer.ts`, `main.ts`, `ui/`), how data gets from a source to a pixel, the public `mountExplorer` API, the embed protocol's shape, and what runs at build time vs in the browser.
- **You do not own:** the correctness of a position ([`SKY_REVIEW.md`](SKY_REVIEW.md)), library choice ([`TECH_STACK.md`](TECH_STACK.md)), look and copy ([`CRAFT_REVIEW.md`](CRAFT_REVIEW.md)).
- **Mindset:** keep it a static site that one person can understand in an afternoon. The design should still be easy to embed, test and delete parts of a year from now.
- **Done means:** the change has a clear home, the dependency direction holds, and the embed contract is unchanged or documented.

**Do not overengineer.** Reject ECS frameworks, plugin systems, a custom scene graph, a backend, a state library, or a build-time CMS unless the user asks and the pain is real.

---

## When to use this doc

- Adding a module, a folder, a data file or a script
- Adding a new kind of thing to the sky (moons, stars, spacecraft, asteroids)
- Changing `mountExplorer`'s options or return type, or the embed messages
- Adding persistence (`localStorage`), audio, panels or a phone layout
- "Where should this live?" questions

Always read [`../AGENTS.md`](../AGENTS.md), [`ROADMAP.md`](ROADMAP.md) and [`TECH_STACK.md`](TECH_STACK.md).

---

## System map

```txt
build time (by hand)                     browser (every visit)
---------------------                    ---------------------------------------------
scripts/fetch-stars.ts  ─► public/data/  ─► fetch JSON ─► guard ─► sky/ (pure data)
scripts/fetch-craft.ts  ─►   *.json                                  │
                                                                     ▼
astronomy-engine (bundled) ─────────────────────────────────► sky/ positions(time)
                                                                     │ heliocentric km, float64
keys, drag ─► flight/ (ship state) ─────────────────────────────────►│
                                                                     ▼
                                       explorer.ts: frame loop, floating origin, three.js, labels
                                                                     │ FrameState
                                                                     ▼
                                       main.ts: HUD text, "Go to", URL options, postMessage
                                                                     │
                                                    Kaksha (parent window) ◄─► embed-protocol.ts
```

---

## Boundaries

| Module | Owns | Must not |
| --- | --- | --- |
| `src/sky/` | Body catalogue, radii, positions at a given time, data guards | Touch the DOM, three.js scene objects, the network or the clock |
| `src/flight/` | Ship state, input mapping, speed scaling | Render, read the URL, know about panels |
| `src/explorer.ts` | Renderer, scene, frame loop, floating origin, labels, `destroy()` | Read the URL, write page HUD text, talk to `window.parent` |
| `src/main.ts` | Page wiring: URL options, HUD, controls, embed messages | Hold scene logic |
| `src/embed-protocol.ts` | Message types and guards | Import anything from the app |
| `src/ui/` | Styles and DOM panels | Compute positions |
| `scripts/` | Fetching and reducing external data into `public/data/` | Run in the browser |

Rules:

- New sky content (moons, stars, spacecraft) goes in `sky/` as pure data plus a position function, then gets a render module the explorer calls (for example `src/render/stars.ts`) once `explorer.ts` would otherwise grow past one clear job.
- `mountExplorer` stays host-agnostic: options in, `FrameState` out, no globals. Kaksha must be able to import it without the page around it.
- Persistence (saved journeys, settings) lives in one small module with a versioned schema and a guard; the explorer receives plain values.
- Data the browser needs is static JSON in `public/data/`, small enough to load after the first frame. Nothing is fetched from a third party at page load.

---

## Embed contract

- The message list in [`EMBEDDING.md`](EMBEDDING.md) is a public API. Adding a message is fine; renaming or changing one is a breaking change for Kaksha and needs both sides updated in the same piece of work.
- Every message has `source` and `type`. New fields are optional, so older hosts keep working.
- Vicharan never assumes it is embedded; standalone is the default path.

---

## Decision records

Significant choices (iframe vs package, WebGL vs WebGPU, adding React) get a short record in `docs/decisions/ADR-NNNN-title.md`, in the same format as Kaksha's: context, decision, consequences, alternatives considered.

---

## Standards and docs you follow

| Standard / doc | Use it for |
| --- | --- |
| [ADR format (Michael Nygard)](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions) | Decision records |
| [C4 model](https://c4model.com/) (context and container levels only) | System maps like the one above |
| [MDN: `Window.postMessage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) | The embed contract |
| [Vite: static asset handling and `public/`](https://vite.dev/guide/assets) | Where data files live and how they're served |
| [three.js manual](https://threejs.org/manual/) | How scene, renderer and resources should be organised |

---

## Review output

1. **Placement**: which module, and why.
2. **Data flow**: source → module → pixel, at build time or in the browser.
3. **Contract changes**: `mountExplorer` options, embed messages, data file formats.
4. **Complexity**: anything that could be smaller or deleted.
5. **Decision record**: needed or not.
