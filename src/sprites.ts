import { PROPS } from "./game/props.ts";
import type { Dir, Prop } from "./game/types.ts";
import { PROP_ART } from "./props-art.ts";
import type { Theme } from "./themes.ts";

/** Sprites are 16 by 16 art pixels, drawn at a whole number of device pixels per art pixel. */
export const SPRITE_PX = 16;

export const PALETTE: Record<string, string> = {
  k: "#2b1b3a", // outline, plum ink
  e: "#2b1b3a", // eyes
  g: "#d9d3e6", // mouse fur
  G: "#a99fc0", // mouse shade
  p: "#ff9fb2", // pink: ears, nose, tail
  w: "#f4f1fa", // white: highlight, cat belly
  c: "#474158", // cat fur, black with a plum tint so the outline still shows
  u: "#6c6584", // cat fur sheen
  i: "#2f2a3c", // cat fur shade
  a: "#ff8fb0", // collar
  t: "#ffd45c", // collar bell
  C: "#6d7697", // cat stripes and shade
  r: "#ff9fb2", // cat ear and nose
  y: "#c9f27a", // cat eyes
  Y: "#e0a92a", // cheese shade
  o: "#d18f17", // cheese holes
  q: "#ffd45c", // cheese
  h: "#f2c27a", // crate highlight
  H: "#d99a55", // crate plank
  d: "#a8692f", // crate gap
  D: "#7d4a22", // crate shade
  n: "#5a3a1e", // crate nail
  s: "#7486b8", // wall highlight
  S: "#4a5a8c", // wall stone
  m: "#33406a", // wall mortar
  f: "#f6ead0", // cream: fridge, radio cloth, plates
  F: "#d6c39e", // cream shade
  j: "#9fd8e6", // glass and screens
  J: "#5f93ad", // glass shade
  b: "#4fb3a9", // teal upholstery and pots
  B: "#2f7f7a", // teal shade
  v: "#f48ca3", // pink sofa
  V: "#c95f7c", // pink shade
  z: "#e3e9f0", // chrome
  Z: "#8d9bb0", // chrome shade
  l: "#6dbb5e", // leaves
  L: "#3f8048", // leaf shade
  x: "#e2554f", // red
  X: "#a8323a", // red shade
  "~": "rgb(43 27 58 / 0.22)", // soft shadow on the floor
};

export const ART: Record<string, string[]> = {
  mouse: [
    "................",
    "................",
    "................",
    "........kkk.....",
    ".......kpppk....",
    ".......kpppk.kk.",
    ".....kkkkpkkkgk.",
    "....kgggggggwekk",
    "...kgggggggggggp",
    "...kggggggggggk.",
    "..kggggggggggGk.",
    ".pkGgggggggGGk..",
    "p.kGGGGGGGGGk...",
    "p..kpk...kpk....",
    ".pp.............",
    "................",
  ],
  cat: [
    "................",
    "..kk............",
    ".kcck....k...k..",
    "kckk....kuk.kuk.",
    "kck.....kucccuck",
    "kck.....kccwccck",
    "kck.....kcywycck",
    "kck.....kcwwwrk.",
    ".kckkkkkkcwaawk.",
    "..kuuuuuuucwtwk.",
    "..kcccccccccwwk.",
    "..kccccccccccck.",
    "..kiiiiiiiiiiik.",
    ".kck.kck.kck.kck",
    ".kwk.kwk.kwk.kwk",
    ".kkk.kkk.kkk.kkk",
  ],
  /** The cat mid-stride, shown halfway through each step. */
  catStep: [
    "................",
    "..kk............",
    ".kcck....k...k..",
    "kckk....kuk.kuk.",
    "kck.....kucccuck",
    "kck.....kccwccck",
    "kck.....kcywycck",
    "kck.....kcwwwrk.",
    ".kckkkkkkcwaawk.",
    "..kuuuuuuucwtwk.",
    "..kcccccccccwwk.",
    "..kccccccccccck.",
    "..kiiiiiiiiiiik.",
    "...kckck.kckck..",
    "...kwkwk.kwkwk..",
    "...kkkkk.kkkkk..",
  ],
  catAsleep: [
    "................",
    "................",
    "................",
    "................",
    ".........k...k..",
    "........kck.kck.",
    "....kkkkcrckcrck",
    "..kkcCcCCccccckk",
    ".kccCcccccccccck",
    "kcccccccceeceeck",
    "kCcCcccccccrccck",
    "kCCccccccccccck.",
    "kCkkkkkkkkkkkk..",
    "kCcCCcCCcCCwwk..",
    ".kkkkkkkkkkkk...",
    "................",
  ],
  cheese: [
    "................",
    "................",
    "................",
    "................",
    "............kk..",
    "..........kkqqk.",
    "........kkqqqqk.",
    "......kkqqqoqqk.",
    "....kkqqqqqqqqk.",
    "..kkqqqqqqqqqqk.",
    ".kqqqqqoqqqqqqk.",
    ".kqqqqqqqqqoqqk.",
    ".kqqoqqqqqqqqqk.",
    ".kYYYYYYYoYYYYk.",
    "..kkkkkkkkkkkk..",
    "................",
  ],
  block: [
    ".kkkkkkkkkkkkkk.",
    "khhhhhhhhhhhhhhk",
    "khnHHHHHHHHHHndk",
    "khHHHHHHHHHHHHdk",
    "kdddddddddddddDk",
    "khHHHHHHHHHHHHdk",
    "khHHHHHHHHHHHHdk",
    "khHHHHHHHHHHHHdk",
    "kdddddddddddddDk",
    "khHHHHHHHHHHHHdk",
    "khHHHHHHHHHHHHdk",
    "khHHHHHHHHHHHHdk",
    "kdddddddddddddDk",
    "khnHHHHHHHHHHndk",
    "kDDDDDDDDDDDDDDk",
    ".kkkkkkkkkkkkkk.",
  ],
  wall: [
    "sssssssmsssssssm",
    "SSSSSSSmSSSSSSSm",
    "SSSSSSSmSSSSSSSm",
    "SSSSSSSmSSSSSSSm",
    "SSSSSSSmSSSSSSSm",
    "SSSSSSSmSSSSSSSm",
    "SSSSSSSmSSSSSSSm",
    "mmmmmmmmmmmmmmmm",
    "sssmsssssssmssss",
    "SSSmSSSSSSSmSSSS",
    "SSSmSSSSSSSmSSSS",
    "SSSmSSSSSSSmSSSS",
    "SSSmSSSSSSSmSSSS",
    "SSSmSSSSSSSmSSSS",
    "SSSmSSSSSSSmSSSS",
    "mmmmmmmmmmmmmmmm",
  ],
};

type Sprite = HTMLCanvasElement;
const cache = new Map<string, Sprite>();

/** A sprite as a canvas, drawn once. `colours` replaces palette entries, for the walls of each theme. */
function sprite(name: string, colours: Record<string, string> = {}, key = name): Sprite {
  let c = cache.get(key);
  if (c) return c;
  const rows = ART[name] ?? PROP_ART[name as keyof typeof PROP_ART];
  c = document.createElement("canvas");
  c.width = rows[0].length;
  c.height = rows.length;
  const ctx = c.getContext("2d")!;
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      if (ch === ".") return;
      ctx.fillStyle = colours[ch] ?? PALETTE[ch];
      ctx.fillRect(x, y, 1, 1);
    });
  });
  cache.set(key, c);
  return c;
}

/** The theme's floor, the same for a cell every frame: checks, or a basketweave of short boards. */
export function drawFloor(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, gx: number, gy: number, theme: Theme): void {
  const u = cell / SPRITE_PX;
  const odd = (gx + gy) % 2 === 1;
  ctx.fillStyle = odd ? theme.floorB : theme.floorA;
  ctx.fillRect(x, y, cell, cell);
  if (theme.pattern === "weave") {
    // Three boards a tile, running across on even tiles and down on odd ones.
    ctx.fillStyle = theme.seam;
    for (const at of [5, 10]) {
      if (odd) ctx.fillRect(x + at * u, y, u, cell);
      else ctx.fillRect(x, y + at * u, cell, u);
    }
    ctx.fillRect(x, y + cell - u, cell, u);
    ctx.fillRect(x + cell - u, y, u, cell);
  }
  ctx.fillStyle = theme.fleck;
  let h = (gx * 73856093) ^ (gy * 19349663);
  for (let i = 0; i < 3; i++) {
    h = (h * 1103515245 + 12345) & 0x7fffffff;
    const fx = h % 14;
    const fy = (h >> 8) % 14;
    ctx.fillRect(x + (fx + 1) * u, y + (fy + 1) * u, u, u);
  }
}

export function drawWall(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, theme: Theme): void {
  ctx.drawImage(sprite("wall", theme.wall, `wall:${theme.name}`), x, y, cell, cell);
}

/** Furniture fills its cells exactly; `cell` is the size of one cell. */
export function drawProp(ctx: CanvasRenderingContext2D, p: Prop, cell: number): void {
  const { w, h } = PROPS[p.kind];
  ctx.drawImage(sprite(p.kind), p.x * cell, p.y * cell, w * cell, h * cell);
}

export function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number): void {
  ctx.drawImage(sprite("block"), x, y, cell, cell);
}

function drawScaled(ctx: CanvasRenderingContext2D, img: Sprite, x: number, y: number, cell: number, sx: number, sy: number, flip = false): void {
  ctx.save();
  // Scale about the bottom centre, so things grow up from the floor.
  ctx.translate(x + cell / 2, y + cell);
  ctx.scale(flip ? -sx : sx, sy);
  ctx.drawImage(img, -cell / 2, -cell, cell, cell);
  ctx.restore();
}

export function drawCheese(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, scale: number): void {
  drawScaled(ctx, sprite("cheese"), x, y, cell, scale, scale);
}

/**
 * The two cats' coats, alternating by cat: a black cat with a pink collar and bell, and a black-and-white
 * tuxedo. Both share the same art; the white patches (`w`) and collar (`a`, `t`) are recoloured.
 */
const COATS: Record<string, string>[] = [
  { w: PALETTE.c, C: PALETTE.u },
  { a: PALETTE.w, t: PALETTE.w, C: PALETTE.u },
];

export function drawCat(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cell: number,
  asleep: boolean,
  now: number,
  scale: number,
  id: number,
  still: boolean,
  facing: "left" | "right" = "right",
  stepping = false,
): void {
  const u = cell / SPRITE_PX;
  const coat = id % COATS.length;
  if (asleep) {
    const breathe = still ? 1 : 1 + 0.04 * Math.sin(now / 500 + id);
    drawScaled(ctx, sprite("catAsleep", COATS[coat], `catAsleep:${coat}`), x, y, cell, scale, scale * breathe);
    const t = still ? 0.5 : ((now / 1400 + id * 0.37) % 1);
    ctx.globalAlpha = still ? 1 : Math.sin(t * Math.PI);
    ctx.font = `900 ${Math.round(cell * 0.42)}px ui-rounded, system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = Math.max(2, u * 1.5);
    ctx.strokeStyle = "#2b1b3a";
    ctx.fillStyle = "#fff6e0";
    const zx = x + cell * (0.7 + t * 0.15);
    const zy = y + cell * (0.35 - t * 0.3);
    ctx.strokeText("z", zx, zy);
    ctx.fillText("z", zx, zy);
    ctx.globalAlpha = 1;
    return;
  }
  // Standing still, a one-art-pixel hop every so often, out of step between cats. The art leaves its
  // top row empty, so the hop stays inside the cell.
  const hop = still || stepping ? 0 : Math.sin(now / 160 + id * 2) > 0.6 ? u : 0;
  const name = stepping ? "catStep" : "cat";
  drawScaled(ctx, sprite(name, COATS[coat], `${name}:${coat}`), x, y - hop, cell, scale, scale, facing === "left");
}

let lastFacing: "left" | "right" = "right";

/** `stride` runs 0 to 1 to 0 over a step: the mouse hops and stretches. */
export function drawMouse(ctx: CanvasRenderingContext2D, x: number, y: number, cell: number, facing: Dir, stride: number): void {
  if (facing === "left" || facing === "right") lastFacing = facing;
  const lift = stride * cell * 0.14;
  drawScaled(ctx, sprite("mouse"), x, y - lift, cell, 1 + stride * 0.06, 1 - stride * 0.04, lastFacing === "left");
}

/** The mouse turned by `angle` radians about its middle at (`cx`, `cy`), for the caught explosion. */
export function drawMouseSpinning(ctx: CanvasRenderingContext2D, cx: number, cy: number, cell: number, angle: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  if (lastFacing === "left") ctx.scale(-1, 1);
  ctx.drawImage(sprite("mouse"), -cell / 2, -cell / 2, cell, cell);
  ctx.restore();
}
