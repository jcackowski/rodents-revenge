import { describe, expect, it } from "vitest";
import {
  CAUGHT_MS,
  CHEESE_POINTS,
  HEAT_START_MS,
  LEVEL_BONUS,
  OVERHEATED_MS,
  OVERHEAT_MS,
  WAVE_DELAY_MS,
  createGame,
  finishLevel,
  heat,
  move,
  tick,
  tileAt,
  transpose,
} from "./rules.ts";
import type { Dir } from "./types.ts";
import { LEVELS } from "./levels.ts";
import type { Cat, Level, State } from "./types.ts";

const INTERVAL = 500;

/** A game from rows where `C` marks a cat on floor. Cats placed this way replace the spawned first wave. */
function game(rows: string[], waves = [0], cats: Partial<Cat>[] = []): State {
  const marked: Partial<Cat>[] = [];
  rows.forEach((r, y) => [...r].forEach((ch, x) => ch === "C" && marked.push({ x, y })));
  const level: Level = { name: "test", rows: rows.map((r) => r.replaceAll("C", ".")), waves };
  const s = createGame(level, 0, { catInterval: INTERVAL, seed: 1 });
  const all = [...marked, ...cats.filter((c) => !marked.some((m) => m.x === c.x && m.y === c.y))];
  s.cats = all.map((c, i) => ({ id: i + 1, x: 0, y: 0, asleep: false, ...c }));
  s.nextCatId = cats.length + 1;
  s.events = [];
  return s;
}

const row = (s: State, y: number) =>
  Array.from({ length: s.width }, (_, x) => {
    if (s.mouse.x === x && s.mouse.y === y) return "M";
    if (s.cats.some((c) => c.x === x && c.y === y)) return "C";
    return { floor: ".", wall: "#", block: "o", cheese: "c" }[tileAt(s, x, y)];
  }).join("");

describe("mouse moves", () => {
  it("steps onto floor", () => {
    const s = move(game(["#####", "#M..#", "#####"]), "right");
    expect(s.mouse).toEqual({ x: 2, y: 1 });
    expect(s.events[0].type).toBe("step");
  });

  it("bumps into walls and stays put", () => {
    const s = move(game(["#####", "#M..#", "#####"]), "up");
    expect(s.mouse).toEqual({ x: 1, y: 1 });
    expect(s.events[0].type).toBe("bump");
  });

  it("pushes a line of blocks into the space after it", () => {
    const s = move(game(["#######", "#Moo..#", "#######"]), "right");
    expect(row(s, 1)).toBe("#.Moo.#");
    expect(s.events[0]).toMatchObject({ type: "push", length: 2 });
  });

  it("can't push a line that ends at a wall", () => {
    const start = game(["######", "#Mooo#", "######"]);
    const s = move(start, "right");
    expect(row(s, 1)).toBe("#Mooo#");
    expect(s.events[0].type).toBe("bump");
  });

  it("can't push blocks onto a cat", () => {
    const s = move(game(["######", "#Mo..#", "######"], [0], [{ x: 3, y: 1 }]), "right");
    expect(row(s, 1)).toBe("#MoC.#");
  });

  it("can't walk into a cat", () => {
    const s = move(game(["#####", "#M..#", "#####"], [0], [{ x: 2, y: 1 }]), "right");
    expect(s.mouse).toEqual({ x: 1, y: 1 });
  });

  it("doesn't change the state it was given", () => {
    const start = game(["#######", "#Moo..#", "#######"]);
    move(start, "right");
    expect(row(start, 1)).toBe("#Moo..#");
  });
});

describe("cats", () => {
  it("move one cell toward the mouse each interval, diagonals included", () => {
    const s0 = game(["#######", "#M....#", "#.....#", "#....##", "#######"], [0], [{ x: 4, y: 3 }]);
    const s1 = tick(s0, INTERVAL - 1);
    expect(s1.cats[0]).toMatchObject({ x: 4, y: 3 });
    const s2 = tick(s1, 1);
    expect(s2.cats[0]).toMatchObject({ x: 3, y: 2 });
  });

  it("catch the mouse by moving onto it, which costs a life", () => {
    const s = tick(game(["#####", "#M..#", "#####"], [0], [{ x: 2, y: 1 }]), INTERVAL);
    expect(s.phase).toBe("caught");
    expect(s.lives).toBe(2);
  });

  it("fall asleep when boxed in, and the last cat asleep turns the wave to cheese", () => {
    // The cat at (4,1) can only go to (3,1); pushing the block there boxes it in.
    const s0 = game(["######", "#Mo.C#", "#oooo#", "######"], [1], [{ x: 4, y: 1 }]);
    const s = move(s0, "right");
    expect(s.cats).toHaveLength(0);
    expect(tileAt(s, 4, 1)).toBe("cheese");
    expect(s.events.map((e) => e.type)).toEqual(["push", "cat-asleep", "cheese"]);
  });

  it("wait asleep while another cat of the wave is free, and wake when a cell opens", () => {
    const rows = ["#########", "#.oC#...#", "#oo##..C#", "#.......#", "#M......#", "#########"];
    const s0 = game(rows, [2], [{ x: 3, y: 1 }, { x: 7, y: 2 }]);
    const s1 = tick(s0, INTERVAL);
    expect(s1.cats.find((c) => c.id === 1)?.asleep).toBe(true);
    expect(s1.cats).toHaveLength(2);
    // Open the cell beside the sleeping cat by clearing a block.
    s1.tiles[1 * s1.width + 2] = "floor";
    const s2 = tick(s1, INTERVAL);
    expect(s2.events.some((e) => e.type === "cat-woke")).toBe(true);
  });

  it("wander when they can't get closer, using the seeded generator", () => {
    const rows = ["#######", "#M#...#", "#.#...#", "#.#.C.#", "#######"];
    const a = tick(game(rows, [0], [{ x: 4, y: 3 }]), INTERVAL * 5);
    const b = tick(game(rows, [0], [{ x: 4, y: 3 }]), INTERVAL * 5);
    expect(a.cats[0]).toEqual(b.cats[0]);
  });
});

describe("waves, cheese and the end of a level", () => {
  const rows = ["#######", "#Mo...#", "#oooo.#", "#.....#", "#######"];

  it("brings the next wave after a delay once a wave is cheese", () => {
    const s0 = game(["######", "#Mo.C#", "#oooo#", "#....#", "######"], [1, 2], [{ x: 4, y: 1 }]);
    const s1 = move(s0, "right");
    expect(s1.spawnTimer).toBe(WAVE_DELAY_MS);
    const s2 = tick(s1, WAVE_DELAY_MS);
    expect(s2.wave).toBe(1);
    expect(s2.cats).toHaveLength(2);
    expect(s2.events.some((e) => e.type === "wave")).toBe(true);
  });

  it("scores cheese eaten between waves", () => {
    const s0 = game(["######", "#Mo.C#", "#oooo#", "#....#", "######"], [1, 1], [{ x: 4, y: 1 }]);
    const s1 = move(s0, "right");
    s1.tiles[1 * s1.width + 3] = "floor";
    const s2 = move(move(s1, "right"), "right");
    expect(s2.events.some((e) => e.type === "eat")).toBe(true);
    expect(s2.score).toBe(CHEESE_POINTS);
  });

  it("puts the mouse back after a catch, then ends the game on the last life", () => {
    let s = game(rows, [1], [{ x: 2, y: 3 }]);
    s.lives = 1;
    s.mouse = { x: 1, y: 3 };
    s = tick(s, INTERVAL);
    expect(s.phase).toBe("caught");
    s = tick(s, CAUGHT_MS);
    expect(s.phase).toBe("game-over");
  });

  it("respawns away from cats when lives remain", () => {
    let s = game(rows, [1], [{ x: 2, y: 3 }]);
    s.mouse = { x: 1, y: 3 };
    s = tick(s, INTERVAL);
    s = tick(s, CAUGHT_MS);
    expect(s.phase).toBe("playing");
    const cat = s.cats[0];
    expect(Math.max(Math.abs(cat.x - s.mouse.x), Math.abs(cat.y - s.mouse.y))).toBeGreaterThan(2);
  });
});

describe("levels", () => {
  it.each(LEVELS.map((l, i) => [l.name, i] as const))("%s loads with its first wave far from the mouse", (_, i) => {
    const s = createGame(LEVELS[i], i, { catInterval: INTERVAL, seed: 42 });
    expect(s.cats).toHaveLength(LEVELS[i].waves[0]);
    for (const c of s.cats) expect(Math.max(Math.abs(c.x - s.mouse.x), Math.abs(c.y - s.mouse.y))).toBeGreaterThanOrEqual(6);
  });
});

describe("transpose", () => {
  it("mirrors the board across its diagonal and back", () => {
    const s = game(["#####", "#M.o#", "#####"], [0], [{ x: 2, y: 1 }]);
    const t = transpose(s);
    expect([t.width, t.height]).toEqual([3, 5]);
    expect(t.mouse).toEqual({ x: 1, y: 1 });
    expect(tileAt(t, 1, 3)).toBe("block");
    expect(t.cats[0]).toMatchObject({ x: 1, y: 2 });
    const back = transpose(t);
    expect(back.tiles).toEqual(s.tiles);
  });
});

/** The share of crates that can be pushed at all: part of a line that some floor cell can push into open floor. */
function movableShare(s: State): number {
  const dirs = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const movable = new Set<string>();
  let crates = 0;
  for (let y = 0; y < s.height; y++) {
    for (let x = 0; x < s.width; x++) {
      if (tileAt(s, x, y) === "block") crates++;
      if (tileAt(s, x, y) !== "floor") continue;
      for (const [dx, dy] of dirs) {
        const line: string[] = [];
        let cx = x + dx;
        let cy = y + dy;
        while (tileAt(s, cx, cy) === "block") {
          line.push(`${cx},${cy}`);
          cx += dx;
          cy += dy;
        }
        if (line.length > 0 && tileAt(s, cx, cy) === "floor") line.forEach((k) => movable.add(k));
      }
    }
  }
  return crates === 0 ? 1 : movable.size / crates;
}

describe("level layouts", () => {
  it.each(LEVELS.map((l, i) => [l.name, i] as const))("%s has crates that can be pushed", (_, i) => {
    const s = createGame(LEVELS[i], i, { catInterval: INTERVAL, seed: 42 });
    expect(movableShare(s)).toBeGreaterThanOrEqual(0.6);
  });
});

describe("cats next to other cats", () => {
  // Cat 1 at (2,1) is boxed in by blocks except for (3,1), where cat 2 sits. Cat 2 has open floor to its right.
  const rows = ["#########", "#oCC....#", "#ooo....#", "#M......#", "#########"];

  it("aren't asleep when their only way out is past a cat that can still move", () => {
    // Pushing the crate to (3,1) closes cat 1's last open cell; cat 2 beside it can still leave.
    const pushRows = ["##########", "#Mo.CC...#", "#oooooo..#", "##########"];
    const s = move(game(pushRows, [2]), "right");
    expect(s.events[0].type).toBe("push");
    expect(s.cats.find((c) => c.id === 1)?.asleep).toBe(false);
    expect(s.events.some((e) => e.type === "cat-asleep")).toBe(false);
  });

  it("don't nap for a moment during a cat move", () => {
    const s = tick(game(rows, [2]), INTERVAL);
    expect(s.events.some((e) => e.type === "cat-asleep")).toBe(false);
  });

  it("fall asleep together when a group of cats is boxed in", () => {
    const boxed = ["#######", "#oCCo.#", "#oooo.#", "#M....#", "#######"];
    const s = tick(game(boxed, [2]), INTERVAL);
    expect(s.cats).toHaveLength(0);
    expect(s.events.map((e) => e.type)).toContain("cheese");
  });
});

describe("the end of a level", () => {
  // Pushing right traps the only cat at (4,1). The mouse can then go round and push the row under the
  // cheese aside to reach it.
  const lastWave = () => game(["#######", "#Mo.C##", "#.ooo.#", "#.....#", "#######"], [1], [{ x: 4, y: 1 }]);

  it("waits for the last wave's cheese to be eaten", () => {
    const s = move(lastWave(), "right");
    expect(s.lastWaveTrapped).toBe(true);
    expect(s.phase).toBe("playing");
    expect(tileAt(s, 4, 1)).toBe("cheese");
    expect(tick(s, 10 * INTERVAL).phase).toBe("playing");
  });

  it("comes when the mouse eats the last piece", () => {
    let s = move(lastWave(), "right");
    for (const d of ["left", "down", "down", "right", "right", "right", "right", "up", "left", "up"] as const) s = move(s, d);
    expect(s.phase).toBe("level-clear");
    expect(s.score).toBe(CHEESE_POINTS + LEVEL_BONUS);
    expect(s.events.map((e) => e.type)).toEqual(["step", "eat", "level-clear"]);
  });

  it("comes when the player finishes the level, without scoring cheese left on the board", () => {
    // Wave 1's cheese at (5,3) is never eaten; wave 2's cat is trapped at (4,1).
    const s0 = game(["#######", "#Mo.C##", "#oooo##", "#.....#", "#######"], [1, 1], [{ x: 4, y: 1 }]);
    s0.tiles[3 * s0.width + 5] = "cheese";
    s0.wave = 1;
    const s = finishLevel(move(s0, "right"));
    expect(s.phase).toBe("level-clear");
    expect(s.score).toBe(LEVEL_BONUS);
    expect(s.events).toEqual([{ type: "level-clear", bonus: LEVEL_BONUS }]);
  });

  it("can't be finished while cats are still out", () => {
    const s = lastWave();
    expect(finishLevel(s)).toBe(s);
  });
});

describe("diagonal moves", () => {
  it("can't squeeze between two blocks that touch at the corners", () => {
    // The cat at (1,1) could only leave by (2,2), between the blocks at (2,1) and (1,2).
    const s = tick(game(["######", "#Co..#", "#o...#", "#...M#", "######"], [1]), INTERVAL);
    expect(s.cats).toHaveLength(0);
    expect(s.events.some((e) => e.type === "cat-asleep")).toBe(true);
  });

  it("can pass a single block at a corner", () => {
    const s = tick(game(["######", "#Co..#", "#....#", "#...M#", "######"], [1]), INTERVAL);
    expect(s.cats[0]).toMatchObject({ x: 2, y: 2 });
  });
});

describe("overheating", () => {
  /**
   * Holds a direction for `ms`, moving as a held button does (every 120 ms), ticking 20 ms at a time. Stops
   * early if the mouse bursts.
   */
  function hold(start: State, dir: Dir, ms: number): { s: State; events: State["events"] } {
    let s = start;
    const events: State["events"] = [];
    for (let t = 0; t < ms; t += 20) {
      if (t % 120 === 0) {
        s = move(s, dir);
        events.push(...s.events);
      }
      s = tick(s, 20);
      events.push(...s.events);
      if (s.phase === "overheated") break;
    }
    return { s, events };
  }

  const walled = () => game(["#####", "#M..#", "#####"]);

  it("turns red after pushing a wall for a while, then bursts without costing a life", () => {
    const start = walled();
    expect(heat(hold(start, "up", HEAT_START_MS - 100).s)).toBe(0);
    const warm = hold(start, "up", HEAT_START_MS + 1000).s;
    expect(heat(warm)).toBeGreaterThan(0);
    expect(heat(warm)).toBeLessThan(1);
    const { s, events } = hold(start, "up", OVERHEAT_MS + 100);
    expect(events.filter((e) => e.type === "overheat")).toHaveLength(1);
    expect(s.phase).toBe("overheated");
    expect(s.lives).toBe(start.lives);
    expect(s.mouse).toEqual(start.mouse);
  });

  it("counts pushing a line of blocks that's jammed against a wall", () => {
    const { events } = hold(game(["######", "#Moo#.", "######"]), "right", OVERHEAT_MS + 100);
    expect(events.some((e) => e.type === "overheat")).toBe(true);
  });

  it("doesn't count pushing against a cat", () => {
    const s = game(["######", "#MC..#", "######"]);
    const { events } = hold({ ...s, catInterval: 1e9 }, "right", OVERHEAT_MS + 100);
    expect(events.some((e) => e.type === "overheat")).toBe(false);
  });

  it("cools off when the push is let go or the mouse moves", () => {
    const warm = hold(walled(), "up", HEAT_START_MS + 1000).s;
    expect(heat(tick(warm, 300))).toBe(0);
    expect(heat(move(warm, "right"))).toBe(0);
  });

  it("freezes the cats while it bursts, then carries on from the same cell", () => {
    // The cat paces a pocket of its own, walled off from the mouse.
    const start = game(["#######", "#M.#C.#", "#######"]);
    const burst = hold(start, "up", OVERHEAT_MS + 20).s;
    expect(burst.phase).toBe("overheated");
    let s = burst;
    const during: State["events"] = [];
    for (let t = 0; t < OVERHEATED_MS - 20; t += 20) {
      s = move(tick(s, 20), "right");
      during.push(...s.events);
    }
    expect(during.filter((e) => e.type === "cat-move" || e.type === "step")).toEqual([]);
    s = tick(s, 40);
    expect(s.phase).toBe("playing");
    expect(s.mouse).toEqual(start.mouse);
    expect(s.lives).toBe(start.lives);
    expect(heat(s)).toBe(0);
  });
});
