import type { Dir, GameEvent, Point, State } from "./game/types.ts";
import { heat, tileAt } from "./game/rules.ts";
import { PROPS } from "./game/props.ts";
import { THEMES, type Theme } from "./themes.ts";
import { Explosion } from "./explosion.ts";
import { CAT_SWEAT, drawCat, drawCheese, drawFloor, drawMouse, drawProp, drawWall, drawBlock, SPRITE_PX } from "./sprites.ts";
import { SWEAT_CYCLE_MS, drawSweat } from "./sweat.ts";

interface Slide {
  from: Point;
  to: Point;
  start: number;
  dur: number;
}

interface Pop {
  at: Point;
  start: number;
}

interface Floater {
  at: Point;
  text: string;
  start: number;
}

const STEP_MS = 100;
const POP_MS = 320;
const FLOAT_MS = 900;
const BUMP_MS = 140;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

/** Draws the board and animates the changes each game event describes. */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  /** Size of one cell in device pixels. */
  cell = SPRITE_PX * 2;
  reducedMotion = false;
  theme: Theme = THEMES[0];

  private mouseSlide: Slide | null = null;
  private catSlides = new Map<number, Slide>();
  /** Which way each cat last walked; a new cat faces the mouse. */
  private catFacing = new Map<number, "left" | "right">();
  private blockSlides: Slide[] = [];
  private bump: { dir: Point; start: number } | null = null;
  private pops: Pop[] = [];
  private floaters: Floater[] = [];
  private explosion: Explosion | null = null;
  /** When the mouse last overheated, so the cats' sweat drops start beading up from then. */
  private overheatStart = 0;
  private backgroundCanvas: HTMLCanvasElement | null = null;
  private backgroundKey = "";
  /** Where the mouse was last drawn, in cells, so a new step slides on from there. */
  private mouseDrawn: Point | null = null;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D is not available");
    this.ctx = ctx;
  }

  /** Sizes the canvas to `cell` device pixels per board cell, shown at CSS size for the screen's pixel ratio. */
  resize(state: State, cell: number, dpr: number): void {
    this.cell = cell;
    this.canvas.width = state.width * cell;
    this.canvas.height = state.height * cell;
    this.canvas.style.width = `${(state.width * cell) / dpr}px`;
    this.canvas.style.height = `${(state.height * cell) / dpr}px`;
    this.clearAnimations();
  }

  clearAnimations(): void {
    this.mouseSlide = null;
    this.catSlides.clear();
    this.catFacing.clear();
    this.blockSlides = [];
    this.bump = null;
    this.pops = [];
    this.floaters = [];
    this.explosion = null;
    this.mouseDrawn = null;
  }

  /** Starts the animations for what just happened. */
  play(events: GameEvent[], now: number, catInterval: number): void {
    const motion = (ms: number) => (this.reducedMotion ? 0 : ms);
    for (const e of events) {
      switch (e.type) {
        case "step":
          this.mouseSlide = { from: this.drawnFrom(e.from), to: e.to, start: now, dur: motion(STEP_MS) };
          break;
        case "push": {
          const d = { x: Math.sign(e.to.x - e.from.x), y: Math.sign(e.to.y - e.from.y) };
          const mouseFrom = { x: e.from.x - d.x, y: e.from.y - d.y };
          this.mouseSlide = { from: this.drawnFrom(mouseFrom), to: e.from, start: now, dur: motion(STEP_MS) };
          for (let i = 1; i <= e.length; i++) {
            const to = { x: e.from.x + d.x * i, y: e.from.y + d.y * i };
            this.blockSlides.push({ from: { x: to.x - d.x, y: to.y - d.y }, to, start: now, dur: motion(STEP_MS) });
          }
          break;
        }
        case "bump":
          if (!this.reducedMotion) this.bump = { dir: e.at, start: now };
          break;
        case "cat-move":
          this.catSlides.set(e.id, { from: e.from, to: e.to, start: now, dur: motion(Math.min(220, catInterval * 0.6)) });
          if (e.to.x !== e.from.x) this.catFacing.set(e.id, e.to.x > e.from.x ? "right" : "left");
          break;
        case "cheese":
          for (const at of e.at) this.pops.push({ at, start: now });
          break;
        case "eat":
          this.floaters.push({ at: e.at, text: `+${e.points}`, start: now });
          break;
        case "caught":
          this.explosion = new Explosion(e.at, now);
          break;
        case "overheat":
          this.explosion = new Explosion(e.at, now, "kaboom");
          this.overheatStart = now;
          break;
        case "respawn":
          this.mouseSlide = null;
          break;
        case "wave":
          for (const at of e.at) this.pops.push({ at, start: now });
          break;
        default:
          break;
      }
    }
  }

  /** Where a new mouse slide should start: where the mouse is drawn, if that's next to `from`, else `from`. */
  private drawnFrom(from: Point): Point {
    const d = this.mouseDrawn;
    if (!d || Math.abs(d.x - from.x) > 1 || Math.abs(d.y - from.y) > 1) return from;
    return { ...d };
  }

  private slidePos(slide: Slide | undefined | null, fallback: Point, now: number): Point {
    if (!slide || slide.to.x !== fallback.x || slide.to.y !== fallback.y) return fallback;
    const t = slide.dur === 0 ? 1 : easeOut(clamp01((now - slide.start) / slide.dur));
    return { x: slide.from.x + (slide.to.x - slide.from.x) * t, y: slide.from.y + (slide.to.y - slide.from.y) * t };
  }

  draw(s: State, now: number, facing: Dir): void {
    const { ctx, cell } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (this.explosion?.done(now)) this.explosion = null;
    const shake = this.explosion && !this.reducedMotion ? this.explosion.shake(now, cell) : { x: 0, y: 0 };
    ctx.save();
    ctx.translate(shake.x, shake.y);

    ctx.drawImage(this.background(s), 0, 0);

    this.blockSlides = this.blockSlides.filter((b) => now - b.start < b.dur);
    const sliding = new Map(this.blockSlides.map((b) => [`${b.to.x},${b.to.y}`, b]));
    this.pops = this.pops.filter((p) => now - p.start < POP_MS);

    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const t = tileAt(s, x, y);
        if (t === "block") {
          const p = this.slidePos(sliding.get(`${x},${y}`), { x, y }, now);
          drawBlock(ctx, p.x * cell, p.y * cell, cell);
        } else if (t === "cheese") {
          drawCheese(ctx, x * cell, y * cell, cell, this.popScale({ x, y }, now));
        }
      }
    }

    // While the mouse bursts, the cats freeze in shock and sweat.
    const shocked = s.phase === "overheated";
    for (const cat of s.cats) {
      const slide = this.catSlides.get(cat.id);
      const p = this.slidePos(slide, cat, now);
      const facing = this.catFacing.get(cat.id) ?? (s.mouse.x < cat.x ? "left" : "right");
      // Mid-stride through the middle of each step.
      const t = slide && slide.dur > 0 ? (now - slide.start) / slide.dur : 1;
      const stepping = !this.reducedMotion && t > 0.2 && t < 0.8 && slide!.to.x === cat.x && slide!.to.y === cat.y;
      const still = this.reducedMotion || shocked;
      drawCat(ctx, p.x * cell, p.y * cell, cell, cat.asleep, now, this.popScale(cat, now), cat.id, still, facing, stepping && !shocked);
      if (shocked && !cat.asleep) {
        // Out of step between cats, so they don't all drip together.
        const t = (now - this.overheatStart) / SWEAT_CYCLE_MS - cat.id * 0.2;
        drawSweat(ctx, p.x * cell, p.y * cell, cell, CAT_SWEAT.x, CAT_SWEAT.y, facing === "left", Math.max(0, t), this.reducedMotion);
      }
    }

    let m = this.slidePos(this.mouseSlide, s.mouse, now);
    this.mouseDrawn = m;
    if (this.bump) {
      const t = (now - this.bump.start) / BUMP_MS;
      if (t >= 1) this.bump = null;
      else {
        const amt = Math.sin(t * Math.PI) * 0.12;
        m = { x: m.x + (this.bump.dir.x - s.mouse.x) * amt, y: m.y + (this.bump.dir.y - s.mouse.y) * amt };
      }
    }
    const moving = this.mouseSlide ? clamp01((now - this.mouseSlide.start) / Math.max(1, this.mouseSlide.dur)) : 1;
    // While caught or overheated, the explosion draws the mouse flying off instead.
    if (s.phase !== "caught" && s.phase !== "overheated") {
      drawMouse(ctx, m.x * cell, m.y * cell, cell, facing, moving < 1 ? Math.sin(moving * Math.PI) : 0, heat(s), now, this.reducedMotion);
    }
    this.explosion?.draw(ctx, now, cell, this.reducedMotion);

    this.floaters = this.floaters.filter((f) => now - f.start < FLOAT_MS);
    for (const f of this.floaters) {
      const t = (now - f.start) / FLOAT_MS;
      if (t < 0) continue;
      const rise = this.reducedMotion ? 0 : t * cell * 0.9;
      ctx.globalAlpha = 1 - t * t;
      ctx.font = `900 ${Math.round(cell * 0.5)}px ui-rounded, system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.lineWidth = Math.max(2, cell / 12);
      ctx.strokeStyle = "#2b1b3a";
      ctx.fillStyle = "#ffd45c";
      const tx = (f.at.x + 0.5) * cell;
      const ty = (f.at.y + 0.3) * cell - rise;
      ctx.strokeText(f.text, tx, ty);
      ctx.fillText(f.text, tx, ty);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  /**
   * Floor, walls and furniture, which don't change during a level: drawn once into their own canvas and
   * copied each frame, so a frame only draws what moves.
   */
  private background(s: State): HTMLCanvasElement {
    const key = `${s.levelIndex}|${s.width}x${s.height}|${this.cell}|${this.theme.name}|${s.props.map((p) => `${p.kind}${p.x},${p.y}`).join(";")}`;
    if (this.backgroundCanvas && this.backgroundKey === key) return this.backgroundCanvas;
    const { cell } = this;
    const canvas = this.backgroundCanvas ?? document.createElement("canvas");
    canvas.width = s.width * cell;
    canvas.height = s.height * cell;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    // Furniture stands on the floor, so its cells get floor drawn under them.
    const furnished = new Set<number>();
    for (const p of s.props) {
      const { w, h } = PROPS[p.kind];
      for (let y = p.y; y < p.y + h; y++) for (let x = p.x; x < p.x + w; x++) furnished.add(y * s.width + x);
    }
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const t = tileAt(s, x, y);
        if (t === "wall" && !furnished.has(y * s.width + x)) drawWall(ctx, x * cell, y * cell, cell, this.theme);
        else drawFloor(ctx, x * cell, y * cell, cell, x, y, this.theme);
      }
    }
    for (const p of s.props) drawProp(ctx, p, cell);
    this.backgroundCanvas = canvas;
    this.backgroundKey = key;
    return canvas;
  }

  /** Scale for something that just appeared: grows past full size, then settles. */
  private popScale(at: Point, now: number): number {
    const pop = this.pops.find((p) => p.at.x === at.x && p.at.y === at.y);
    if (!pop || this.reducedMotion) return 1;
    const t = clamp01((now - pop.start) / POP_MS);
    return t < 0.6 ? easeOut(t / 0.6) * 1.15 : 1.15 - 0.15 * ((t - 0.6) / 0.4);
  }
}
