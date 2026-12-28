# Agent review docs

These guides tell AI coding agents how to work on **Vicharan**. They sit next to the root [`AGENTS.md`](../AGENTS.md) and follow the same pattern as Kaksha's.

Every specialist doc is role-based. Each opens with a **Your role** block (who you are, what you own, what you hand off, mindset, what "done" means) and lists the **standards and official docs** that role follows. See [`ROLES.md`](ROLES.md) for the full persona map and hand-off order.

## Read order

| Doc | Role | When to read |
| --- | --- | --- |
| [`../AGENTS.md`](../AGENTS.md) | How to build in this repo | Always, before coding |
| [`ROLES.md`](ROLES.md) | Which persona to adopt, in what order | When choosing a review or design pass |
| [`SOFTWARE_ARCHITECT.md`](SOFTWARE_ARCHITECT.md) | System architect | Something new; "where does this live?"; embed contract |
| [`TECH_STACK.md`](TECH_STACK.md) | Front-end platform engineer | Before adding, upgrading or first using any library API |
| [`SKY_REVIEW.md`](SKY_REVIEW.md) | Ephemeris and scale engineer | Positions, radii, frames, time, floating origin, any number on screen |
| [`QC.md`](QC.md) | Senior QA engineer | Before finishing a feature or bugfix; when asked to test |
| [`CODE_QUALITY.md`](CODE_QUALITY.md) | Senior software engineer (quality) | After writing code; before claiming done |
| [`CRAFT_REVIEW.md`](CRAFT_REVIEW.md) | Product / craft engineer | HUD, panels, copy, colour, textures, motion, sound |
| [`ACCESSIBILITY.md`](ACCESSIBILITY.md) | Accessibility engineer | Controls, focus, text alternatives, reduced motion, mobile |
| [`SAFETY_REVIEW.md`](SAFETY_REVIEW.md) | Security and compliance engineer | Data scripts, assets, licences, dependencies, embed protocol, deploy |

Reference docs (content, not roles):

| Doc | Holds |
| --- | --- |
| [`ROADMAP.md`](ROADMAP.md) | Milestones M0 to M4 and Later; what is in scope now |
| [`EMBEDDING.md`](EMBEDDING.md) | Why an iframe, the `postMessage` protocol, the Kaksha side |
| [`known-limits.md`](known-limits.md) | What the models ignore and what is stylised; mirrored in the app's About panel |
| [`data-sources.md`](data-sources.md) | Every data source and asset, its licence, credit line and date last checked |

## Rule

Agents must not skip these docs because a task "looks small." One wrong axis swap puts every planet on the wrong side of the Sun, one `Float32Array` of absolute positions makes the ship shake near Neptune, and one copied texture or label breaks the project's originality rule.
