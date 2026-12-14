import { PALETTE, SPRITE_PX } from "./sprites.ts";

/** A nervous sweat drop, drawn over a character's cell. Rows of palette keys; `.` is clear. */
const DROP = ["..k..", ".kjk.", "kwjjk", "kjjJk", ".kkk."];
/** The drop as it first beads up, before it swells to full size. */
const BEAD = [".k.", "kwk", "kJk", ".k."];

/** One bead-swell-slide cycle, in milliseconds. */
export const SWEAT_CYCLE_MS = 700;
/** How far the drop slides down over a cycle, in art pixels. */
const SLIDE = 4;

/**
 * A sweat drop that beads up, swells, and slides down `SLIDE` art pixels, then starts again. `x`, `y` is the
 * cell's top-left in device pixels; `ax`, `ay` is where the full drop starts, in art pixels for a sprite
 * facing right, moved to the mirrored place when `flip`. `t` runs 0 to 1 over a cycle; `still` draws one
 * unmoving drop.
 */
export function drawSweat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  ax: number,
  ay: number,
  flip: boolean,
  t: number,
  still: boolean,
): void {
  if (still) return pixels(ctx, DROP, x, y, cell, ax, ay + 1, flip);
  const phase = ((t % 1) + 1) % 1;
  if (phase < 0.25) return pixels(ctx, BEAD, x, y, cell, ax + 1, ay + 1, flip);
  const slide = Math.min(SLIDE, Math.floor(((phase - 0.25) / 0.75) * (SLIDE + 1)));
  pixels(ctx, DROP, x, y, cell, ax, ay + slide, flip);
}

function pixels(ctx: CanvasRenderingContext2D, rows: string[], x: number, y: number, cell: number, ax: number, ay: number, flip: boolean): void {
  const u = cell / SPRITE_PX;
  const w = rows[0].length;
  rows.forEach((row, ry) =>
    [...row].forEach((ch, rx) => {
      if (ch === ".") return;
      ctx.fillStyle = PALETTE[ch];
      // Only the drop's place mirrors, not its pixels: the shine stays on the lit left side.
      const px = (flip ? SPRITE_PX - ax - w : ax) + rx;
      ctx.fillRect(x + px * u, y + (ay + ry) * u, u, u);
    }),
  );
}
