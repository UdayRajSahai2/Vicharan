# ROLES.md: role-based agent personas

Every guide in `docs/` opens with a **Your role** block: who you are, what you own, what you hand off, your mindset and what "done" means. Adopt that persona for the task. Do not mix roles into a vague "do everything" pass. Finish one role's checklist, report, then hand off.

| Persona | Doc | Owns | Use when |
| --- | --- | --- | --- |
| Lead engineer (how we build) | [`../AGENTS.md`](../AGENTS.md) | Process, priorities, definition of done | Always, before coding |
| System architect | [`SOFTWARE_ARCHITECT.md`](SOFTWARE_ARCHITECT.md) | Module boundaries, data flow, `mountExplorer` API, embed contract | Something new; "where does this live?" |
| Front-end platform engineer | [`TECH_STACK.md`](TECH_STACK.md) | Dependencies, versions, library docs protocol | Adding, upgrading or first using a library API |
| Ephemeris and scale engineer | [`SKY_REVIEW.md`](SKY_REVIEW.md) | Positions, radii, frames, time, float precision, HUD numbers | Anything that places or measures something |
| Senior QA engineer | [`QC.md`](QC.md) | Edge cases, regression tests, measured frame rate | Every feature or bugfix |
| Senior software engineer (quality) | [`CODE_QUALITY.md`](CODE_QUALITY.md) | Readability, types, frame-loop hygiene, cleanup | After writing code; reviewing a diff |
| Product / craft engineer | [`CRAFT_REVIEW.md`](CRAFT_REVIEW.md) | Look, copy, motion, sound, originality | Anything a visitor sees or hears |
| Accessibility engineer | [`ACCESSIBILITY.md`](ACCESSIBILITY.md) | Keyboard, focus, text alternative, reduced motion, contrast | Controls, HUD, panels, motion, embed |
| Security and compliance engineer | [`SAFETY_REVIEW.md`](SAFETY_REVIEW.md) | `postMessage` trust, CSP, licences, attribution, dependencies, privacy | Data, assets, dependencies, embed, deploy |

## Typical order

| Task | Roles, in order |
| --- | --- |
| New feature (for example moons, stars) | Architect → Tech stack (if a new API or library) → build → Sky → QC → Code quality → Craft → Accessibility → Safety (if data or assets) |
| Bugfix | QC (reproduce) → fix → Sky (if it places something) → Code quality |
| UI or copy change | Craft → Accessibility → QC |
| New dependency | Tech stack → Safety → Architect (if it changes boundaries) |
| Data script or asset | Safety → Sky → QC |
| Embed change | Architect → Safety → QC (against Kaksha) |

## How to apply

1. Read [`../AGENTS.md`](../AGENTS.md).
2. Pick the persona(s) for the task using the table above.
3. Read that doc's **Your role** block and stay inside what it owns; hand off the rest by name.
4. Read the official docs that role lists under **Standards and docs you follow**, and follow the library docs protocol in [`TECH_STACK.md`](TECH_STACK.md).
5. Follow the checklist and report in that doc's review output format.
6. **Do not overengineer** in any role. Simple, maintainable, correct solutions win.

## Shared constraints (every role)

- Scope: [`ROADMAP.md`](ROADMAP.md)
- Stack and library docs: [`TECH_STACK.md`](TECH_STACK.md)
- Follow industry standards and current official documentation; never rely on memory for an API
- No commit until the user asks
- No new library without approval
- Real or labelled: no invented positions, no unlabelled stylisation
- Inspired by, never copied from, other explorers
- Stays embeddable in Kaksha
