// Compare real WebGL pixels with the Blood renderer, then replay the same input.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

function check(wasm) {
  const side = 128, count = 6400, width = 256, height = 337;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const gpu = gpuPlate(canvas, side, count);
  if (!gpu) throw new Error("The test needs WebGL 2 with floating-point color buffers and blending");
  const gl = canvas.getContext("webgl2");
  const e = new WebAssembly.Instance(new WebAssembly.Module(Uint8Array.from(atob(wasm), c => c.charCodeAt(0)))).exports;
  e.__wasm_call_ctors?.();
  const alloc = n => e.blood_alloc(n * 4, 16);
  const area = width * width, length = width * height;
  const bytes = new TextEncoder().encode("blood");
  const field = alloc(side * side), grains = alloc(count * 6), text = e.blood_alloc(bytes.length, 16);
  const glow = alloc(area * 3), plate = alloc(area), out = alloc(length), columns = alloc(width * 4);
  new Float32Array(e.memory.buffer, glow, area * 3).fill(0);
  new Uint8Array(e.memory.buffer, text, bytes.length).set(bytes);
  e.seal_field(text, bytes.length, field, side * side, side);
  gpu.field(new Float32Array(e.memory.buffer, field, side * side));
  const pixels = new Uint8Array(length * 4);
  const expected = new Uint8Array(e.memory.buffer, out, length * 4);
  const replay = [];
  for (let run = 0; run < 2; run++) {
    e.seal_scatter(grains, count * 6, 1);
    gpu.scatter(new Float32Array(e.memory.buffer, grains, count * 6));
    gpu.resize(width);
    for (let frame = 0; frame <= 40; frame++) {
      const drive = frame < 20 ? 1 : 0.1, hand = { x: 0.2, y: -0.3, push: frame < 8 ? 0.16 : 0 };
      gpu.draw(drive, frame, hand, 1.5, 0.74);
      if (!run) {
        e.seal_step(grains, count * 6, field, side * side, side, drive, frame, hand.x, hand.y, hand.push);
        e.seal_draw(grains, count * 6, glow, area * 3, plate, area, width, 0.74, 1.5);
      }
      if (frame % 20) continue;
      const loose = frame === 40 ? 0 : 1;
      e.seal_columns(columns, width * 4, width, height, frame, drive, loose);
      gpu.show(new Uint32Array(e.memory.buffer, columns, width * 4));
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      if (gl.getError() !== gl.NO_ERROR) throw new Error(`WebGL error on frame ${frame}`);
      if (run) {
        if (!pixels.every((v, i) => v === replay[frame][i])) throw new Error(`Replay changed frame ${frame}`);
        continue;
      }
      replay[frame] = pixels.slice();
      e.seal_break(plate, area, out, length, width, height, frame, drive, loose);
      // GPU arithmetic can move individual grains across pixel boundaries.
      // Compare total channel error with the light above the background.
      let error = 0, light = 0;
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4, j = ((height - y - 1) * width + x) * 4;
          light += expected[i] + expected[i + 1] + expected[i + 2] - (6 + 6 + 5);
          for (let c = 0; c < 3; c++) error += Math.abs(pixels[j + c] - expected[i + c]);
        }
      }
      if (!light || error > 0.01 * light) throw new Error(`Frame ${frame} differs by ${100 * error / light}%`);
    }
  }
}

const dir = mkdtempSync(join(tmpdir(), "seal-gpu-"));
try {
  const file = join(dir, "check.html");
  writeFileSync(file, `<!doctype html><body><script>
    ${readFileSync("gpu.js", "utf8")}
    try { (${check})("${readFileSync("seal.wasm", "base64")}"); document.body.textContent = "pass"; }
    catch (error) { document.body.textContent = error.message; }
  </script>`);
  const html = execFileSync("chromium", [
    "--headless", "--enable-gpu", "--disable-background-networking", "--no-first-run", "--user-data-dir=" + dir,
    ...(process.env.WAYLAND_DISPLAY ? ["--ozone-platform=wayland"] : []), "--dump-dom", pathToFileURL(file).href
  ], { encoding: "utf8", timeout: 30000 });
  const result = html.match(/<body>([^<]*)<\/body>/)?.[1];
  if (result !== "pass") throw new Error(result || "Chromium did not finish the graphics check");
  console.log("WebGL frames agree with Blood within 1% and replay exactly.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
