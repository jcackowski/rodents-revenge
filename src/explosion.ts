import type { Point } from "./game/types.ts";
import { SPRITE_PX, drawMouseSpinning } from "./sprites.ts";

/** How long the whole effect lasts, in milliseconds. Shorter than the game's caught pause. */
export const EXPLOSION_MS = 1300;
const SHAKE_MS = 320;
const PUFF_MS = 650;

interface Style {
  smoke: string[];
  /** The puff in the middle. */
  core: string;
  bits: string[];
  word: string;
  wordColour: string;
  /** Height of the word, in cells. */
  wordSize: number;
  /** How red the mouse is as it flies off. */
  heat: number;
}

const STYLES = {
  /** Caught by a cat. */
  poof: {
    smoke: ["#fff6e0", "#f4f1fa", "#e7d9f0"],
    core: "#fff6e0",
    bits: ["#d9d3e6", "#a99fc0", "#ff9fb2", "#ffd45c", "#fff6e0"],
    word: "POOF!",
    wordColour: "#ffd45c",
    wordSize: 0.9,
    heat: 0,
  },
  /** Overheated from pushing: warmer, so it doesn't read as being caught. */
  kaboom: {
    smoke: ["#ffd45c", "#ff9a4a", "#ff6a55"],
    core: "#ffe9a8",
    bits: ["#ff6a55", "#c8323a", "#ffd45c", "#ffe9a8", "#fff6e0"],
    word: "KABOOM!",
    wordColour: "#ff9a4a",
    wordSize: 0.75,
    heat: 1,
  },
} satisfies Record<string, Style>;

export type ExplosionKind = keyof typeof STYLES;

interface Bit {
  /** Velocity in cells a second, and size in art pixels. */
  vx: number;
  vy: number;
  size: number;
  colour: string;
  star: boolean;
}

interface Puff {
  dx: number;
  dy: number;
  r: number;
  colour: string;
}

/**
 * A cartoon burst where the mouse was: the board shakes, a cloud of pixel smoke bursts out, fur and stars
 * scatter, the mouse spins up and off the board, and a tilted word pops up. "POOF!" when a cat catches the
 * mouse; an orange "KABOOM!" when it overheats.
 */
export class Explosion {
  private bits: Bit[];
  private puffs: Puff[];
  private mouseVx: number;
  private spin: number;
  private style: Style;

  constructor(
    private at: Point,
    private start: number,
    kind: ExplosionKind = "poof",
  ) {
    const style = (this.style = STYLES[kind]);
    const SMOKE = style.smoke;
    const BITS = style.bits;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    this.bits = Array.from({ length: 26 }, () => {
      const angle = rnd(0, Math.PI * 2);
      const speed = rnd(2.5, 6.5);
      return {
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5,
        size: Math.round(rnd(1, 3)),
        colour: BITS[Math.floor(rnd(0, BITS.length))],
        star: Math.random() < 0.25,
      };
    });
    this.puffs = Array.from({ length: 7 }, (_, i) => {
      const angle = (i / 7) * Math.PI * 2 + rnd(-0.3, 0.3);
      return { dx: Math.cos(angle), dy: Math.sin(angle), r: rnd(0.32, 0.5), colour: SMOKE[i % SMOKE.length] };
    });
    this.mouseVx = rnd(-2, 2);
    this.spin = rnd(10, 16) * (Math.random() < 0.5 ? -1 : 1);
  }

  done(now: number): boolean {
    return now - this.start > EXPLOSION_MS;
  }

  /** How far to shift the board this frame, in device pixels, for the shake. */
  shake(now: number, cell: number): Point {
    const t = now - this.start;
    if (t > SHAKE_MS) return { x: 0, y: 0 };
    const amp = (cell / SPRITE_PX) * 2 * (1 - t / SHAKE_MS);
    return { x: Math.round(Math.sin(t * 0.21) * amp), y: Math.round(Math.cos(t * 0.17) * amp) };
  }

  draw(ctx: CanvasRenderingContext2D, now: number, cell: number, reducedMotion: boolean): void {
    const t = (now - this.start) / 1000;
    const u = cell / SPRITE_PX;
    const cx = (this.at.x + 0.5) * cell;
    const cy = (this.at.y + 0.5) * cell;

    if (!reducedMotion) {
      // The mouse flies up, spinning, and falls away.
      const mx = cx + this.mouseVx * t * cell;
      const my = cy + (-7 * t + 0.5 * 18 * t * t) * cell;
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, t - 0.8) / 0.4);
      drawMouseSpinning(ctx, mx, my, cell, this.spin * t, this.style.heat);

      // Fur and stars, falling under gravity.
      for (const b of this.bits) {
        const life = clamp01(t / 0.9);
        if (life >= 1) continue;
        ctx.globalAlpha = 1 - life;
        const x = cx + b.vx * t * cell;
        const y = cy + (b.vy * t + 0.5 * 9 * t * t) * cell;
        ctx.fillStyle = b.colour;
        if (b.star) {
          const s = Math.round(u);
          pixelRect(ctx, x - s, y, s * 3, s, u);
          pixelRect(ctx, x, y - s, s, s * 3, u);
        } else {
          pixelRect(ctx, x, y, b.size * u, b.size * u, u);
        }
      }
    }

    // Smoke puffs: grow out from the middle, then shrink away.
    const pt = (now - this.start) / PUFF_MS;
    if (pt < 1) {
      ctx.globalAlpha = 1;
      const grow = pt < 0.35 ? pt / 0.35 : 1 - (pt - 0.35) / 0.65;
      const spread = reducedMotion ? 0.5 : 0.35 + pt * 0.6;
      for (const p of this.puffs) {
        const r = p.r * cell * Math.max(0, grow);
        const x = cx + p.dx * spread * cell;
        const y = cy + p.dy * spread * cell;
        pixelCircle(ctx, x, y, r + u, u, "#2b1b3a");
        pixelCircle(ctx, x, y, r, u, p.colour);
      }
      pixelCircle(ctx, cx, cy, (0.55 * cell + u) * Math.max(0, grow), u, "#2b1b3a");
      pixelCircle(ctx, cx, cy, 0.55 * cell * Math.max(0, grow), u, this.style.core);
    }

    // The word pops in tilted, holds, then fades.
    const wt = now - this.start;
    const pop = wt < 160 ? wt / 160 : 1;
    const alpha = wt > 950 ? Math.max(0, 1 - (wt - 950) / 300) : 1;
    if (alpha > 0) {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy - cell * (reducedMotion ? 0.9 : 0.9 + Math.min(wt, 950) / 950 * 0.4));
      ctx.rotate(-0.14);
      // Grows past full size while popping in, then settles.
      const scale = reducedMotion ? 1 : pop < 1 ? 0.6 + 0.6 * pop : 1;
      ctx.scale(scale, scale);
      ctx.font = `900 ${Math.round(cell * this.style.wordSize)}px ui-rounded, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = Math.max(3, u * 3);
      ctx.strokeStyle = "#2b1b3a";
      ctx.fillStyle = this.style.wordColour;
      ctx.strokeText(this.style.word, 0, 0);
      ctx.fillText(this.style.word, 0, 0);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** A rectangle snapped to the art-pixel grid, so effects stay crisp like the sprites. */
function pixelRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, u: number): void {
  ctx.fillRect(Math.round(x / u) * u, Math.round(y / u) * u, Math.max(u, Math.round(w / u) * u), Math.max(u, Math.round(h / u) * u));
}

/** A filled circle built from art-pixel rows, so it has the same stepped edge as the sprites. */
function pixelCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, u: number, colour: string): void {
  if (r <= 0) return;
  ctx.fillStyle = colour;
  const ox = Math.round(cx / u) * u;
  const oy = Math.round(cy / u) * u;
  for (let dy = -r; dy <= r; dy += u) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) / u) * u;
    if (half > 0) ctx.fillRect(ox - half, oy + Math.round(dy / u) * u, half * 2, u);
  }
}
