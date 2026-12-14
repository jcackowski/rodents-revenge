import { describe, expect, it } from "vitest";
import { PROPS, type PropKind } from "./game/props.ts";
import { PROP_ART } from "./props-art.ts";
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

describe("furniture art", () => {
  it.each(Object.keys(PROPS) as PropKind[])("%s fills its cells and uses only palette colours", (kind) => {
    const rows = PROP_ART[kind];
    const { w, h } = PROPS[kind];
    expect(rows).toHaveLength(h * SPRITE_PX);
    for (const row of rows) {
      expect(row).toHaveLength(w * SPRITE_PX);
      for (const ch of row) if (ch !== ".") expect(PALETTE).toHaveProperty(ch);
    }
  });

  it("pairs each piece with one of the same size turned on its side", () => {
    for (const [kind, info] of Object.entries(PROPS)) {
      const turned = PROPS[info.turned];
      expect([turned.w, turned.h], kind).toEqual([info.h, info.w]);
      expect(PROPS[info.turned].turned, kind).toBe(kind);
    }
  });
});
