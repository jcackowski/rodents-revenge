import { describe, expect, it } from "vitest";
import { CAUGHT_MS, CHEESE_POINTS, LEVEL_BONUS, WAVE_DELAY_MS, createGame, move, tick, tileAt, transpose } from "./rules.ts";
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
    expect(s.events.at(-1)).toMatchObject({ type: "level-clear", cheese: [{ x: 4, y: 1 }] });
    expect(s.events.map((e) => e.type)).toEqual(["push", "cat-asleep", "cheese", "level-clear"]);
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
  it("comes when the last wave is trapped, even if its cheese can't be reached", () => {
    const s0 = game(["######", "#Mo.C#", "#oooo#", "######"], [1], [{ x: 4, y: 1 }]);
    const s = move(s0, "right");
    expect(s.phase).toBe("level-clear");
  });

  it("scores uneaten cheese as if eaten, and clears it from the board", () => {
    // Wave 1's cheese at (5,3) is never eaten; wave 2's cat is trapped at (4,1).
    const s0 = game(["#######", "#Mo.C##", "#oooo##", "#.....#", "#######"], [1, 1], [{ x: 4, y: 1 }]);
    s0.tiles[3 * s0.width + 5] = "cheese";
    s0.wave = 1;
    const s = move(s0, "right");
    expect(s.phase).toBe("level-clear");
    expect(s.score).toBe(2 * CHEESE_POINTS + LEVEL_BONUS);
    expect(s.tiles).not.toContain("cheese");
    expect(s.events.at(-1)).toMatchObject({ type: "level-clear", cheesePoints: 2 * CHEESE_POINTS });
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
