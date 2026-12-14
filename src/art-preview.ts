// Dev-only page (art.html): every sprite and piece of furniture on the floor, at the scale used on an iPad.
import { PROPS, type PropKind } from "./game/props.ts";
import { THEMES } from "./themes.ts";
import { CAT_SWEAT, SPRITE_PX, drawBlock, drawCat, drawCheese, drawFloor, drawMouse, drawProp } from "./sprites.ts";
import { drawSweat } from "./sweat.ts";

const CELL = SPRITE_PX * 4;
const root = document.getElementById("art")!;

/** `zoom` shows the piece larger than in the game, for close work on the art. */
function figure(label: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, zoom = 1): void {
  const fig = document.createElement("figure");
  const canvas = document.createElement("canvas");
  canvas.width = w * CELL;
  canvas.height = h * CELL;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) drawFloor(ctx, x * CELL, y * CELL, CELL, x, y, THEMES[0]);
  draw(ctx);
  canvas.style.width = `${canvas.width * zoom}px`;
  const cap = document.createElement("figcaption");
  cap.textContent = label;
  fig.append(canvas, cap);
  root.append(fig);
}

for (const kind of Object.keys(PROPS) as PropKind[]) {
  const { w, h } = PROPS[kind];
  figure(`${kind} ${w}×${h}`, w, h, (ctx) => drawProp(ctx, { kind, x: 0, y: 0 }, CELL));
}
figure("cats close up: each coat standing, mid-stride, facing left, asleep", 8, 1, (ctx) => {
  for (const id of [0, 1]) {
    const x = id * 4 * CELL;
    drawCat(ctx, x, 0, CELL, false, 0, 1, id, true, "right");
    drawCat(ctx, x + CELL, 0, CELL, false, 0, 1, id, true, "right", true);
    drawCat(ctx, x + CELL * 2, 0, CELL, false, 0, 1, id, true, "left");
    drawCat(ctx, x + CELL * 3, 0, CELL, true, 0, 1, id, true);
  }
}, 2);
figure("crate, cheese, cat, cat asleep, mouse", 5, 1, (ctx) => {
  drawBlock(ctx, 0, 0, CELL);
  drawCheese(ctx, CELL, 0, CELL, 1);
  drawCat(ctx, CELL * 2, 0, CELL, false, 0, 1, 1, true);
  drawCat(ctx, CELL * 3, 0, CELL, true, 0, 1, 1, true);
  drawMouse(ctx, CELL * 4, 0, CELL, "right", 0);
});
// Two rows tall: the steam rises into the cell above.
figure("mouse overheating: 0%, 33%, 66%, 100% heat, facing right then left", 8, 2, (ctx) => {
  [0, 0.33, 0.66, 1].forEach((heat, i) => {
    drawMouse(ctx, CELL * i, CELL, CELL, "right", 0, heat);
    drawMouse(ctx, CELL * (i + 4), CELL, CELL, "left", 0, heat);
  });
}, 2);
figure("cats sweating while the mouse bursts: each coat facing right then left, four frames of the drop", 16, 2, (ctx) => {
  let col = 0;
  for (const id of [0, 1]) {
    for (const facing of ["right", "left"] as const) {
      for (const t of [0, 0.3, 0.6, 0.9]) {
        drawCat(ctx, CELL * col, CELL, CELL, false, 0, 1, id, true, facing);
        drawSweat(ctx, CELL * col, CELL, CELL, CAT_SWEAT.x, CAT_SWEAT.y, facing === "left", t, false);
        col++;
      }
    }
  }
});
