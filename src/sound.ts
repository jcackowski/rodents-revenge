/** Sound effects made on the fly with Web Audio: short tones with quick envelopes, no files to load. */

export type SoundName =
  | "step"
  | "push"
  | "bump"
  | "asleep"
  | "cheese"
  | "eat"
  | "caught"
  | "wave"
  | "clear"
  | "over"
  | "click";

interface Tone {
  type: OscillatorType;
  /** Start and end frequency, in Hz. */
  from: number;
  to: number;
  /** Start time after the sound begins, and length, in seconds. */
  at: number;
  dur: number;
  vol: number;
}

const note = (type: OscillatorType, freq: number, at: number, dur: number, vol = 0.3): Tone => ({ type, from: freq, to: freq, at, dur, vol });
const slide = (type: OscillatorType, from: number, to: number, at: number, dur: number, vol = 0.3): Tone => ({ type, from, to, at, dur, vol });

const SOUNDS: Record<SoundName, Tone[]> = {
  step: [slide("triangle", 520, 600, 0, 0.04, 0.12)],
  push: [slide("square", 160, 90, 0, 0.09, 0.12), slide("triangle", 90, 60, 0, 0.1, 0.25)],
  bump: [slide("square", 120, 100, 0, 0.06, 0.1)],
  asleep: [slide("sine", 620, 330, 0, 0.35, 0.3)],
  cheese: [523, 659, 784, 1047].map((f, i) => note("triangle", f, i * 0.07, 0.1, 0.28)),
  eat: [slide("sine", 880, 1320, 0, 0.09, 0.3), note("triangle", 1568, 0.07, 0.06, 0.15)],
  caught: [slide("square", 440, 110, 0, 0.45, 0.14), slide("triangle", 330, 80, 0.05, 0.45, 0.2)],
  wave: [slide("sine", 700, 950, 0, 0.12, 0.2), slide("sine", 950, 620, 0.12, 0.18, 0.2)],
  clear: [523, 659, 784, 659, 1047].map((f, i) => note("triangle", f, i * 0.1, i === 4 ? 0.35 : 0.12, 0.3)),
  over: [392, 330, 262].map((f, i) => note("triangle", f, i * 0.2, 0.25, 0.3)),
  click: [note("triangle", 1100, 0, 0.03, 0.1)],
};

export class Sound {
  enabled = true;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  /** iPadOS only allows audio after a touch: call this from a touch or click handler. */
  unlock(): void {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.6;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  play(name: SoundName): void {
    if (!this.enabled || !this.ctx || !this.master || this.ctx.state !== "running") return;
    const t0 = this.ctx.currentTime + 0.005;
    for (const tone of SOUNDS[name]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = tone.type;
      const start = t0 + tone.at;
      const end = start + tone.dur;
      osc.frequency.setValueAtTime(tone.from, start);
      if (tone.to !== tone.from) osc.frequency.exponentialRampToValueAtTime(tone.to, end);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.vol, start + Math.min(0.01, tone.dur / 4));
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }
}
