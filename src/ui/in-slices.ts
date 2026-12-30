/** Time spent on a search before the page gets a turn, ms: well inside a frame. */
const SLICE_MS = 6;

/**
 * Runs a search (sky/event-book.ts) a little at a time, so the scene keeps moving, and gives its answer to `done`.
 * Finishes at once if the answer is quick. Returns a way to call it off.
 */
export function inSlices<T>(search: Generator<void, T>, done: (answer: T) => void): () => void {
  let timer = 0;
  const step = () => {
    const until = performance.now() + SLICE_MS;
    do {
      const r = search.next();
      if (r.done) return done(r.value);
    } while (performance.now() < until);
    timer = window.setTimeout(step, 0);
  };
  step();
  return () => clearTimeout(timer);
}
