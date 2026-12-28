import { BODY_FACTS } from "../sky/body-facts";

/**
 * Optional sound, off until asked for. Each world hums its real orbital period, raised by whole octaves
 * into hearing. The Sun has no orbit here; it hums its five-minute surface oscillation (about 3.3 mHz,
 * Leighton, Noyes & Simon 1962). Stylised: space carries no sound, and the timbre is chosen.
 */
const SUN_PULSE_S = 300;
const LOWEST_HZ = 82;
const LOUDNESS = 0.07;
const FADE_S = 1.6;
/** Partials above the note: ratio to it, and share of the loudness. */
const PARTIALS = [
  [0.5, 0.8],
  [1, 1],
  [1.5, 0.35],
  [2.003, 0.22],
  [3, 0.07],
] as const;

/** The note for a period, Hz: 1/period doubled until it is at least LOWEST_HZ. Pure. */
export function noteHz(periodS: number): number {
  const hz = 1 / periodS;
  return hz * 2 ** Math.ceil(Math.log2(LOWEST_HZ / hz));
}

/** The note of a body in BODIES, or null if it has no period to play. */
export function bodyNoteHz(name: string): number | null {
  if (name === "Sun") return noteHz(SUN_PULSE_S);
  const days = BODY_FACTS[name]?.orbitDays;
  return days === undefined ? null : noteHz(days * 86_400);
}

export interface Sound {
  /** Turns the sound on or off; returns whether it is on. Call from a click (browsers require one). */
  toggle(): boolean;
  /** Changes the note to this body's; other names keep the note. */
  setPlace(name: string): void;
}

export function createSound(): Sound {
  let ctx: AudioContext | null = null;
  let out: GainNode | null = null;
  let voice: { gain: GainNode; stop: (at: number) => void } | null = null;
  let on = false;
  let place = "Earth";

  function play() {
    const hz = bodyNoteHz(place);
    if (!ctx || !out || hz === null) return;
    const t = ctx.currentTime;
    if (voice) {
      voice.gain.gain.setTargetAtTime(0, t, FADE_S / 3);
      voice.stop(t + FADE_S * 2);
    }
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(1, t, FADE_S / 2);
    gain.connect(out);
    const nodes: OscillatorNode[] = [];
    PARTIALS.forEach(([ratio, share], i) => {
      const osc = ctx!.createOscillator();
      osc.frequency.value = hz * ratio;
      const level = ctx!.createGain();
      level.gain.value = share;
      // Each partial swells slowly at its own pace, so the note breathes.
      const swell = ctx!.createOscillator();
      swell.frequency.value = 0.05 + 0.023 * i;
      const depth = ctx!.createGain();
      depth.gain.value = share * 0.45;
      swell.connect(depth).connect(level.gain);
      osc.connect(level).connect(gain);
      osc.start(t);
      swell.start(t);
      nodes.push(osc, swell);
    });
    voice = { gain, stop: (at) => nodes.forEach((n) => n.stop(at)) };
  }

  return {
    toggle() {
      on = !on;
      if (on && !ctx) {
        ctx = new AudioContext();
        const soften = ctx.createBiquadFilter();
        soften.type = "lowpass";
        soften.frequency.value = 620;
        out = ctx.createGain();
        out.gain.value = 0;
        out.connect(soften).connect(ctx.destination);
        play();
      }
      if (ctx && out) {
        if (on) void ctx.resume();
        out.gain.setTargetAtTime(on ? LOUDNESS : 0, ctx.currentTime, 0.4);
      }
      return on;
    },
    setPlace(name) {
      if (name === place || bodyNoteHz(name) === null) return;
      place = name;
      if (ctx) play();
    },
  };
}
