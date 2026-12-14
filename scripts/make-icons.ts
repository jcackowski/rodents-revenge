/**
 * Draws the app icons from the mouse sprite as pixel-exact PNGs in public/icons.
 * Run with `npm run icons` after changing the mouse art or the icon colours.
 */
import { writeFileSync } from "node:fs";
import { crc32, deflateSync } from "node:zlib";
import { ART, PALETTE, SPRITE_PX } from "../src/sprites.ts";

const FLOOR_A = [0xa8, 0xd5, 0xba];
const FLOOR_B = [0x93, 0xc7, 0xa8];

interface Icon {
  file: string;
  size: number;
  /** Share of the icon's width the mouse may take: smaller for maskable icons, which get cropped to a shape. */
  fill: number;
}

const ICONS: Icon[] = [
  { file: "icon-192.png", size: 192, fill: 0.8 },
  { file: "icon-512.png", size: 512, fill: 0.8 },
  { file: "icon-maskable-512.png", size: 512, fill: 0.56 },
  { file: "apple-touch-icon.png", size: 180, fill: 0.72 },
  { file: "favicon-64.png", size: 64, fill: 1 },
];

function hex(c: string): number[] {
  return [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
}

function draw({ size, fill }: Icon): Uint8Array {
  const px = new Uint8Array(size * size * 4);
  const scale = Math.max(1, Math.floor((size * fill) / SPRITE_PX));
  const check = scale * 4;
  const offset = Math.floor((size - SPRITE_PX * scale) / 2);
  // The sprite's art sits a little low in its 16x16 cell; lift it so it's centred.
  const rows = ART.mouse.map((r, i) => [r, i] as const).filter(([r]) => /[^.]/.test(r)).map(([, i]) => i);
  const lift = Math.round(((rows[0] + rows[rows.length - 1] + 1) / 2 - SPRITE_PX / 2) * scale);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const floor = (Math.floor((x - offset) / check) + Math.floor((y - offset) / check)) % 2 === 0 ? FLOOR_A : FLOOR_B;
      let rgb = floor;
      const ax = Math.floor((x - offset) / scale);
      const ay = Math.floor((y - offset + lift) / scale);
      const ch = ART.mouse[ay]?.[ax];
      if (x >= offset && ch && ch !== ".") rgb = hex(PALETTE[ch]);
      px.set([...rgb, 255], i);
    }
  }
  return px;
}

function png(size: number, rgba: Uint8Array): Buffer {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(rgba.subarray(y * size * 4, (y + 1) * size * 4)).copy(raw, y * (size * 4 + 1) + 1);
  }
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

for (const icon of ICONS) {
  writeFileSync(`public/icons/${icon.file}`, png(icon.size, draw(icon)));
  console.log(`public/icons/${icon.file}`);
}
