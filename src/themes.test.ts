import { describe, expect, it } from "vitest";
import { LEVELS_PER_THEME, THEMES, themeFor } from "./themes.ts";

describe("themes", () => {
  it("change every few levels and come round again", () => {
    expect(themeFor(0)).toBe(THEMES[0]);
    expect(themeFor(LEVELS_PER_THEME - 1)).toBe(THEMES[0]);
    expect(themeFor(LEVELS_PER_THEME)).toBe(THEMES[1]);
    expect(themeFor(LEVELS_PER_THEME * THEMES.length)).toBe(THEMES[0]);
  });
});
