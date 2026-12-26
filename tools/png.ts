import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { Bitmap } from '../src/art/Bitmap.ts';

const TABLE = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf: Uint8Array): number => {
  let c = 0xffffffff;
  for (const b of buf) c = TABLE[(c ^ b) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type: string, data: Uint8Array): Buffer => {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'latin1');
  out.set(data, 8);
  out.writeUInt32BE(crc(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
};

/** Writes a bitmap as PNG. Material codes in alpha become fully opaque; `back` fills the empty pixels. */
export const writePng = (path: string, bmp: Bitmap, back = -1): void => {
  const raw = Buffer.alloc((bmp.w * 4 + 1) * bmp.h);
  for (let y = 0; y < bmp.h; y++) {
    for (let x = 0; x < bmp.w; x++) {
      const s = (y * bmp.w + x) * 4;
      const d = y * (bmp.w * 4 + 1) + 1 + x * 4;
      if (bmp.data[s + 3] === 0) {
        if (back >= 0) raw.set([back >> 16, (back >> 8) & 255, back & 255, 255], d);
        continue;
      }
      raw.set([bmp.data[s]!, bmp.data[s + 1]!, bmp.data[s + 2]!, 255], d);
    }
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(bmp.w, 0);
  head.writeUInt32BE(bmp.h, 4);
  head.set([8, 6, 0, 0, 0], 8);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', new Uint8Array(0)),
  ]));
};
