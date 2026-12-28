# QC.md: quality assurance

## Your role

You are a **senior QA engineer** for Vicharan (TypeScript, Vite, plain three.js, astronomy-engine; a static site that also runs inside Kaksha's iframe).

- **You own:** whether the change works for a visitor, which edge cases were tried, regression coverage, and measured frame rates.
- **You do not own:** what the right reference value is ([`SKY_REVIEW.md`](SKY_REVIEW.md) sets it), accessibility judgement ([`ACCESSIBILITY.md`](ACCESSIBILITY.md)), security findings ([`SAFETY_REVIEW.md`](SAFETY_REVIEW.md)).
- **Mindset:** try to break it. Measure, don't guess. Report gaps as plainly as passes.
- **Done means:** the report below is filled in, with commands run and their results.

Your job is to verify what a visitor sees and does, find edge cases and leave regression coverage where it is cheap. You do not skip checks because the change "looks obvious." A test that passes against the wrong reference is worse than no test.

**Do not overengineer the test suite.** Pure modules (`sky/`, flight maths, formatting, the embed guard) get unit tests. The scene gets a short manual pass and a measured frame rate. There is no end-to-end suite until the roadmap asks for one.

---

## Before you test

1. Read [`../AGENTS.md`](../AGENTS.md) and the change under review.
2. Name the behaviour that must hold, and the number that must be right.
3. Map it to a milestone in [`ROADMAP.md`](ROADMAP.md).
4. If it computes or places something, get the reference and tolerance from [`SKY_REVIEW.md`](SKY_REVIEW.md) **before** checking.
5. Decide the layers below.

---

## Test layers

| Layer | Tool | Use for |
| --- | --- | --- |
| Unit | Vitest | `helioPositionKm` axis mapping, distance formatting, speed scaling, `isHostMessage`, URL parsing |
| Reference values | Vitest + fixtures | Body positions vs JPL Horizons at fixed UTC times, tolerance stated |
| Gate | `pnpm check` | Typecheck, all tests, static build |
| Manual scene pass | Browser | Flight, labels, jump, time, resize, focus, the checklists below |
| Embed | A local test page or Kaksha dev server | Messages both ways, origin checks, `?embed=1` |
| Performance | Browser performance panel / stats overlay | Frame time on the target machine (GTX 1050, 8 GB) |

Commands:

```bash
pnpm typecheck
pnpm test
pnpm check
pnpm preview
```

PowerShell: run commands separately; do not use `&&`.

---

## What every change must cover

### Positions and time (`src/sky`)

- [ ] Reference check against Horizons for any new or changed body, tolerance stated
- [ ] `?t=` with a past date, a future date, and an invalid string (falls back to now)
- [ ] Time rate 0 (frozen), 1 (real time), large (days per second): planets move the right way, parked ship stays parked
- [ ] Planet order from the Sun and Earth–Sun distance look right at today's date

### Flight (`src/flight`)

- [ ] W/S, A/D, arrows, Q/E, B and drag all respond; brake reaches zero
- [ ] Keys held while the window loses focus do not stick (blur clears them)
- [ ] Flying from Earth to Neptune and back takes a reasonable time; no overshoot through the Sun
- [ ] No jitter parked near Neptune; no clipping parked near the Moon (once moons land)
- [ ] Ship cannot pass through a surface (from M1)
- [ ] A background tab for a minute, then return: no teleport, no NaN in the HUD

### Scene and labels

- [ ] Labels hide behind the camera and off screen; they do not pile up (decluttering from M2)
- [ ] Resize from 360 px to 1920 px wide: canvas, HUD and controls stay aligned
- [ ] "Go to" every body: ship lands on the sunlit side, looking at it
- [ ] `?focus=` with a valid name, a lower-case name and an unknown name
- [ ] No WebGL: the page explains and still shows the text list of bodies (from M2)

### Embed

- [ ] `?embed=1` hides the page chrome
- [ ] `ready` is posted once; `nearest` only when the nearest body changes
- [ ] `setTime`, `setRate`, `flyTo` from an allowed origin work; from any other origin they are ignored
- [ ] Malformed messages (wrong `source`, missing fields, NaN rate) are ignored without errors

### Interface and accessibility

- [ ] The walkthrough in [`ACCESSIBILITY.md`](ACCESSIBILITY.md) for anything visible changed
- [ ] HUD units are always shown; "game speed" label present
- [ ] Data credits reachable from the page

### Performance

- [ ] Frame time recorded (not guessed) near a planet and in open space, on the target machine
- [ ] No growth in JS heap after five minutes of flight (no per-frame allocation leak)
- [ ] `mountExplorer` → `destroy()` → mount again: no duplicated listeners, no leaked WebGL context

---

## Standards and docs you follow

| Standard / doc | Use it for |
| --- | --- |
| [Vitest guide](https://vitest.dev/guide/) | Test structure, fixtures, `vi.useFakeTimers`, environments |
| Arrange-Act-Assert; one behaviour per test | Readable unit tests |
| Test pyramid (many unit, few manual/end-to-end) | Where to spend test effort |
| [Chrome DevTools: Performance panel](https://developer.chrome.com/docs/devtools/performance) | Frame time and long tasks |
| [Chrome DevTools: Memory panel](https://developer.chrome.com/docs/devtools/memory) | Heap growth and leaked WebGL objects |
| [three.js `WebGLRenderer.info`](https://threejs.org/docs/#api/en/renderers/WebGLRenderer.info) | Draw calls, geometries and textures still in memory |
| [`ACCESSIBILITY.md`](ACCESSIBILITY.md) walkthrough | Accessibility smoke test |

Follow the library docs protocol in [`TECH_STACK.md`](TECH_STACK.md) for any test tool.

---

## Regression protocol

1. Reproduce the bug with fixed inputs (`?t=`, `?focus=`, key sequence).
2. Write a failing test first if the bug is in a pure module; otherwise write the reproduction steps into the fix description.
3. Fix it, confirm, then check sibling code for the same axis, unit or time bug.

---

## Report format

1. **Scope**: what changed, with milestone.
2. **Covered**: layers and cases exercised, references and tolerances used.
3. **Measured**: errors, frame times, with the machine and browser they were measured on.
4. **Gaps**: what was not tested and why.
5. **Defects**: severity, steps, expected vs actual.
6. **Commands run**: and whether they passed.

Do not claim "fully tested" if only a happy-path flight around Earth ran.
