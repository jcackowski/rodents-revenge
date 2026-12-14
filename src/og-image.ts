// Dev-only page (og.html): the 1200x630 link-preview card, saved to public/og-image.png by docs/og-image.js.
// The title and tagline on plum fill the left third; a stretch of mint floor with the game's sprites fills the rest.
import { THEMES } from "./themes.ts";
import { drawBlock, drawCat, drawCheese, drawFloor, drawMouse } from "./sprites.ts";

const H = 630;
const PANE = 400;
const CELL = 96;
const FONT = `ui-rounded, "SF Pro Rounded", "Nunito", "Varela Round", system-ui, sans-serif`;

// M mouse, Q cheese, B crate, c/d black and tuxedo cats awake, z a black cat asleep in its box of crates.
const FLOOR = [
  "...B.....",
  "..QM.BB..",
  ".......c.",
  ".BBB.....",
  ".BzB...d.",
  ".BBB.....",
  ".........",
];

const canvas = document.getElementById("og") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;
ctx.imageSmoothingEnabled = false;

const top = (H - FLOOR.length * CELL) / 2;
for (let gy = 0; gy < FLOOR.length; gy++) {
  for (let gx = 0; gx < FLOOR[gy].length; gx++) {
    const x = PANE + gx * CELL;
    const y = top + gy * CELL;
    drawFloor(ctx, x, y, CELL, gx, gy, THEMES[0]);
  }
}
FLOOR.forEach((row, gy) =>
  [...row].forEach((ch, gx) => {
    const x = PANE + gx * CELL;
    const y = top + gy * CELL;
    if (ch === "B") drawBlock(ctx, x, y, CELL);
    else if (ch === "M") drawMouse(ctx, x, y, CELL, "right", 0);
    else if (ch === "Q") drawCheese(ctx, x, y, CELL, 1);
    else if (ch === "c" || ch === "d") drawCat(ctx, x, y, CELL, false, 0, 1, ch === "c" ? 0 : 1, true, "left");
    else if (ch === "z") drawCat(ctx, x, y, CELL, true, 0, 1, 0, true);
  }),
);

ctx.fillStyle = "#2b1b3a";
ctx.fillRect(0, 0, PANE, H);
ctx.fillStyle = "#57406f";
ctx.fillRect(PANE - 6, 0, 6, H);

const cx = (PANE - 6) / 2;
ctx.textAlign = "center";
ctx.font = `900 100px ${FONT}`;
// The title's longer word spans 300px, whatever width the installed font gives it.
const size = Math.floor((100 * 300) / ctx.measureText("Whisker").width);
const tagline = ["Push crates to trap", "the cats, then eat", "the cheese."];
const titleH = size * 1.95;
let y = (H - (120 + titleH + 40 + tagline.length * 40)) / 2;

drawMouse(ctx, cx - 48, y, 96, "right", 0);
y += 120;

ctx.font = `900 ${size}px ${FONT}`;
for (const [word, at] of [["Whisker", 0.78], ["Trap", 1.73]] as const) {
  ctx.fillStyle = "#d9a521";
  ctx.fillText(word, cx, y + size * at + size * 0.07);
  ctx.fillStyle = "#ffd45c";
  ctx.fillText(word, cx, y + size * at);
}
y += titleH + 52;

ctx.font = `600 30px ${FONT}`;
ctx.fillStyle = "#e7d9f0";
for (const line of tagline) {
  ctx.fillText(line, cx, y);
  y += 40;
}

document.body.dataset.ready = "1";
