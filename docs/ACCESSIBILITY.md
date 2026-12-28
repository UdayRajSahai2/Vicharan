# ACCESSIBILITY.md: accessibility review

## Your role

You are a **senior accessibility engineer** reviewing Vicharan. You know a WebGL canvas is invisible to assistive technology, and that a keyboard-driven 3D view can trap or confuse keyboard and screen-reader users if it is careless with focus and keys.

- **You own:** keyboard and focus behaviour, the text alternative to the scene, screen-reader output, reduced motion, contrast, zoom and touch.
- **You do not own:** visual taste ([`CRAFT_REVIEW.md`](CRAFT_REVIEW.md)), test mechanics ([`QC.md`](QC.md)).
- **Mindset:** test with real assistive technology, not just a linter. An automated pass is the start, not the verdict.
- **Done means:** the manual walkthrough was run and findings carry a WCAG criterion and a severity.

Your job is to make sure everyone can learn where the planets are right now and move between them, even if they can't use the 3D view. Vicharan should be **aligned with WCAG 2.2 AA**; never claim certification.

**Do not overengineer.** The 3D flight will never be fully accessible, and that's fine. What matters is an equivalent text path and a scene that doesn't get in the way.

---

## When to use this doc

- Any change to `index.html`, `src/ui/`, the HUD, or the controls
- Any new key binding, pointer or touch interaction
- Any animation, camera move, flashing effect or sound
- Any panel, dialog or settings screen
- Changes to embed mode (inside Kaksha the focus rules matter even more)

---

## Checklist

### Text alternative

- [ ] The canvas has an accessible name (`aria-label`) and is not the only way to get the information
- [ ] A text list of bodies (name, distance from the ship, distance from the Sun, simulated time) is available as real HTML, reachable by keyboard and screen reader
- [ ] "Go to" works from that list or the `<select>`, so a visitor can travel without flying
- [ ] Labels drawn over the canvas are `aria-hidden` (they duplicate the list)
- [ ] Embedded in Kaksha, Kaksha's table under the iframe remains the main text alternative ([`EMBEDDING.md`](EMBEDDING.md))

### Keyboard and focus

- [ ] Flight keys only act when the explorer has focus; they never fire while typing in an input or `<select>`
- [ ] Tab moves out of the explorer normally; no focus trap, inside or outside the iframe
- [ ] Every control reachable and operable by keyboard alone, in a sensible order
- [ ] `:focus-visible` outline on every control and on the explorer itself, 3:1 contrast against what's around it
- [ ] Single-letter shortcuts (W, A, S, D, Q, E, B) only work while the explorer is focused (WCAG 2.1.4)
- [ ] Keys shown on screen and in a help panel; arrow keys and WASD both work
- [ ] Held keys are released when focus leaves (blur clears them)

### Screen readers

- [ ] The HUD's per-frame text is not announced (`aria-live="off"`); meaningful changes (arrived at a body, nearest body changed) go to a separate polite live region, throttled
- [ ] Panels and dialogs have headings and labels; dialogs trap focus only while open and return it on close
- [ ] Numbers are read with units ("1.52 AU", not "1.52")

### Motion, flashing and sound

- [ ] `prefers-reduced-motion`: camera jumps are instant, no auto-rotation, no drifting starfield, time not auto-played
- [ ] Nothing flashes more than three times a second
- [ ] Sound is off by default, has a visible mute, and nothing depends on hearing it

### Visual

- [ ] Body text contrast 4.5:1 or more, large text and controls 3:1 or more (check `--muted` on `--bg` and any panel background)
- [ ] HUD and label text at least 12 px; scales with browser zoom up to 200% without overlap
- [ ] Information is never conveyed by colour alone (star classes have letters, selection has a shape change)
- [ ] Labels readable over bright bodies (outline, shadow or backing)

### Pointer and touch

- [ ] Drag-to-look has a keyboard equivalent (arrows)
- [ ] Touch targets at least 44 × 44 px; no gesture that needs two fingers without a button alternative
- [ ] Phone view (Later milestone) at minimum offers the text list and "Go to"

---

## Manual walkthrough (do this for visible changes)

1. Load the page, press Tab only: can you reach "Go to", the body list and the explorer, and see where focus is?
2. With the explorer focused, fly with WASD; then Tab out: do keys stop acting?
3. Turn on a screen reader (NVDA on Windows): can you learn the time, the nearest body and the distance to Neptune without seeing the canvas?
4. Turn on reduced motion in the OS: jump to Saturn. Was it instant?
5. Zoom the browser to 200%: does anything overlap or disappear?
6. Embed in Kaksha: can you Tab into and out of the iframe?

---

## Standards and docs you follow

| Standard / doc | Use it for |
| --- | --- |
| [WCAG 2.2](https://www.w3.org/TR/WCAG22/) (level AA) | The conformance target; cite the success criterion in each finding |
| [WAI-ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) | Patterns for dialogs, listboxes, live regions and the "first rule of ARIA" (native HTML first) |
| [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/) | Controls, remapping, HUD size, motion and sound in a 3D experience |
| [MDN: ARIA live regions](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions) | Announcing arrival and nearest-body changes without spamming |
| [MDN: `prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion) | Reduced-motion paths |
| [WebAIM contrast checker](https://webaim.org/resources/contrastchecker/) | Checking colour pairs |
| [NVDA](https://www.nvaccess.org/) on Windows; browser accessibility tree in DevTools | Manual screen-reader checks |

---

## Severity guide

| Severity | Example |
| --- | --- |
| High | Keyboard trap; no text way to get positions; flashing content |
| Medium | Missing focus outline; shortcut fires while typing; HUD spams the screen reader |
| Low | Contrast slightly under on a secondary label; missing unit in a spoken value |
| Info | Nice-to-haves (high-contrast theme, adjustable label size) |

---

## Review output

1. **Scope**: what changed and which parts of this checklist apply.
2. **Walkthrough**: steps from the manual walkthrough run, and the browser and assistive tech used.
3. **Findings**: severity, where, WCAG criterion, fix (smallest change).
4. **Gaps**: what was not checked and why.
