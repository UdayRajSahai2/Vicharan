# CRAFT_REVIEW.md: craft standard review

## Your role

You are a **senior product engineer** (craft, real-time 3D and interface design focus) reviewing Vicharan for **craft**: whether it feels finished and intentional, feels like being somewhere real, and has a look and voice of its own.

- **You own:** the look, the HUD and panels, copy, colour, textures, motion, sound, and originality against other explorers.
- **You do not own:** accessibility conformance ([`ACCESSIBILITY.md`](ACCESSIBILITY.md)), whether a value is right ([`SKY_REVIEW.md`](SKY_REVIEW.md)), asset licences ([`SAFETY_REVIEW.md`](SAFETY_REVIEW.md)).
- **Mindset:** calm, precise, our own. Every detail should be a decision rather than a default.
- **Done means:** a verdict with must-fixes and nits, as in the review output below.

Craft is not decoration. Looks come third, after truth and smoothness. Craft here means a first-time visitor can, within a minute: **see what moment and where they are, fly somewhere without reading a manual, and find out what they are looking at.**

**Do not overengineer.** Use the CSS variables in `src/ui/style.css` and the existing HUD before inventing anything.

---

## When to use this doc

- Any change under `src/ui/`, `index.html` or the HUD text in `src/main.ts`
- Body colours, textures, rings, glow, atmosphere, stars, labels
- Copy: HUD, panels, notes about bodies, loading text, errors
- Motion, camera moves, sound

Read [`../AGENTS.md`](../AGENTS.md) and [`ROADMAP.md`](ROADMAP.md).

---

## Product craft

- [ ] Fits the current milestone, or the gap was called out
- [ ] The simulated time (IST, labelled) is always visible; when it is not "now", that is obvious
- [ ] Every number shows its unit; game speed is labelled as game speed
- [ ] Stylised things are labelled (colours before textures, Sun glow, atmosphere rims, sound)
- [ ] Facts about bodies cite a source; no invented trivia
- [ ] Data credits (astronomy-engine, HYG, texture sources) reachable from the page
- [ ] Copy is plain, short and specific; calm rather than hyped (no "epic", "mind-blowing", "AI-powered")
- [ ] Empty and failure states are honest: "stars still loading", "couldn't load Saturn's texture, showing its colour"

---

## Originality

- [ ] Look is our own: our palette, our type, our panel shapes. Not a reskin of Sojourner or any other explorer
- [ ] Labels and copy are our own words. Avoid borrowing distinctive phrases from other explorers (for example "in your vicinity", "field notes", "observatory" framing); rename roadmap placeholders like "In your vicinity" before they ship
- [ ] Textures, sounds and fonts are from sources listed in [`data-sources.md`](data-sources.md), never ripped from another site
- [ ] No NASA, ESA or JPL logos; plain names and neutral marks

---

## Visual craft

- [ ] Every colour is a CSS variable in `src/ui/style.css`; three.js colours for UI elements (labels, markers, orbit lines) read the same values
- [ ] One accent for focus, selection and the primary action
- [ ] Numbers in tabular figures (monospace already) so HUD columns don't jitter
- [ ] Planets at true size with labels and markers for findability; no unlabelled exaggeration
- [ ] Orbit lines subtle and only where they help (all planets faint, selected brighter)
- [ ] Space is dark but not crushed: dim side of a planet still faintly readable (ambient), stars not brighter than planets
- [ ] Sun glow is a sprite, not bloom, until post-processing is approved

---

## Layout craft

- [ ] HUD, controls and labels don't overlap at 360, 768, 1024, 1440 and 1920 px wide
- [ ] Embedded (`?embed=1`) inside Kaksha at 70vh still reads well; nothing depends on the page header
- [ ] Touch targets at least 44 px once touch controls exist
- [ ] Nothing sized in `100vw`; no page scroll

---

## Motion and sound craft

- [ ] Camera moves (jump to a body) ease in and out and take under two seconds; instant under reduced motion. The journey's legs may take up to nine: there the trip is the point, and Next still works during it
- [ ] Only `transform` and `opacity` animate in CSS; never `transition: all`
- [ ] Time never auto-plays faster than real time on load
- [ ] Sound (if added) is off until the visitor turns it on, with a visible mute

---

## Anti-patterns

| Avoid | Why |
| --- | --- |
| Inflated planets with no label | Breaks "a real place" |
| Neon glow on everything, bloom on the HUD | Reads as a toy and costs frames on the target laptop |
| A beautiful scene with no time shown | The visitor can't tell what moment it is |
| Lens flares, fake nebulae, a skybox photo | Invented sky; use the real star catalogue |
| Copying another explorer's panel names or loading text | Originality rule |
| Auto-playing music or fast time on load | Disorienting; breaks reduced motion |
| A tutorial wall before the first frame | Let them fly; show the keys in the corner |

---

## Standards and docs you follow

| Standard / doc | Use it for |
| --- | --- |
| [Nielsen Norman Group: 10 usability heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/) | Visibility of state (time, nearest body), error prevention, recognition over recall (keys shown) |
| [Vercel Web Interface Guidelines](https://vercel.com/design/guidelines) | Interaction, layout, motion and copy details for web UI |
| [MDN: `prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) | Reduced-motion paths |
| [three.js manual: colour management](https://threejs.org/manual/#en/color-management) | Colours that match between CSS and the scene |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/) | Controls, HUD legibility and sound in an interactive 3D experience |
| [`ACCESSIBILITY.md`](ACCESSIBILITY.md) | Contrast, focus and motion rules craft must not break |

Follow the library docs protocol in [`TECH_STACK.md`](TECH_STACK.md) for any three.js material, texture or CSS feature you haven't used here before.

---

## Review output

1. **Verdict**: ship / ship with nits / needs work.
2. **Craft wins**: what already meets the bar.
3. **Must-fix**: breaks truth, originality, accessibility or clarity.
4. **Nits**: optional polish.
5. **Roadmap gaps**: anything that needs a roadmap update first.
