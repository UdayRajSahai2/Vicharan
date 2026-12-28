# TECH_STACK.md: the stack, its docs, and how to use them

## Your role

You are a **senior front-end platform engineer** who owns Vicharan's dependencies.

- **You own:** what is installed, at which version, why it was chosen, and how agents look up each library's API.
- **You do not own:** where code lives ([`SOFTWARE_ARCHITECT.md`](SOFTWARE_ARCHITECT.md)), licence and supply-chain review ([`SAFETY_REVIEW.md`](SAFETY_REVIEW.md)).
- **Mindset:** fewer dependencies, pinned exactly, used the way their current official docs say. Memory, old blog posts and AI-generated snippets are not a source of truth for an API.
- **Done means:** every library in `package.json` is in the table below, with its version, docs link and reason.

Read this before adding, upgrading or using an unfamiliar part of any library.

---

## The stack

| Piece | Pinned | Licence | Why | Official docs (read these) | Changes between versions |
| --- | --- | --- | --- | --- | --- |
| Node.js | 24 LTS (`.nvmrc`) | MIT | Same runtime as Kaksha | [nodejs.org/docs](https://nodejs.org/docs/latest-v24.x/api/) | [Node releases](https://nodejs.org/en/about/previous-releases) |
| pnpm | per lockfile | MIT | Same as Kaksha; strict, fast installs | [pnpm.io](https://pnpm.io/) | [pnpm releases](https://github.com/pnpm/pnpm/releases) |
| TypeScript | 7.0.2 | Apache-2.0 | Strict types; units and frames in names | [typescriptlang.org/docs](https://www.typescriptlang.org/docs/) | [TS release notes](https://www.typescriptlang.org/docs/handbook/release-notes/overview.html) |
| Vite | 8.3.7 | MIT | Dev server and static build; no config needed | [vite.dev/guide](https://vite.dev/guide/) | [Vite migration guide](https://vite.dev/guide/migration) |
| three.js | 0.187.0 (r187) | MIT | Plain WebGL renderer we control; no wrapper | [threejs.org/docs](https://threejs.org/docs/) and [threejs.org/manual](https://threejs.org/manual/) | [three.js migration guide](https://github.com/mrdoob/three.js/wiki/Migration-Guide) and [releases](https://github.com/mrdoob/three.js/releases) |
| @types/three | 0.187.0 | MIT | Types matching three exactly | Installed `.d.ts` files | Must always equal the three version |
| astronomy-engine | 2.1.19 | MIT | Planet, Moon and moon positions; same library as Kaksha | [JavaScript API reference](https://github.com/cosinekitty/astronomy/tree/master/source/js) | [astronomy releases](https://github.com/cosinekitty/astronomy/releases) |
| Vitest | 5.1.1 (dev) | MIT | Unit tests for `sky/`, flight maths, the embed guard; reuses the Vite config. Approved 2026-11-21 | [vitest.dev/guide](https://vitest.dev/guide/) | [Vitest releases](https://github.com/vitest-dev/vitest/releases) |

Scripts in `scripts/` run with Node 24's built-in TypeScript type stripping (`node scripts/x.ts`); they are not typechecked by `tsc`, so keep them thin and put the logic in `src/sky/` where it is typed and tested.

Platform references used everywhere: [MDN Web Docs](https://developer.mozilla.org/) for DOM, CSS, `postMessage`, `ResizeObserver`, Pointer Events and Web Audio.

---

## Library docs protocol (every agent, every time)

1. **Find the installed version.** Read `package.json`, or `node_modules/<pkg>/package.json` for the exact one.
2. **Read the current official docs** from the table above for the API you're about to use. Docs, not memory.
3. **Check what changed** between the pinned version and the latest release (migration guide, release notes). three.js changes its API almost every release, so do this for every three.js API you haven't used in this repo before.
4. **Use the installed types as ground truth.** The `.d.ts` files in `node_modules` show exactly what the pinned version accepts. If the docs and types disagree, the types win for the code, and you mention the difference.
5. **Prefer the non-deprecated form.** If the latest docs mark an API as deprecated or replaced, use the replacement as long as the pinned version supports it. If it doesn't, use the old form, add a short comment naming the replacement, and suggest an upgrade. Don't upgrade on your own.
6. **Follow the docs' recommended patterns**, for example three.js's disposal and colour-management guidance, Vite's handling of env variables and `public/`, and TypeScript's `strict` settings.
7. **Cite what you used.** When you introduce a new API, put the docs link in your summary (and in a code comment if the behaviour is subtle).
8. **If you can't reach the docs, say so** rather than guessing.

---

## Upgrade policy

- Pin exact versions (`pnpm add --save-exact`). `three` and `@types/three` move together.
- No major upgrades as a side effect of another change. An upgrade is its own change: read the migration guide, run `pnpm build`, run the QC pass in [`QC.md`](QC.md) and measure the frame rate again.
- If pnpm refuses a package for being too new (`minimumReleaseAge`), pin the previous release rather than overriding the rule.
- Keep the same astronomy-engine version as Kaksha's `@kaksha/astro`, so the two apps agree to the metre. Upgrade both together.

---

## Not in the stack (ask first)

| Not used | Why not (for now) |
| --- | --- |
| React / react-three-fiber | No component tree yet; the overlay is a few DOM nodes. Revisit if panels grow complex |
| WebGPURenderer | WebGL covers the target laptop; switching changes the shader story. Revisit after M2 |
| Post-processing (bloom, SSAO) | Frame budget on the GTX 1050; Sun glow is a sprite |
| Physics engines | Flight is game speed, not physics |
| Tailwind / UI kits | A small hand-written stylesheet with CSS variables is enough |
| State libraries | One explorer object and a few DOM nodes |
| Analytics, CDN scripts | Privacy and CSP ([`SAFETY_REVIEW.md`](SAFETY_REVIEW.md)) |
