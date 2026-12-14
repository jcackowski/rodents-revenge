import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { RETIRED_CONTROLS, SLOTS, eventFor, isControlName, levelNumber, pathOf, track, trackView } from "./analytics.ts";

/** Every `data-track` name in the page and every `track:` name on a menu button. */
function controlNames(): string[] {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const main = readFileSync(new URL("./main.ts", import.meta.url), "utf8");
  return [
    ...[...html.matchAll(/data-track="([^"]+)"/g)].map((m) => m[1]),
    ...[...main.matchAll(/\btrack: "([^"]+)"/g)].map((m) => m[1]),
  ];
}

describe("analytics", () => {
  it("builds an event with its slots, the screen and its path, clearing unused slots", () => {
    const e = eventFor("clear_level", { target: "3", variant: "2", result: "all_cheese" }, "level_clear");
    expect(e).toEqual({
      event: "clear_level",
      target: "3",
      variant: "2",
      result: "all_cheese",
      source: undefined,
      view: "level_clear",
      page_path: "/level_clear",
    });
    expect(Object.keys(eventFor("page_view", {}, "title")).sort()).toEqual(
      ["event", "page_path", "view", ...SLOTS].sort(),
    );
  });

  it("reports the title as the site root and other screens by name", () => {
    expect(pathOf("title")).toBe("/");
    expect(pathOf("game_over")).toBe("/game_over");
  });

  it("numbers levels from 1", () => {
    expect(levelNumber(0)).toBe("1");
  });

  it("finds the tracked controls", () => {
    const names = controlNames();
    expect(names).toContain("pause");
    expect(names).toContain("play");
    expect(names).toContain("finish_level");
  });

  it("names every control by the naming rule", () => {
    expect(controlNames().filter((n) => !isControlName(n))).toEqual([]);
  });

  it("never reuses a retired control name", () => {
    expect(controlNames().filter((n) => RETIRED_CONTROLS.includes(n))).toEqual([]);
  });

  it("does nothing outside a browser", () => {
    expect(() => {
      track("app_install", {});
      trackView("playing");
    }).not.toThrow();
  });
});
