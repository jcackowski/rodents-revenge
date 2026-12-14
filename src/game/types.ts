import type { PropKind } from "./props.ts";

/** Furniture counts as "wall": nothing moves through it. */
export type Tile = "floor" | "wall" | "block" | "cheese";

export type Dir = "up" | "down" | "left" | "right";

export interface Point {
  x: number;
  y: number;
}

export interface Cat extends Point {
  id: number;
  asleep: boolean;
}

/**
 * playing: normal play. caught: the mouse was just caught; play resumes when `timer` runs out.
 * overheated: the mouse pushed against something immovable for too long and burst, a joke that costs
 * nothing; play resumes where it was when `timer` runs out. level-clear and game-over wait for the player.
 */
export type Phase = "playing" | "caught" | "overheated" | "level-clear" | "game-over";

export type GameEvent =
  | { type: "step"; from: Point; to: Point }
  | { type: "push"; from: Point; to: Point; length: number }
  | { type: "bump"; at: Point }
  | { type: "cat-move"; id: number; from: Point; to: Point }
  | { type: "cat-asleep"; id: number; at: Point }
  | { type: "cat-woke"; id: number; at: Point }
  | { type: "cheese"; at: Point[] }
  | { type: "eat"; at: Point; points: number }
  | { type: "caught"; at: Point }
  | { type: "overheat"; at: Point }
  | { type: "respawn"; at: Point }
  | { type: "wave"; at: Point[] }
  | { type: "level-clear"; bonus: number }
  | { type: "game-over" };

export interface Prop {
  kind: PropKind;
  /** Top-left cell. */
  x: number;
  y: number;
}

export interface Level {
  name: string;
  /** Rows of: `#` wall, `o` block, `.` floor, `M` mouse start (on floor), `+` a cell of furniture. */
  rows: string[];
  /** The furniture, which must cover exactly the `+` cells. */
  props?: Prop[];
  /** Cats in each wave, in order. */
  waves: number[];
}

export interface State {
  width: number;
  height: number;
  /** Row-major, `width * height`. */
  tiles: Tile[];
  props: Prop[];
  mouse: Point;
  start: Point;
  cats: Cat[];
  nextCatId: number;
  lives: number;
  score: number;
  levelIndex: number;
  /** Index into `waves` of the wave on the board, or the last wave sent. */
  wave: number;
  waves: number[];
  phase: Phase;
  /** Milliseconds of unbroken pushing against a wall, furniture or a jammed line of blocks. */
  strain: number;
  /** Milliseconds since the mouse last bumped into something that won't move. */
  sinceBump: number;
  /** Milliseconds left in the `caught` or `overheated` phase. */
  timer: number;
  /** Milliseconds until the next wave arrives, or null when none is due. */
  spawnTimer: number | null;
  /**
   * The last wave has turned to cheese and no cats are left. The level ends when the mouse eats the last
   * piece or the player finishes it with `finishLevel`.
   */
  lastWaveTrapped: boolean;
  /** Milliseconds since the cats last moved. */
  catClock: number;
  /** Milliseconds between cat moves. */
  catInterval: number;
  /** Seed for the random number generator, advanced on each draw. */
  seed: number;
  /** What happened during the last call that returned this state. */
  events: GameEvent[];
}
