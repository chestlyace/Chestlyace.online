// Makes public/og/grain.png: the film grain drawn over every Share card
// (design.md §13.72, D95). A 1200×630 grayscale + alpha PNG of light and dark
// specks. Run once: `node scripts/make-grain.mjs`. The output is committed.
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

const WIDTH = 1200;
const HEIGHT = 630;

// A small, seeded generator, so the file is the same on every run.
let seed = 20261129;
function random() {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

// Each row: a filter byte (0), then a gray and an alpha byte per pixel. Specks are
// white or black at a few strengths: few distinct values keep the file small.
const STRENGTHS = [0, 0, 18, 30, 44];
const rows = Buffer.alloc(HEIGHT * (1 + WIDTH * 2));
let at = 0;
for (let y = 0; y < HEIGHT; y++) {
  rows[at++] = 0;
  for (let x = 0; x < WIDTH; x++) {
    rows[at++] = random() < 0.5 ? 255 : 0;
    rows[at++] = STRENGTHS[Math.floor(random() * STRENGTHS.length)];
  }
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

const header = Buffer.alloc(13);
header.writeUInt32BE(WIDTH, 0);
header.writeUInt32BE(HEIGHT, 4);
header[8] = 8; // bit depth
header[9] = 4; // grayscale + alpha
header[10] = 0;
header[11] = 0;
header[12] = 0;

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", header),
  chunk("IDAT", deflateSync(rows, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

mkdirSync(new URL("../public/og/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/og/grain.png", import.meta.url), png);
console.log(`public/og/grain.png: ${png.length} bytes`);
