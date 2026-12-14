/** Furniture: fixed pieces that fill one or more cells. Cats and crates can't pass through them. */
export type PropKind =
  | "radio"
  | "plant"
  | "phone"
  | "tv"
  | "clock"
  | "sewing"
  | "fridge"
  | "armchair"
  | "jukebox"
  | "sofa"
  | "cabinet";

export interface PropInfo {
  /** Size in cells. */
  w: number;
  h: number;
  /** The piece shown in its place when the board is turned on its side: same size, width and height swapped. */
  turned: PropKind;
}

export const PROPS: Record<PropKind, PropInfo> = {
  radio: { w: 1, h: 1, turned: "radio" },
  plant: { w: 1, h: 1, turned: "plant" },
  phone: { w: 1, h: 1, turned: "phone" },
  tv: { w: 2, h: 1, turned: "clock" },
  clock: { w: 1, h: 2, turned: "tv" },
  sewing: { w: 2, h: 1, turned: "fridge" },
  fridge: { w: 1, h: 2, turned: "sewing" },
  armchair: { w: 2, h: 2, turned: "armchair" },
  jukebox: { w: 2, h: 2, turned: "jukebox" },
  sofa: { w: 3, h: 2, turned: "cabinet" },
  cabinet: { w: 2, h: 3, turned: "sofa" },
};
