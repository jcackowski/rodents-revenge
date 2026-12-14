import { PROPS } from "./props.ts";
import type { Cat, Dir, Level, Point, Prop, State, Tile } from "./types.ts";

export const CHEESE_POINTS = 100;
export const LEVEL_BONUS = 500;
export const START_LIVES = 3;
export const CAUGHT_MS = 1500;
export const WAVE_DELAY_MS = 3000;
/** Cats arrive at least this many cells (in any direction) from the mouse, where the board allows. */
export const SPAWN_DISTANCE = 6;
/** After this long pushing against something that won't move, the mouse starts to turn red. */
export const HEAT_START_MS = 1500;
/** After this long, it bursts. */
export const OVERHEAT_MS = 3500;
/** How long play stops while it bursts. */
export const OVERHEATED_MS = 1500;
/**
 * Bumps closer together than this count as one unbroken push. Holding a direction bumps every 200 ms, then
 * every 120 ms.
 */
export const STRAIN_GAP_MS = 250;

const DIRS: Record<Dir, Point> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const NEIGHBOURS: Point[] = [
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: -1, y: 1 },
  { x: 0, y: 1 },
  { x: 1, y: 1 },
];

export interface GameOptions {
  catInterval: number;
  seed?: number;
  lives?: number;
  score?: number;
}

/** Reads a level's rows into a new game, with its first wave of cats on the board. */
export function createGame(level: Level, levelIndex: number, options: GameOptions): State {
  const height = level.rows.length;
  const width = level.rows[0].length;
  const tiles: Tile[] = [];
  let start: Point | null = null;
  level.rows.forEach((row, y) => {
    if (row.length !== width) throw new Error(`Level "${level.name}" row ${y} is ${row.length} wide, not ${width}`);
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      if (ch === "#") tiles.push("wall");
      else if (ch === "o") tiles.push("block");
      else if (ch === ".") tiles.push("floor");
      else if (ch === "+") tiles.push("wall");
      else if (ch === "M") {
        tiles.push("floor");
        start = { x, y };
      } else throw new Error(`Level "${level.name}" has unknown tile "${ch}" at ${x},${y}`);
    }
  });
  if (!start) throw new Error(`Level "${level.name}" has no mouse start (M)`);
  const props = level.props ?? [];
  checkProps(level, props, width);
  const s: State = {
    width,
    height,
    tiles,
    props: props.map((p) => ({ ...p })),
    mouse: { ...(start as Point) },
    start,
    cats: [],
    nextCatId: 1,
    lives: options.lives ?? START_LIVES,
    score: options.score ?? 0,
    levelIndex,
    wave: 0,
    waves: [...level.waves],
    phase: "playing",
    strain: 0,
    sinceBump: Infinity,
    timer: 0,
    spawnTimer: null,
    lastWaveTrapped: false,
    catClock: 0,
    catInterval: options.catInterval,
    seed: (options.seed ?? Date.now()) >>> 0,
    events: [],
  };
  spawnWave(s, s.waves[0]);
  return s;
}

/** Throws unless the furniture covers exactly the level's `+` cells, each cell once. */
function checkProps(level: Level, props: Prop[], width: number): void {
  const covered = new Set<number>();
  for (const p of props) {
    const { w, h } = PROPS[p.kind];
    for (let y = p.y; y < p.y + h; y++) {
      for (let x = p.x; x < p.x + w; x++) {
        if (level.rows[y]?.[x] !== "+") throw new Error(`Level "${level.name}": ${p.kind} at ${p.x},${p.y} covers ${x},${y}, which isn't marked +`);
        if (covered.has(y * width + x)) throw new Error(`Level "${level.name}": two pieces of furniture cover ${x},${y}`);
        covered.add(y * width + x);
      }
    }
  }
  level.rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === "+" && !covered.has(y * width + x)) throw new Error(`Level "${level.name}": ${x},${y} is marked + but has no furniture`);
    }),
  );
}

export function tileAt(s: State, x: number, y: number): Tile {
  if (x < 0 || y < 0 || x >= s.width || y >= s.height) return "wall";
  return s.tiles[y * s.width + x];
}

function setTile(s: State, x: number, y: number, t: Tile): void {
  s.tiles[y * s.width + x] = t;
}

export function catAt(s: State, x: number, y: number): Cat | undefined {
  return s.cats.find((c) => c.x === x && c.y === y);
}

function clone(s: State): State {
  return {
    ...s,
    tiles: s.tiles.slice(),
    props: s.props.map((p) => ({ ...p })),
    mouse: { ...s.mouse },
    start: { ...s.start },
    cats: s.cats.map((c) => ({ ...c })),
    waves: s.waves.slice(),
    events: [],
  };
}

/** Mulberry32: a small seeded generator, so games and tests can be replayed. */
function random(s: State): number {
  s.seed = (s.seed + 0x6d2b79f5) >>> 0;
  let t = s.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const chebyshev = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const dist2 = (a: Point, b: Point) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

/**
 * The cells around `p` a cat could move into: floor with no other cat on it. The mouse's cell counts.
 * A diagonal move needs one of the two cells beside it open: a cat can't squeeze between two corners.
 */
function freeAround(s: State, p: Point): Point[] {
  const out: Point[] = [];
  for (const d of NEIGHBOURS) {
    const x = p.x + d.x;
    const y = p.y + d.y;
    if (tileAt(s, x, y) !== "floor" || catAt(s, x, y)) continue;
    if (d.x !== 0 && d.y !== 0 && tileAt(s, p.x + d.x, p.y) !== "floor" && tileAt(s, p.x, p.y + d.y) !== "floor") continue;
    out.push({ x, y });
  }
  return out;
}

/** Moves the mouse one cell, pushing a line of blocks ahead of it if the cell past the line is clear. */
export function move(prev: State, dir: Dir): State {
  if (prev.phase !== "playing") return prev;
  const s = clone(prev);
  const d = DIRS[dir];
  const from = { ...s.mouse };
  const to = { x: from.x + d.x, y: from.y + d.y };
  const target = tileAt(s, to.x, to.y);

  if (catAt(s, to.x, to.y)) {
    s.events.push({ type: "bump", at: to });
    return s;
  }
  if (target === "wall") {
    strain(s, to);
    return s;
  }

  if (target === "block") {
    let end = { ...to };
    let length = 0;
    while (tileAt(s, end.x, end.y) === "block") {
      end = { x: end.x + d.x, y: end.y + d.y };
      length++;
    }
    if (catAt(s, end.x, end.y)) {
      s.events.push({ type: "bump", at: to });
      return s;
    }
    if (tileAt(s, end.x, end.y) !== "floor") {
      strain(s, to);
      return s;
    }
    setTile(s, end.x, end.y, "block");
    setTile(s, to.x, to.y, "floor");
    s.mouse = to;
    relax(s);
    s.events.push({ type: "push", from: to, to: end, length });
    updateSleep(s);
    return s;
  }

  s.mouse = to;
  relax(s);
  s.events.push({ type: "step", from, to });
  if (target === "cheese") {
    setTile(s, to.x, to.y, "floor");
    s.score += CHEESE_POINTS;
    s.events.push({ type: "eat", at: to, points: CHEESE_POINTS });
    if (s.lastWaveTrapped && !s.tiles.includes("cheese")) levelClear(s);
  }
  return s;
}

/** A bump against something that won't move, which keeps the mouse straining. */
function strain(s: State, at: Point): void {
  s.sinceBump = 0;
  s.events.push({ type: "bump", at });
}

function relax(s: State): void {
  s.strain = 0;
  s.sinceBump = Infinity;
}

/** How red the mouse is from straining: 0 until `HEAT_START_MS`, rising to 1 as it's about to burst. */
export function heat(s: State): number {
  return Math.min(1, Math.max(0, (s.strain - HEAT_START_MS) / (OVERHEAT_MS - HEAT_START_MS)));
}

/** Advances time: cat moves, the caught and overheated pauses, the mouse's strain, and waves arriving. */
export function tick(prev: State, dt: number): State {
  if (prev.phase === "level-clear" || prev.phase === "game-over") return prev;
  const s = clone(prev);

  if (s.phase === "overheated") {
    s.timer -= dt;
    if (s.timer <= 0) {
      s.phase = "playing";
      s.catClock = 0;
      s.events.push({ type: "respawn", at: { ...s.mouse } });
    }
    return s;
  }

  if (s.phase === "caught") {
    s.timer -= dt;
    if (s.timer <= 0) {
      if (s.lives <= 0) {
        s.phase = "game-over";
        s.events.push({ type: "game-over" });
      } else {
        respawn(s);
      }
    }
    return s;
  }

  s.sinceBump += dt;
  if (s.sinceBump <= STRAIN_GAP_MS) s.strain += dt;
  else s.strain = 0;
  if (s.strain >= OVERHEAT_MS) {
    relax(s);
    s.phase = "overheated";
    s.timer = OVERHEATED_MS;
    s.events.push({ type: "overheat", at: { ...s.mouse } });
    return s;
  }

  s.catClock += dt;
  if (s.spawnTimer !== null) {
    s.spawnTimer -= dt;
    if (s.spawnTimer <= 0) {
      s.spawnTimer = null;
      s.wave++;
      spawnWave(s, s.waves[s.wave]);
    }
  }

  while (s.catClock >= s.catInterval && s.phase === "playing") {
    s.catClock -= s.catInterval;
    moveCats(s);
  }
  return s;
}

function moveCats(s: State): void {
  for (const cat of s.cats) {
    const free = freeAround(s, cat);
    if (free.length === 0) continue;
    const from = { x: cat.x, y: cat.y };
    const onMouse = free.find((p) => p.x === s.mouse.x && p.y === s.mouse.y);
    let to: Point;
    if (onMouse) {
      to = onMouse;
    } else {
      const best = free.reduce((a, b) => (dist2(b, s.mouse) < dist2(a, s.mouse) ? b : a));
      to = dist2(best, s.mouse) < dist2(cat, s.mouse) ? best : free[Math.floor(random(s) * free.length)];
    }
    cat.x = to.x;
    cat.y = to.y;
    s.events.push({ type: "cat-move", id: cat.id, from, to });
    if (onMouse) {
      catch_(s);
      return;
    }
  }
  updateSleep(s);
}

/**
 * Cats that are trapped: groups of touching cats (diagonals count) with no open floor next to any of them.
 * A cat whose only way out is past another cat isn't trapped while that cat can still move.
 */
function trappedCats(s: State): Set<number> {
  const trapped = new Set<number>();
  const grouped = new Set<number>();
  for (const first of s.cats) {
    if (grouped.has(first.id)) continue;
    const group: Cat[] = [];
    const queue = [first];
    grouped.add(first.id);
    while (queue.length > 0) {
      const cat = queue.pop()!;
      group.push(cat);
      for (const other of s.cats) {
        if (!grouped.has(other.id) && chebyshev(cat, other) === 1) {
          grouped.add(other.id);
          queue.push(other);
        }
      }
    }
    if (group.every((c) => freeAround(s, c).length === 0)) group.forEach((c) => trapped.add(c.id));
  }
  return trapped;
}

/** Marks cats asleep or awake by whether they're trapped, and turns a fully asleep wave into cheese. */
function updateSleep(s: State): void {
  const trapped = trappedCats(s);
  for (const cat of s.cats) {
    const stuck = trapped.has(cat.id);
    if (stuck && !cat.asleep) {
      cat.asleep = true;
      s.events.push({ type: "cat-asleep", id: cat.id, at: { x: cat.x, y: cat.y } });
    } else if (!stuck && cat.asleep) {
      cat.asleep = false;
      s.events.push({ type: "cat-woke", id: cat.id, at: { x: cat.x, y: cat.y } });
    }
  }
  if (s.cats.length > 0 && s.cats.every((c) => c.asleep)) {
    const at = s.cats.map((c) => ({ x: c.x, y: c.y }));
    for (const p of at) setTile(s, p.x, p.y, "cheese");
    s.cats = [];
    s.events.push({ type: "cheese", at });
    if (s.wave < s.waves.length - 1) s.spawnTimer = WAVE_DELAY_MS;
    else s.lastWaveTrapped = true;
  }
}

function catch_(s: State): void {
  s.phase = "caught";
  s.timer = CAUGHT_MS;
  s.lives--;
  s.events.push({ type: "caught", at: { ...s.mouse } });
}

/** Puts the mouse back on the floor cell nearest its start that has no cat within two cells. */
function respawn(s: State): void {
  let best: Point | null = null;
  let bestD = Infinity;
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      if (tileAt(s, x, y) !== "floor") continue;
      const p = { x, y };
      if (s.cats.some((c) => chebyshev(c, p) <= 2)) continue;
      const d = dist2(p, s.start);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
  }
  s.mouse = best ?? { ...s.start };
  relax(s);
  s.phase = "playing";
  s.catClock = 0;
  s.events.push({ type: "respawn", at: { ...s.mouse } });
}

function spawnWave(s: State, count: number): void {
  const at: Point[] = [];
  for (let i = 0; i < count; i++) {
    const cells: { p: Point; d: number }[] = [];
    for (let y = 0; y < s.height; y++) {
      for (let x = 0; x < s.width; x++) {
        const p = { x, y };
        if (tileAt(s, x, y) !== "floor" || catAt(s, x, y) || (x === s.mouse.x && y === s.mouse.y)) continue;
        if (freeAround(s, p).length === 0) continue;
        cells.push({ p, d: chebyshev(p, s.mouse) });
      }
    }
    if (cells.length === 0) break;
    const far = cells.filter((c) => c.d >= SPAWN_DISTANCE);
    const pool = far.length > 0 ? far : cells.filter((c) => c.d === Math.max(...cells.map((k) => k.d)));
    const p = pool[Math.floor(random(s) * pool.length)].p;
    s.cats.push({ id: s.nextCatId++, x: p.x, y: p.y, asleep: false });
    at.push(p);
  }
  s.catClock = 0;
  s.events.push({ type: "wave", at });
}

/** Ends the level once the last wave is trapped, leaving any uneaten cheese unscored. */
export function finishLevel(prev: State): State {
  if (!prev.lastWaveTrapped || (prev.phase !== "playing" && prev.phase !== "overheated")) return prev;
  const s = clone(prev);
  levelClear(s);
  return s;
}

/** The level is over. Only cheese the mouse ate scores; what's left on the board is forfeit. */
function levelClear(s: State): void {
  s.phase = "level-clear";
  s.score += LEVEL_BONUS;
  s.events.push({ type: "level-clear", bonus: LEVEL_BONUS });
}

/** Mirrors the board across its diagonal, for showing a landscape level on a portrait screen. */
export function transpose(prev: State): State {
  const s = clone(prev);
  s.width = prev.height;
  s.height = prev.width;
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) s.tiles[y * s.width + x] = prev.tiles[x * prev.width + y];
  }
  const flip = (p: Point) => ({ x: p.y, y: p.x });
  s.mouse = flip(prev.mouse);
  s.start = flip(prev.start);
  s.cats = prev.cats.map((c) => ({ ...c, ...flip(c) }));
  s.props = prev.props.map((p) => ({ kind: PROPS[p.kind].turned, ...flip(p) }));
  return s;
}
