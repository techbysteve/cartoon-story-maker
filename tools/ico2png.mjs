// Turns the original 32x32 program icon (BMP inside .ico) into a large nearest-neighbour PNG
// for `tauri icon`:  node tools/ico2png.mjs <in.ico> <out.png> [scale]
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";

const [, , src, dst, scaleArg] = process.argv;
const d = readFileSync(src);
const off = d.readUInt32LE(6 + 12);
const w = d.readInt32LE(off + 4);
const h = d.readInt32LE(off + 8) / 2;
const bpp = d.readUInt16LE(off + 14);
const colors = d.readUInt32LE(off + 32) || (bpp <= 8 ? 1 << bpp : 0);
const pal = off + d.readUInt32LE(off);
const pix = pal + colors * 4;
const rowBytes = Math.ceil((w * bpp) / 32) * 4;
const maskOff = pix + rowBytes * h;
const maskRow = Math.ceil(w / 32) * 4;

const rgba = Buffer.alloc(w * h * 4);
for (let y = 0; y < h; y++) {
  const row = pix + (h - 1 - y) * rowBytes;
  for (let x = 0; x < w; x++) {
    let r, g, b, a = 255;
    if (bpp === 32) [b, g, r, a] = d.subarray(row + x * 4, row + x * 4 + 4);
    else if (bpp === 24) [b, g, r] = d.subarray(row + x * 3, row + x * 3 + 3);
    else {
      const idx =
        bpp === 8 ? d[row + x] : bpp === 4 ? (d[row + (x >> 1)] >> (x & 1 ? 0 : 4)) & 15 : (d[row + (x >> 3)] >> (7 - (x & 7))) & 1;
      [b, g, r] = d.subarray(pal + idx * 4, pal + idx * 4 + 3);
    }
    if (bpp !== 32 && (d[maskOff + (h - 1 - y) * maskRow + (x >> 3)] >> (7 - (x & 7))) & 1) a = 0;
    rgba.set([r, g, b, a], (y * w + x) * 4);
  }
}

const s = Number(scaleArg || 32);
const W = w * s;
const H = h * s;
const stride = W * 4 + 1;
const raw = Buffer.alloc(stride * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (((y / s) | 0) * w + ((x / s) | 0)) * 4;
    rgba.copy(raw, y * stride + 1 + x * 4, i, i + 4);
  }
}

const table = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const v of buf) c = table[(c ^ v) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([len, body, sum]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8;
ihdr[9] = 6;
writeFileSync(
  dst,
  Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]),
);
console.log(`${w}x${h} ${bpp}bpp -> ${W}x${H}`);
