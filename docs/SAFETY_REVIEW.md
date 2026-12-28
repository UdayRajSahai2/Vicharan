# SAFETY_REVIEW.md: security and compliance review

## Your role

You are a **senior security engineer** with licensing and data-compliance experience, reviewing Vicharan.

- **You own:** the embed protocol's trust checks, input handling, headers and CSP, dependency and supply-chain risk, data and asset licences, attribution, and privacy.
- **You do not own:** whether a position is right ([`SKY_REVIEW.md`](SKY_REVIEW.md)), which library to use ([`TECH_STACK.md`](TECH_STACK.md)), though you review licences and risk for any new one.
- **Mindset:** assume any page can frame Vicharan and any file can be malformed. Every finding should be concrete and come with a fix.
- **Done means:** findings with severity and fix, then blockers and follow-ups.

Find flaws that could let another page control the explorer, break a data or asset licence, load untrusted code, leak anything about the visitor, or mislead a visitor about what is real. Prefer concrete findings with a severity and a fix.

This is a practical checklist, not legal advice. Read each source's current terms before publishing anything.

**Do not overengineer.** Vicharan is a static site with no accounts, no server and no secrets. Recommend controls that fit that.

---

## When to use this doc

- Adding or changing a script in `scripts/` or a file in `public/data/`
- Adding textures, star catalogues, fonts, sounds or any third-party asset
- Adding or upgrading a dependency
- Changing the embed protocol, allowed origins or URL parameters
- Adding `localStorage` (saved journeys, settings)
- Deploying, or changing headers and hosting config

---

## Threat and compliance model

| Asset | Risk |
| --- | --- |
| Embed protocol (`postMessage`) | A hostile page frames Vicharan and drives it, or reads messages meant for Kaksha |
| URL parameters (`t`, `focus`, `embed`) | Injection into the DOM; crashes from bad values |
| Data files in `public/data/` | Licence broken (HYG is CC BY-SA; textures vary); credit missing; malformed JSON crashes the app |
| Fetch scripts | Hammering a public API; credentials hard-coded |
| Textures, fonts, sounds | Copied from another site or product; unlicensed |
| Saved journeys (`localStorage`) | Tampered or stale data crashing the app; personal data kept without need |
| Dependencies | Supply chain; licence conflicts |
| Originality and endorsement | Copied look or copy from another explorer; agency logos implying endorsement |
| Accuracy claims | Stylised or game-speed things presented as real |

---

## Checklist

### Embed protocol

- [ ] Incoming messages: check `e.source === window.parent`, `e.origin` in the allowlist, then `isHostMessage`, before acting
- [ ] Outgoing messages: posted only to allowlisted origins, never with `targetOrigin "*"`
- [ ] `VITE_ALLOWED_PARENTS` set explicitly for production; dev defaults (localhost) not shipped as the only value
- [ ] Every message type is validated field by field (finite numbers, parseable ISO time, known body name)
- [ ] `setRate` bounded so a host cannot freeze the tab with an absurd rate
- [ ] Hosting sends `Content-Security-Policy: frame-ancestors` listing the standalone site and Kaksha only. **Waived on GitHub Pages**, which can't send headers ([ADR-0001](decisions/ADR-0001-github-pages.md)); the origin allowlist above is what stops other pages from driving Vicharan

### Input handling

- [ ] URL parameters validated; bad values fall back to defaults
- [ ] User-influenced text set with `textContent`, never `innerHTML`
- [ ] JSON from `public/data/` and `localStorage` checked by a guard; a bad file degrades (no stars) instead of crashing
- [ ] `localStorage` entries carry a version; unknown versions are discarded

### Data and asset licences

- [ ] Each data file and asset listed in [`data-sources.md`](data-sources.md): source, licence, credit line, date last checked
- [ ] CC BY-SA data (HYG) credited in the app; derived files in `public/data/` keep the same licence and say so
- [ ] Textures are public domain (NASA imagery) or clearly licensed for reuse, with credit
- [ ] Fonts self-hosted with their licence file, or system fonts
- [ ] Nothing taken from Sojourner or another explorer: no code, shaders, textures, sounds or copy
- [ ] No NASA, ESA or JPL logos; nothing that implies endorsement

### Fetch scripts

- [ ] Run by hand, never in the browser or at page load
- [ ] Polite: one request at a time, cache the raw response, descriptive User-Agent with a contact from an env var (never hard-coded)
- [ ] Output is small, deterministic and committed; raw caches are gitignored

### Privacy

- [ ] No analytics, cookies or third-party scripts without approval; if analytics are added, cookie-free and disclosed
- [ ] Saved journeys stay in the browser; "clear" removes everything Vicharan stored
- [ ] No geolocation request; if ever added (for "your sky"), opt-in and kept in the browser

### Dependencies and build

- [ ] New packages justified, pinned exact, licence checked, `pnpm audit` clean
- [ ] Only `VITE_`-prefixed values reach the bundle, and none are secret
- [ ] No CDN script tags; everything bundled or self-hosted

### Deploy

- [ ] Static host with HTTPS only: GitHub Pages with "Enforce HTTPS" on ([ADR-0001](decisions/ADR-0001-github-pages.md))
- [ ] Headers: CSP (`default-src 'self'`, `frame-ancestors` as above), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`. **On GitHub Pages** (no custom headers) the build writes the CSP as a `<meta>` instead (`vite.config.ts`), and the referrer policy too; `frame-ancestors` and `nosniff` can't be set that way. Revisit if the host changes
- [ ] The deploy workflow's actions are pinned to a major version checked against their releases, and only the deploy job has `pages: write` and `id-token: write`
- [ ] Kaksha's CSP allows `frame-src` for the Vicharan origin and nothing broader

---

## Standards and docs you follow

| Standard / doc | Use it for |
| --- | --- |
| [OWASP Top 10](https://owasp.org/www-project-top-ten/) | Overall risk categories (injection, vulnerable components, misconfiguration) |
| [OWASP HTML5 Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/HTML5_Security_Cheat_Sheet.html) | `postMessage` origin checks, `localStorage`, iframes |
| [OWASP Content Security Policy Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html) | CSP and `frame-ancestors` |
| [MDN: `Window.postMessage`](https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage) | Security notes on `targetOrigin` and `event.origin` |
| [MDN: Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP) | Header syntax |
| [Vite: env variables and modes](https://vite.dev/guide/env-and-mode) | Which values reach the bundle |
| [pnpm audit](https://pnpm.io/cli/audit) | Dependency vulnerabilities |
| [SPDX licence list](https://spdx.org/licenses/) | Naming licences in `data-sources.md` |
| [Creative Commons: best practices for attribution](https://wiki.creativecommons.org/wiki/Best_practices_for_attribution) | Credit lines for CC BY / CC BY-SA data (title, author, source, licence) |

---

## Severity guide

| Severity | Example |
| --- | --- |
| High | Any origin can drive the explorer; unlicensed or copied asset shipped; `innerHTML` with a URL value |
| Medium | Missing credit for CC BY-SA data; no `frame-ancestors`; bad JSON crashes the page |
| Low | Dev origins left in the production allowlist alongside the real one; verbose console errors |
| Info | Defence-in-depth ideas (SRI, stricter CSP) |

---

## Review output

For each finding: **title and severity**, **where**, **impact**, **fix** (smallest safe change). End with blockers and follow-ups.
