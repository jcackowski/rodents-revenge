import { describe, expect, it } from "vitest";
import { ART, PALETTE, SPRITE_PX } from "./sprites.ts";

describe("sprite art", () => {
  it.each(Object.keys(ART))("%s is 16 by 16 and uses only palette colours", (name) => {
    const rows = ART[name];
    expect(rows).toHaveLength(SPRITE_PX);
    for (const row of rows) {
      expect(row).toHaveLength(SPRITE_PX);
      for (const ch of row) if (ch !== ".") expect(PALETTE).toHaveProperty(ch);
    }
  });
});
