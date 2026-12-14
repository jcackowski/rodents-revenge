/** Floor and wall styles. Each lasts LEVELS_PER_THEME levels, then the next takes over, round and round. */
export interface Theme {
  name: string;
  /** Floor colours: the two alternating tiles and the pale flecks on them. */
  floorA: string;
  floorB: string;
  fleck: string;
  /** Lines between floor boards or tiles, for the woven pattern. */
  seam: string;
  pattern: "checks" | "weave";
  /** The wall art's three colours: highlight, stone or brick, and mortar. */
  wall: { s: string; S: string; m: string };
}

export const LEVELS_PER_THEME = 2;

export const THEMES: Theme[] = [
  {
    name: "mint linoleum",
    floorA: "#a8d5ba",
    floorB: "#93c7a8",
    fleck: "#c4e6cf",
    seam: "#83b898",
    pattern: "checks",
    wall: { s: "#7486b8", S: "#4a5a8c", m: "#33406a" },
  },
  {
    name: "sky basketweave",
    floorA: "#c3e1f0",
    floorB: "#b0d5e9",
    fleck: "#dcf0f8",
    seam: "#93bdd6",
    pattern: "weave",
    wall: { s: "#c98a6b", S: "#a3604a", m: "#6b3a2e" },
  },
  {
    name: "diner checker",
    floorA: "#f6ead0",
    floorB: "#efb7b5",
    fleck: "#fff6e6",
    seam: "#dca3a2",
    pattern: "checks",
    wall: { s: "#7fd1c7", S: "#3f9e95", m: "#26655f" },
  },
];

export function themeFor(levelIndex: number): Theme {
  return THEMES[Math.floor(levelIndex / LEVELS_PER_THEME) % THEMES.length];
}
