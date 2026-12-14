/**
 * Sound effects made on the fly with Web Audio, with no files to load. Each effect is a list of voices: a tone
 * (an oscillator) or a burst of noise, each with its own pitch or filter sweep and a quick fade in and out.
 */

export type SoundName =
  | "step"
  | "push"
  | "bump"
  | "meow"
  | "asleep"
  | "cheese"
  | "eat"
  | "caught"
  | "strain"
  | "overheat"
  | "clear"
  | "over"
  | "click";

interface Voice {
  /** An oscillator shape, or "noise" for a burst of white noise. */
  kind: OscillatorType | "noise";
  /** Start time after the effect begins, and length, in seconds. */
  at: number;
  dur: number;
  vol: number;
  /** Oscillator pitch in Hz, sliding from `from` to `to`. */
  from?: number;
  to?: number;
  /** Wobble the pitch: depth in Hz at `rate` times a second. */
  vibrato?: { depth: number; rate: number };
  /** Shape the sound with a filter whose frequency slides from `from` to `to`. */
  filter?: { type: BiquadFilterType; from: number; to?: number; q?: number };
  /** Wobble the volume `rate` times a second, for a purr. */
  tremolo?: number;
  /** Seconds to reach full volume. */
  attack?: number;
}

const tone = (kind: OscillatorType, from: number, to: number, at: number, dur: number, vol: number, extra: Partial<Voice> = {}): Voice => ({
  kind,
  from,
  to,
  at,
  dur,
  vol,
  ...extra,
});

const noise = (filter: Voice["filter"], at: number, dur: number, vol: number, extra: Partial<Voice> = {}): Voice => ({
  kind: "noise",
  filter,
  at,
  dur,
  vol,
  ...extra,
});

// C major, from C5.
const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880;
const C6 = 1046.5;
const E6 = 1318.5;
const G4 = 392;
const E4 = 329.63;
const C4 = 261.63;

// The five bites of the munch, each a body of gritty noise over a jaw thump, scattered with sharp crackles: each
// bite has its own pitch and its own order of crackles.
const BITE_PITCHES = [1, 0.72, 1.3, 0.85, 1.15];
const CRACKLES = [3000, 2100, 3600, 2400, 1800];

const bite = (b: number, at: number): Voice[] => {
  const p = BITE_PITCHES[b];
  return [
    noise({ type: "bandpass", from: 2000 * p, to: 700 * p, q: 1.8 }, at, 0.13, 0.65, { tremolo: 70 }),
    noise({ type: "lowpass", from: 900 * p, to: 200, q: 0.8 }, at, 0.1, 0.5),
    tone("sine", 160 * p, 80 * p, at, 0.07, 0.28),
    ...[0, 0.025, 0.045, 0.075, 0.1].map((o, j) =>
      noise({ type: "bandpass", from: CRACKLES[(j + b) % 5] * p, q: 2.2 }, at + o, 0.022, 0.38),
    ),
  ];
};

/** All five bites, shuffled. */
const eatBites = (): Voice[] => {
  const order = BITE_PITCHES.map((_, b) => b);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.flatMap((b, i) => bite(b, i * 0.16));
};

/** Most effects are fixed; one given as a function is built afresh each time it plays. */
const SOUNDS: Record<SoundName, Voice[] | (() => Voice[])> = {
  // A light patter: a tick of bright noise and a tiny high blip.
  step: [
    noise({ type: "bandpass", from: 3200, q: 1.5 }, 0, 0.03, 0.18),
    tone("sine", 900, 760, 0, 0.035, 0.06),
  ],
  // A wooden crate sliding: a low thunk with a short scrape.
  push: [
    tone("triangle", 150, 70, 0, 0.12, 0.35),
    noise({ type: "lowpass", from: 900, to: 300, q: 0.8 }, 0, 0.14, 0.3),
    noise({ type: "bandpass", from: 1800, to: 900, q: 3 }, 0.01, 0.08, 0.08),
  ],
  // A dull knock against something that won't move.
  bump: [tone("sine", 170, 110, 0, 0.07, 0.3), noise({ type: "lowpass", from: 500, q: 0.7 }, 0, 0.05, 0.2)],
  // A meow: a buzzy tone through a vowel-like filter, rising then falling.
  meow: [
    tone("sawtooth", 520, 760, 0, 0.14, 0.45, { filter: { type: "bandpass", from: 900, to: 1600, q: 2 }, attack: 0.04 }),
    tone("sawtooth", 760, 480, 0.14, 0.26, 0.45, { filter: { type: "bandpass", from: 1600, to: 800, q: 2 }, vibrato: { depth: 12, rate: 7 } }),
  ],
  // A sleepy yawn, then a short purr.
  asleep: [
    tone("sine", 640, 320, 0, 0.4, 0.22, { vibrato: { depth: 6, rate: 5 }, attack: 0.05 }),
    noise({ type: "lowpass", from: 260, q: 1 }, 0.35, 0.6, 0.35, { tremolo: 24, attack: 0.08 }),
  ],
  // Cheese appears: a quick rising sparkle.
  cheese: [
    ...[C5, E5, G5, C6].map((f, i) => tone("triangle", f, f, i * 0.06, 0.12, 0.22)),
    ...[E6, G5 * 2, C6 * 2].map((f, i) => tone("sine", f, f, 0.2 + i * 0.05, 0.1, 0.07)),
  ],
  // Munching: five crunchy bites in a new random order each time (see `eatBites`).
  eat: eatBites,
  // A cartoon poof: a soft boom, a falling slide whistle, then a little boing.
  caught: [
    noise({ type: "lowpass", from: 1400, to: 120, q: 0.8 }, 0, 0.45, 0.55, { attack: 0.005 }),
    tone("square", 110, 40, 0, 0.25, 0.25, { filter: { type: "lowpass", from: 600 } }),
    tone("sine", 1500, 260, 0.12, 0.6, 0.22, { vibrato: { depth: 30, rate: 9 } }),
    tone("triangle", 180, 360, 0.78, 0.09, 0.28),
    tone("triangle", 360, 200, 0.87, 0.16, 0.22, { vibrato: { depth: 25, rate: 18 } }),
  ],
  // A thin, wobbly whine, played with each bump while the mouse overheats, higher as it gets redder.
  strain: [tone("sine", 700, 740, 0, 0.16, 0.07, { vibrato: { depth: 15, rate: 14 }, attack: 0.02 })],
  // A bigger cartoon boom: a deep blast with a crackle, a falling whistle, then a little pop.
  overheat: [
    noise({ type: "lowpass", from: 2000, to: 80, q: 0.8 }, 0, 0.7, 0.7, { attack: 0.005 }),
    tone("square", 90, 30, 0, 0.4, 0.3, { filter: { type: "lowpass", from: 500 } }),
    noise({ type: "bandpass", from: 3000, to: 1200, q: 1.5 }, 0.05, 0.35, 0.15, { tremolo: 30 }),
    tone("sine", 1800, 300, 0.2, 0.55, 0.18, { vibrato: { depth: 30, rate: 9 } }),
    tone("triangle", 220, 440, 0.8, 0.08, 0.25),
  ],
  // A short happy jingle ending on a chord.
  clear: [
    ...[C5, E5, G5, A5, G5].map((f, i) => tone("triangle", f, f, i * 0.11, 0.1, 0.26)),
    ...[C5, E5, G5, C6].map((f) => tone("triangle", f, f, 0.58, 0.5, 0.16)),
  ],
  // Three falling notes, gently.
  over: [G4, E4, C4].map((f, i) => tone("triangle", f, f * (i === 2 ? 0.94 : 1), i * 0.22, i === 2 ? 0.5 : 0.2, 0.18)),
  click: [noise({ type: "bandpass", from: 2400, q: 2 }, 0, 0.02, 0.15), tone("sine", 1200, 1000, 0, 0.03, 0.06)],
};

export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private steps = 0;

  /** iPadOS only allows audio after a tap: call this from a tap or click handler. */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state !== "running") void this.ctx.resume();
  }

  /** `pitch` scales the effect's pitch: 2 is an octave up. */
  play(name: SoundName, pitch = 1): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== "running") return;
    // Alternate footsteps slightly in pitch, so walking doesn't sound like one note.
    const detune = name === "step" ? (this.steps++ % 2 === 0 ? 1 : 0.86) : pitch;
    const t0 = this.ctx.currentTime + 0.005;
    const effect = SOUNDS[name];
    for (const v of typeof effect === "function" ? effect() : effect) this.voice(v, t0, detune);
  }

  private voice(v: Voice, t0: number, detune: number): void {
    const ctx = this.ctx!;
    const start = t0 + v.at;
    const end = start + v.dur;

    let source: AudioScheduledSourceNode;
    if (v.kind === "noise") {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      n.loop = true;
      n.playbackRate.value = detune;
      source = n;
    } else {
      const osc = ctx.createOscillator();
      osc.type = v.kind;
      const from = (v.from ?? 440) * detune;
      const to = (v.to ?? v.from ?? 440) * detune;
      osc.frequency.setValueAtTime(from, start);
      if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, end);
      if (v.vibrato) {
        const lfo = ctx.createOscillator();
        const depth = ctx.createGain();
        lfo.frequency.value = v.vibrato.rate;
        depth.gain.value = v.vibrato.depth;
        lfo.connect(depth).connect(osc.frequency);
        lfo.start(start);
        lfo.stop(end + 0.02);
      }
      source = osc;
    }

    let node: AudioNode = source;
    if (v.filter) {
      const f = ctx.createBiquadFilter();
      f.type = v.filter.type;
      f.Q.value = v.filter.q ?? 1;
      f.frequency.setValueAtTime(v.filter.from, start);
      if (v.filter.to) f.frequency.exponentialRampToValueAtTime(v.filter.to, end);
      node = node.connect(f);
    }

    const gain = ctx.createGain();
    const attack = Math.min(v.attack ?? 0.005, v.dur / 2);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(v.vol, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    node = node.connect(gain);

    if (v.tremolo) {
      const trem = ctx.createGain();
      const lfo = ctx.createOscillator();
      const depth = ctx.createGain();
      trem.gain.value = 0.5;
      depth.gain.value = 0.5;
      lfo.frequency.value = v.tremolo;
      lfo.connect(depth).connect(trem.gain);
      lfo.start(start);
      lfo.stop(end + 0.02);
      node = node.connect(trem);
    }

    node.connect(this.master!);
    source.start(start);
    source.stop(end + 0.02);
  }
}
