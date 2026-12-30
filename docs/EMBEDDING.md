# Embedding Vicharan in Kaksha

## Decision: iframe first

Kaksha's `/solar` page loads Vicharan in an `<iframe>` and talks to it with `postMessage`.

**Why an iframe and not importing it as a package:**
- **Separate deploys.** Vicharan ships on its own domain and its own schedule, and a Vicharan bug can't break Kaksha's build.
- **Isolation.** Each app gets its own WebGL context, keyboard focus and three.js version. Kaksha's globe and Vicharan never fight over the GPU on the same page.
- **Reuse.** The same page works on its own site, and both projects can live on a portfolio.

The explorer is also exported as `mountExplorer(container, options)` from `src/explorer.ts`. If an iframe ever gets in the way, Kaksha can import it directly instead, and nothing about the explorer changes. The explorer does no network I/O: a host that imports it directly fetches `stars.json` itself, checks it with `isStarCatalogue`, and passes it to `explorer.setStars(catalogue)`, as `src/main.ts` does. The orbit-line colour comes from the `--orbit` CSS variable on the container. A host may pass `onSelect(picked)` to hear when the visitor clicks a body or a named star (`{ kind: "body", name }` or `{ kind: "star", star }`), call `explorer.selectStar(star, turnToFace)` to label one, `explorer.flyTo(name, options)` to travel to a body or spacecraft (options: view, fill, duration), `explorer.lookFromEarth(name, options)` to look at a body from Earth through a telescope, `explorer.showLineUp(names)` to join bodies with a line, `explorer.setFrameShift(right, down)` to leave room for its own panels, and call `explorer.measure(name)` for live distances; `src/ui/body-card.ts` shows one way to use them.

## Message protocol

Defined in [`src/embed-protocol.ts`](../src/embed-protocol.ts). Both sides check the sender's origin, and every message carries a `source` field.

| Direction | Message | Meaning |
|---|---|---|
| Kaksha → Vicharan | `{ source: "kaksha", type: "setTime", iso }` | Follow Kaksha's shared time slider; ignored outside 1900 to 2100 |
| Kaksha → Vicharan | `{ source: "kaksha", type: "setRate", rate }` | Time speed (1 = real time, 0 = paused); ignored beyond ±10,000,000 |
| Kaksha → Vicharan | `{ source: "kaksha", type: "flyTo", name }` | Travel to a body or spacecraft, e.g. from a table row |
| Vicharan → Kaksha | `{ source: "vicharan", type: "ready" }` | Loaded; safe to send the time |
| Vicharan → Kaksha | `{ source: "vicharan", type: "nearest", name }` | Nearest body changed (Kaksha can highlight that row) |

Allowed parent origins come from `VITE_ALLOWED_PARENTS`, a comma-separated list. In development they default to Kaksha's local addresses (`localhost:5173`, `127.0.0.1:5173`, `127.0.0.1:8080`). The production build (`.github/workflows/deploy.yml`) takes them from the repository variable `VITE_ALLOWED_PARENTS`; while it is unset, no parent is allowed and the embed ignores every message.

With `?embed=1` the page skips the opening and hides its title, footer, clock controls, Journey, Events (with the notice of what happens that day) and Distances, which the host has its own versions of. The line of worlds, Stars, Sound and Help (with the credits) stay.

## Kaksha side (sketch, not yet added to Kaksha)

```tsx
// apps/web/src/views/SolarView.tsx (sketch)
const VICHARAN_URL = import.meta.env.VITE_VICHARAN_URL ?? 'http://localhost:5180';
const VICHARAN_ORIGIN = new URL(VICHARAN_URL).origin;

function VicharanFrame({ time }: { time: Date }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== VICHARAN_ORIGIN || e.data?.source !== 'vicharan') return;
      if (e.data.type === 'ready') setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  useEffect(() => {
    if (!ready) return;
    ref.current?.contentWindow?.postMessage(
      { source: 'kaksha', type: 'setTime', iso: time.toISOString() },
      VICHARAN_ORIGIN,
    );
  }, [ready, time]);

  return (
    <iframe
      ref={ref}
      title="Vicharan: fly through the solar system"
      src={`${VICHARAN_URL}/?embed=1&t=${encodeURIComponent(time.toISOString())}`}
      allow="fullscreen"
      style={{ width: '100%', height: '70vh', border: 0 }}
    />
  );
}
```

Keep Kaksha's existing table under the iframe. It is the accessible text alternative and carries the checked numbers: light time, Horizons spacecraft and error estimates.

Kaksha's Caddy setup will also need its Content-Security-Policy to allow `frame-src` for the Vicharan origin.
