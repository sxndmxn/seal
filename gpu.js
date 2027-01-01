// Run the per-frame work on the graphics card. Blood supplies the initial grains,
// the wave for each word and the column positions for each break.
function gpuPlate(canvas, side, count) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  if (!gl || !gl.getExtension("EXT_color_buffer_float") || !gl.getExtension("EXT_float_blend")) return null;
  gl.disable(gl.DITHER);
  gl.blendFunc(gl.ONE, gl.ONE);

  const header = `#version 300 es
    precision highp float;
    precision highp int;
    precision highp sampler2D;
    precision highp usampler2D;
  `;
  const screen = `
    void main() {
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      gl_Position = vec4(corner * 4.0 - 1.0, 0.0, 1.0);
    }`;
  function program(vertex, fragment, samplers) {
    const p = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, header + source);
      gl.compileShader(shader);
      gl.attachShader(p, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    samplers.forEach((name, unit) => gl.uniform1i(gl.getUniformLocation(p, name), unit));
    return p;
  }

  // Each texel holds a grain's position, lightness and signed heat. Read the four
  // field heights explicitly so the slope and the wave use the same samples.
  const move = program(screen, `
    uniform sampler2D grains, field;
    uniform float drive;
    uniform uint frame;
    uniform vec3 hand;
    out vec4 nextGrain;
    vec2 noise(uint i) {
      uint h = i * 0x9e3779b9u + frame * 0x85ebca6bu;
      h = (h ^ (h >> 16)) * 0x7feb352du;
      h = (h ^ (h >> 15)) * 0x846ca68bu;
      h ^= h >> 16;
      return vec2(h & 65535u, h >> 16) * (1.0 / 32767.5) - 1.0;
    }
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      uint i = uint(at.y * textureSize(grains, 0).x + at.x);
      vec4 grain = texelFetch(grains, at, 0);
      vec2 pos = grain.xy;
      float light = grain.z;
      float scale = float(textureSize(field, 0).x - 1) * 0.5;
      vec2 cell = (pos + 1.0) * scale;
      ivec2 p = ivec2(cell);
      vec2 t = fract(cell), w = 1.0 - t;
      float a = texelFetch(field, p, 0).r;
      float b = texelFetch(field, p + ivec2(1, 0), 0).r;
      float c = texelFetch(field, p + ivec2(0, 1), 0).r;
      float d = texelFetch(field, p + ivec2(1), 0).r;
      float u = (a * w.x + b * t.x) * w.y + (c * w.x + d * t.x) * t.y;
      vec2 slope = vec2((b - a) * w.y + (d - c) * t.y, (c - a) * w.x + (d - b) * t.x) * scale;
      vec2 downhill = -u * slope / (dot(slope, slope) + 0.4);
      float len = length(downhill) + 0.000001;
      float hop = min(len * 0.12, 0.0035) * (1.0 - 0.97 * light) / len;
      float shake = 0.0032 + light * 0.004 + (drive + light * 0.35) * (0.002 + 0.028 * abs(u));
      vec2 next = pos + downhill * hop + noise(i) * shake;
      if (hand.z > 0.0) {
        vec2 offset = next - hand.xy;
        float dist = length(offset) + 0.0001;
        next += offset * (max(hand.z - dist, 0.0) * 0.22 / dist);
      }
      next *= min(0.978 / (length(next) + 0.000001), 1.0);
      float hot = clamp((length(next - pos) - 0.002) * 110.0, 0.75, 1.0);
      float f = clamp((abs(u) - 0.02) * (1.0 / 0.06), 0.0, 1.0);
      float heat = hot * f * f * (3.0 - f - f);
      nextGrain = vec4(next, light, u < 0.0 ? -heat : heat);
    }`, ["grains", "field"]);
  const drive = gl.getUniformLocation(move, "drive"), frame = gl.getUniformLocation(move, "frame");
  const hand = gl.getUniformLocation(move, "hand");

  // Add four grains followed by their four midpoints, in the order of seal_draw.
  const deposit = program(`
    uniform sampler2D current, previous;
    uniform float size, gain;
    out vec3 light;
    void main() {
      int i = (gl_VertexID >> 3) * 4 + (gl_VertexID & 3);
      int width = textureSize(current, 0).x;
      ivec2 at = ivec2(i % width, i / width);
      vec4 grain = texelFetch(current, at, 0);
      vec2 pos = grain.xy;
      gl_PointSize = 1.0;
      if ((gl_VertexID & 4) != 0) {
        vec2 delta = texelFetch(previous, at, 0).xy - pos;
        if (abs(delta.x) + abs(delta.y) <= 0.006) {
          gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
          return;
        }
        pos += delta * 0.5;
      }
      vec2 pixel = floor((pos + 1.0) * (size * 0.5));
      gl_Position = vec4((pixel + 0.5) * (2.0 / size) - 1.0, 0.0, 1.0);
      float heat = abs(grain.w), cool = 1.0 - heat, color = heat * (gain * 2.2);
      light = vec3(cool * cool * gain, grain.w < 0.0 ? 0.0 : color, grain.w < 0.0 ? color : 0.0);
    }`, `
    in vec3 light;
    out vec4 sum;
    void main() { sum = vec4(light, 0.0); }`, ["current", "previous"]);
  const size = gl.getUniformLocation(deposit, "size"), gain = gl.getUniformLocation(deposit, "gain");

  // Keep the unfaded picture for wallpaper export. Only the trail feeds the next frame.
  const tone = program(screen, `
    uniform sampler2D glow;
    uniform float keep;
    layout(location = 0) out vec4 trail;
    layout(location = 1) out vec4 plate;
    void main() {
      ivec2 at = ivec2(gl_FragCoord.xy);
      vec3 v = texelFetch(glow, at, 0).rgb;
      float total = 0.0;
      for (int k = 0; k < 4; ++k) {
        vec3 g = texelFetch(glow, ivec2((at.x & ~3) + k, at.y), 0).rgb;
        total += g.x + g.y + g.z;
      }
      vec3 rgb = vec3(6, 6, 5);
      trail = vec4(v, 0.0);
      if (total >= 0.004) {
        trail.rgb *= keep;
        v /= 1.0 + v;
        rgb += vec3(236, 232, 222) * v.x + vec3(232, 44, 36) * v.y + vec3(34, 66, 226) * v.z;
      }
      plate = vec4(floor(rgb) / 255.0, 1.0);
    }`, ["glow"]);
  const keep = gl.getUniformLocation(tone, "keep");

  const present = program(screen, `
    uniform sampler2D plate;
    uniform usampler2D columns;
    uniform int height;
    out vec4 pixel;
    void main() {
      int x = int(gl_FragCoord.x), y = height - 1 - int(gl_FragCoord.y);
      int side = textureSize(plate, 0).x;
      ivec4 band = ivec4(texelFetch(columns, ivec2(x, 0), 0));
      int row = y - band.x;
      if (y > band.y) {
        if (band.w != 0) row = -1;
        else if (y < band.z) row = band.y - (height - side) / 2;
      }
      pixel = row < 0 || row >= side ? vec4(6, 6, 5, 255) / 255.0 : texelFetch(plate, ivec2(x, row), 0);
    }`, ["plate", "columns"]);
  const height = gl.getUniformLocation(present, "height");

  function texture(w, h, format) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return tex;
  }
  function target(w, h, plate) {
    const tex = texture(w, h, gl.RGBA32F), buffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    if (plate) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, plate, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("Incomplete plate buffer");
    return { tex, buffer };
  }
  function upload(tex, w, h, format, type, data) {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, format, type, data);
  }
  function begin(p, buffer, w, h, first, second) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, first);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, second ?? null);
  }
  const width = Math.ceil(Math.sqrt(count)), rows = Math.ceil(count / width);
  const wave = texture(side, side, gl.R32F);
  let grains = target(width, rows), next = target(width, rows);
  let glow, faded, plate, columns;
  function scatter(data) {
    const seed = new Float32Array(width * rows * 4);
    for (let i = 0; i < count; i++) {
      const g = (i >> 2) * 24 + (i & 3);
      seed[i * 4] = data[g];
      seed[i * 4 + 1] = data[g + 4];
      seed[i * 4 + 2] = data[g + 20];
    }
    upload(grains.tex, width, rows, gl.RGBA, gl.FLOAT, seed);
  }
  function field(data) { upload(wave, side, side, gl.RED, gl.FLOAT, data); }
  function resize(n) {
    if (glow) {
      for (const layer of [glow, faded]) {
        gl.deleteFramebuffer(layer.buffer);
        gl.deleteTexture(layer.tex);
      }
      gl.deleteTexture(plate);
      gl.deleteTexture(columns);
    }
    plate = texture(n, n, gl.RGBA8);
    columns = texture(n, 1, gl.RGBA32UI);
    glow = target(n, n, plate);
    faded = target(n, n, plate);
    // Texture allocation can fail without an exception, including for textures
    // like the wave and columns that are never attached to a framebuffer.
    const error = gl.getError();
    if (error !== gl.NO_ERROR) throw new Error(`Cannot allocate the plate (WebGL ${error})`);
  }
  function draw(shake, index, pointer, power, fade) {
    const n = canvas.width;
    begin(move, next.buffer, width, rows, grains.tex, wave);
    gl.uniform1f(drive, shake);
    gl.uniform1ui(frame, index);
    gl.uniform3f(hand, pointer.x, pointer.y, pointer.push);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    begin(deposit, glow.buffer, n, n, next.tex, grains.tex);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0]);
    gl.uniform1f(size, n);
    gl.uniform1f(gain, power);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.POINTS, 0, count * 2);
    gl.disable(gl.BLEND);
    begin(tone, faded.buffer, n, n, glow.tex);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    gl.uniform1f(keep, fade);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    [grains, next] = [next, grains];
    [glow, faded] = [faded, glow];
  }
  function show(data) {
    const w = canvas.width, h = canvas.height;
    begin(present, null, w, h, plate, columns);
    upload(columns, w, 1, gl.RGBA_INTEGER, gl.UNSIGNED_INT, data);
    gl.uniform1i(height, h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { scatter, field, resize, draw, show };
}
