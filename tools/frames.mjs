// Renders one word to PNG files without a browser, and prints the time per frame.
// Usage: node tools/frames.mjs seal.wasm WORD OUT_PREFIX SIZE GRAINS FRAME...
// SIZE and GRAINS must be multiples of four.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

const [wasm, word, out, sizeText, grainText, ...frames] = process.argv.slice(2);
const size = Number(sizeText), count = Number(grainText), side = 768;
const e = new WebAssembly.Instance(new WebAssembly.Module(readFileSync(wasm)), {}).exports;
e.__wasm_call_ctors?.();
const alloc = (bytes) => { const p = e.blood_alloc(bytes, 16) >>> 0; if (!p) throw new Error("no memory"); new Uint8Array(e.memory.buffer, p, bytes).fill(0); return p; };
const bytes = new TextEncoder().encode(word);
const textBytes = Math.max(64, bytes.length);
const field = alloc(side * side * 4), grains = alloc(count * 24), glow = alloc(size * size * 12), px = alloc(size * size * 4), tall = Math.round(size * 1.32), out2 = alloc(size * tall * 4), text = alloc(textBytes);
new Uint8Array(e.memory.buffer, text, textBytes).set(bytes);
let t0 = performance.now();
const sym = e.seal_field(text, bytes.length, field, side * side, side);
console.log(`${word}: symmetry ${sym}, field ${(performance.now() - t0).toFixed(1)} ms`);
e.seal_scatter(grains, count * 6, 1);
const last = Math.max(...frames.map(Number));
const gain = 0.76 * (size * size / 1e6) / (count / 2e5);
const salt = [...bytes].reduce((h, c) => (h * 31 + c) % 99991, 7);
let step = 0, draw = 0;
for (let f = 0; f <= last; f++) {
  const drive = Math.max(Math.exp(-f / 45), 0.07 + 0.05 * Math.sin(f / 110));
  t0 = performance.now();
  e.seal_step(grains, count * 6, field, side * side, side, drive, f, 0, 0, 0);
  const t1 = performance.now();
  e.seal_draw(grains, count * 6, glow, size * size * 3, px, size * size, size, 0.74, gain);
  e.seal_break(px, size * size, out2, size * tall, size, tall, f + salt, drive, 1);
  step += t1 - t0; draw += performance.now() - t1;
  if (frames.includes(String(f))) writeFileSync(`${out}-${String(f).padStart(3, "0")}.png`, png(new Uint8Array(e.memory.buffer, out2, size * tall * 4)));
}
console.log(`step ${(step / (last + 1)).toFixed(2)} ms, draw ${(draw / (last + 1)).toFixed(2)} ms`);

function png(rgba) {
  const raw = Buffer.alloc((size * 4 + 1) * tall);
  for (let y = 0; y < tall; y++) raw.set(rgba.subarray(y * size * 4, (y + 1) * size * 4), y * (size * 4 + 1) + 1);
  const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(data.length); c.writeUInt32BE(crc32(b)); return Buffer.concat([n, b, c]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(size, 0); head.writeUInt32BE(tall, 4); head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
