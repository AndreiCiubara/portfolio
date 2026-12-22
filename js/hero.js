// The opening figure: a portrait made of some fourteen thousand mathematical symbols, drawn in one call by WebGL 2.
// The same symbols also build the Hopf fibration (Math), a Hilbert curve (CS) and a loss landscape (AI).
import { C, PI, TAU, clamp, cos, ease, exp, hypot, lerp, sin } from './draw.js';
import { motion, mount } from './figure.js';

const W = 394, H = 311, NONE = 0, FACE = 1, SHAPES = { math: 2, cs: 3, ai: 4 };
const captions = {
  math: 'The Hopf fibration: each point of a sphere becomes a circle, and any two of the circles are linked.',
  cs: 'A Hilbert curve: one line of bits that visits every cell of a cube.',
  ai: 'Gradient descent on a loss landscape: every path runs downhill.',
};

/* ---- the three shapes ---- */

// Hills (a > 0) and valleys of the landscape: x, y, a, sharpness. Shader and descent use the same numbers.
const hills = [[-.42, .3, .62, 7], [.36, -.2, -.7, 7], [.5, .52, .5, 11], [-.38, -.48, -.52, 10], [.02, .74, -.3, 14], [-.8, -.08, .3, 14], [.72, -.62, .34, 10], [.02, .04, .16, 16]];
const height = (x, y) => hills.reduce((s, [a, b, h, k]) => s + h * exp(-k * ((x - a) ** 2 + (y - b) ** 2)), .22 * (x * x + y * y)) + .03 * cos(11 * x) * cos(10 * y);

// Momentum descent from points on the hillsides, each path cut into 63 equal steps
function descents(n) {
  const out = new Float32Array(n * 64 * 4), e = 1e-3, starts = []; let made = 0;
  for (let k = 0; made < n; k++) {
    const a = k * 2.39996, r = .3 + .64 * ((k * .618) % 1), path = [[r * cos(a), r * sin(a), 0]]; let [x, y] = path[0], u = 0, v = 0, length = 0;
    if (height(x, y) < .02 || starts.some(s => hypot(s[0] - x, s[1] - y) < .2 * .999 ** k)) continue; // ever closer to each other, until there are enough
    for (let i = 0; i < 420; i++) { u = .86 * u - .0016 * (height(x + e, y) - height(x - e, y)) / (2 * e); v = .86 * v - .0016 * (height(x, y + e) - height(x, y - e)) / (2 * e); x += u; y += v; path.push([x, y, length += hypot(u, v)]); }
    if (length < .32 || path.some(p => hypot(p[0], p[1]) > .96)) continue;
    for (let i = 0, j = 0; i < 64; i++) { const s = length * i / 63; while (j < path.length - 2 && path[j + 1][2] < s) j++; const [p, q] = [path[j], path[j + 1]], m = clamp((s - p[2]) / (q[2] - p[2] || 1)); out.set([lerp(p[0], q[0], m), lerp(p[1], q[1], m), length, 0], 4 * (64 * made + i)); }
    starts.push(path[0]); made++;
  }
  return out;
}

// Order 3 in three dimensions: 512 cells of a cube, each next to the one before
function hilbert(bits = 3) {
  const out = new Float32Array(4 * 8 ** bits);
  for (let k = 0; k < 8 ** bits; k++) {
    const X = [0, 0, 0]; for (let i = 0; i < 3 * bits; i++) if (k >> (3 * bits - 1 - i) & 1) X[i % 3] |= 1 << (bits - 1 - (i / 3 | 0));
    let t = X[2] >> 1; for (let i = 2; i > 0; i--) X[i] ^= X[i - 1]; X[0] ^= t;
    for (let Q = 2; Q !== 1 << bits; Q <<= 1) { const P = Q - 1; for (let i = 2; i >= 0; i--) if (X[i] & Q) X[0] ^= P; else { t = (X[0] ^ X[i]) & P; X[0] ^= t; X[i] ^= t; } }
    X.forEach((v, i) => { out[4 * k + i] = 2 * v / ((1 << bits) - 1) - 1; });
  }
  return out;
}

/* ---- shaders ---- */

const vertex = `#version 300 es
precision highp float; precision highp int;
layout(location = 0) in vec2 corner;
layout(location = 1) in vec4 at;      // x, y and depth on the page, opacity
layout(location = 2) in vec4 look;    // size, boldness, glyph, angle
layout(location = 3) in vec2 slope;   // which way the face is turned here
uniform vec2 view, tilt, light;
uniform vec4 frame;                   // centre of the portrait, pixels per page unit, radius of the shapes
uniform vec2 middle;                  // centre of the shapes, from there
uniform vec3 morph, lens;             // from, to, progress; x, y, radius
uniform float time, dpr, lift, count, shown;
uniform sampler2D glyphs, curve, paths;
flat out vec3 ink;                    // opacity, boldness, sharpness
flat out float reach;
out vec2 uv;
const float PI = 3.14159265;
struct Mark { vec2 p; float size, angle, opacity, bold; int glyph; };
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
vec3 turn(vec3 p, float yaw, float pitch) { p.xz = mat2(cos(yaw), -sin(yaw), sin(yaw), cos(yaw)) * p.xz; p.yz = mat2(cos(pitch), -sin(pitch), sin(pitch), cos(pitch)) * p.yz; return p; }
float far(float z) { return smoothstep(-1.1, 1.0, z); }

Mark scatter(float id) {
  vec2 p = (vec2(hash(id + .3), hash(id * 1.7 + .9)) - .5) * view * 1.08 + view * .5 - frame.xy;
  return Mark(p + 9. * vec2(sin(time * .6 + id), cos(time * .5 + id * 1.3)), look.x * frame.z, look.w + hash(id) * 2. - 1., .2 * at.w, look.y, int(look.z));
}
Mark portrait() {
  vec3 q = turn(vec3(at.xy - vec2(197., 150.), at.z + 10.), tilt.x, tilt.y); float k = 900. / (900. - q.z) * frame.z;
  return Mark(q.xy * k + vec2(0., 2. * frame.z), look.x * k, look.w, at.w * (1. + clamp(dot(slope, light), -.45, .5)), look.y, int(look.z));
}
vec3 fibre(float eta, float psi, float phi) { vec4 x = vec4(cos(eta) * vec2(cos(phi), sin(phi)), sin(eta) * vec2(cos(phi + psi), sin(phi + psi))); return x.xyz / (1. - x.w) / 2.62; }
Mark hopf(float id) {
  float f = mod(id, 96.), shell = floor(f / 32.), n = floor(count / 96.), eta = .34 + .255 * shell, psi = 2. * PI * mod(f, 32.) / 32. + time * (.13 - .05 * shell), phi = 2. * PI * floor(id / 96.) / n + time * .16;
  float yaw = time * .1 + tilt.x * 3., pitch = 1.02 + .22 * sin(time * .13) + tilt.y * 3.;
  vec3 a = turn(fibre(eta, psi, phi).xzy, yaw, pitch), b = turn(fibre(eta, psi, phi + .02).xzy, yaw, pitch); float k = 3.4 / (3.4 - a.z), kb = 3.4 / (3.4 - b.z); vec2 p = a.xy * k, d = b.xy * kb - p;
  float main = mod(f, 8.) < 1. ? 1. : 0., live = floor(id / 96.) < n ? 1. : 0.;
  return Mark(p * frame.w * 1.1, frame.w * (.0195 + .013 * main) * k, atan(d.y, d.x), live * (.1 + .62 * pow(far(a.z), 1.6) + .3 * main * far(a.z)), .05, int(look.z));
}
vec3 step3(float u) { u = clamp(u, 0., 510.999); int i = int(u); return mix(texelFetch(curve, ivec2(i, 0), 0).xyz, texelFetch(curve, ivec2(i + 1, 0), 0).xyz, fract(u)); }
vec3 cell(float u) {                  // the cube stands on a corner, so that no direction is hidden
  vec3 q = (step3(u - .22) + 2. * step3(u) + step3(u + .22)) * .15; q = vec3((q.x - q.z) * .7071, (q.x + q.y + q.z) * .57735, (2. * q.y - q.x - q.z) * .40825);
  return turn(q, time * .15 + .5 + tilt.x * 3., .16 + .1 * sin(time * .21) + tilt.y * 3.);
}
Mark cube(float id) {
  float s = fract(id / count + time * .0016), u = s * 511.; vec3 q = cell(u), n = cell(u + .06); float k = 2.9 / (2.9 - q.z), pulse = pow(.5 + .5 * sin(s * 63. - time * 1.6), 24.); vec2 p = q.xy * k, d = n.xy * 2.9 / (2.9 - n.z) - p;
  float on = mod(id, 4.) < 1. ? smoothstep(0., .012, s) * smoothstep(1., .988, s) : 0.;
  return Mark(p * frame.w * .95, frame.w * (.031 + .007 * pulse) * k, atan(d.y, d.x), on * (.07 + .8 * pow(far(q.z * 1.3), 2.1) + .35 * pulse), .03, hash(id * 3.1) < .5 ? 0 : 1);
}
float ground(vec2 p) { float h = .22 * dot(p, p) + .03 * cos(11. * p.x) * cos(10. * p.y); vec2 d; ${hills.map(([x, y, a, k]) => `d = p - vec2(${x.toFixed(3)}, ${y.toFixed(3)}); h += ${a.toFixed(3)} * exp(-${k.toFixed(1)} * dot(d, d));`).join(' ')} return h; }
vec3 place(vec2 g, float h) { return turn(vec3(g.x, .06 - h * .78, g.y), time * .11 + tilt.x * 3., .86 + tilt.y * 2.); }
Mark surface(float id) {              // symbols on a spiral of equal areas, laid along the level curves; twelve streams run downhill
  bool runs = id >= 6000. && id < 6480.; float m = id < 6000. ? id : id - 480., r = sqrt((m + .5) / (count - 480.)) * .98, a = m * 2.39996323; vec2 g = r * vec2(cos(a), sin(a)), way = vec2(0.); float fade = smoothstep(.98, .8, r), glow = 0.;
  if (runs) { float j = id - 6000., line = mod(j, 12.), s = fract(floor(j / 12.) / 40. + time * .045 + hash(line)); s *= 63.; int i = int(s); vec2 q = texelFetch(paths, ivec2(i, int(line)), 0).xy, w = texelFetch(paths, ivec2(min(i + 1, 63), int(line)), 0).xy; g = mix(q, w, fract(s)); way = w - q; fade = smoothstep(0., 5., s) * smoothstep(63., 46., s); glow = 1.; }
  float h = ground(g), e = .02; vec2 up = vec2(ground(g + vec2(e, 0.)), ground(g + vec2(0., e))) - h; vec3 n = normalize(vec3(-up.x, e, -up.y)); if (!runs) way = vec2(-up.y, up.x); way *= e / max(length(way), 1e-6);
  vec3 q = place(g, h + glow * .015), b = place(g + way, ground(g + way) + glow * .015); float k = 3.4 / (3.4 - q.z), lit = clamp(dot(n, normalize(vec3(-.7, .62, .35))), 0., 1.), level = abs(fract(h * 9.) - .5) * 2., contour = smoothstep(.72, .97, level);
  vec2 d = b.xy * 3.4 / (3.4 - b.z) - q.xy * k; bool wide = frame.w > 160. * frame.z; float turned = atan(d.y, d.x); if (abs(turned) > PI * .5) turned -= sign(turned) * PI;
  return Mark((q.xy * k + vec2(0., .06)) * frame.w * (wide ? 1.05 : 1.36), frame.w * (.0175 + .004 * contour + .0085 * glow) * k * (wide ? 1. : 1.25), turned, fade * mix((.1 + .62 * pow(lit, 1.6) + .5 * contour) * (.4 + .6 * far(q.z)), 1., glow), .045 + .025 * glow, int(look.z));
}
Mark shape(int k, float id) { if (k == 1) return portrait(); if (k == 0) return scatter(id); Mark m; if (k == 2) m = hopf(id); else if (k == 3) m = cube(id); else m = surface(id); m.p += middle; return m; }

void main() {
  float id = float(gl_InstanceID), r = hash(id + .17); int from = int(morph.x), to = int(morph.y);
  float wait = from == 0 ? .38 * (1. - at.y / 311.) + .2 * r : .26 * r + .24 * length((at.xy - vec2(197., 140.)) / 260.), e = clamp((morph.z - wait) / .48, 0., 1.); e = e * e * e * (e * (6. * e - 15.) + 10.);
  Mark b = shape(to, id);
  if (e < 1.) {
    Mark a = shape(from, id); float arc = sin(PI * e), w = arc * (from == 0 ? .5 : 1.) * (r - .3); vec2 p = mix(a.p, b.p, e) * (1. + .34 * arc * r * (from == 0 ? .3 : 1.)); p = mat2(cos(w), sin(w), -sin(w), cos(w)) * p;
    if (e < .5) { b.glyph = a.glyph; b.bold = a.bold; } b.p = p; b.size = mix(a.size, b.size, e); b.angle = mix(a.angle, b.angle, e) + arc * (r - .5) * 3.; b.opacity = mix(a.opacity, b.opacity, e) * (1. - .3 * arc);
  }
  float face = to == 1 ? e : from == 1 ? 1. - e : 0.; vec2 p = b.p + frame.xy;
  if (lens.z > 1. && face > 0.) { vec2 d = p - lens.xy; float l = length(d) + 1e-3, q = l / lens.z; p += d / l * lens.z * .2 * face * exp(-pow((q - .95) * 3.4, 2.)); b.opacity *= 1. - face * (1. - smoothstep(.8, 1.02, q)); }
  p.y -= lift * lift * (60. + 420. * r); p.x += lift * lift * 160. * (hash(id + 5.) - .5); b.opacity *= shown * (1. - .85 * smoothstep(.25, 1., lift));
  vec4 box = texelFetch(glyphs, ivec2(b.glyph, 0), 0); float pixels = texelFetch(glyphs, ivec2(b.glyph, 1), 0).x; vec2 half_ = box.zw * .5, c = corner * half_ / pixels * b.size; float s = sin(b.angle), o = cos(b.angle);
  p += vec2(o * c.x - s * c.y, s * c.x + o * c.y); gl_Position = vec4(p / view * vec2(2., -2.) + vec2(-1., 1.), 0., b.opacity < .012 ? -1. : 1.);
  uv = (box.xy + half_ + corner * half_); ink = vec3(min(b.opacity, 1.), b.bold, b.size * dpr); reach = 12. / pixels;
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D sheet; uniform vec3 colour; flat in vec3 ink; flat in float reach; in vec2 uv; out vec4 result;
void main() { float d = (texture(sheet, uv / vec2(textureSize(sheet, 0))).r - .5) * reach + ink.y, a = clamp(d * ink.z + .5, 0., 1.) * ink.x; result = vec4(colour * a, a); }`;

// The photograph, seen through the lens
const lensVertex = `#version 300 es
precision highp float; layout(location = 0) in vec2 corner; uniform vec2 view; uniform vec3 lens; out vec2 p;
void main() { p = lens.xy + corner * (lens.z + 3.); gl_Position = vec4(p / view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.); }`;
const lensFragment = `#version 300 es
precision highp float; uniform sampler2D photo; uniform vec4 frame; uniform vec3 lens, colour; uniform vec2 shift; uniform float dpr, strength; in vec2 p; out vec4 result;
void main() { vec2 q = (p - frame.xy) / frame.z - shift - vec2(0., 2.) + vec2(197., 150.); float d = length(p - lens.xy); vec4 c = texture(photo, q / vec2(394., 311.)); float a = c.a * (1. - smoothstep(lens.z * .8, lens.z, d)); float ring = clamp(1.1 - abs(d - lens.z) * dpr, 0., 1.) * .4; if (q.y > 311.) discard; result = vec4(c.rgb * a + colour * ring, a + ring) * strength; }`;

/* ---- data ---- */

const unzip = async url => { const r = await fetch(url); if (!r.ok) throw new Error(url); return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); };
const picture = async url => { const i = new Image(); i.src = url; await i.decode(); return i; };

async function read(theme, info) {
  const data = await unzip(`assets/portrait/${theme}.bin.gz`), n = info.count[theme], dy = new Uint16Array(data, 0, n), X = new Uint16Array(data, 2 * n, n), rest = new Uint8Array(data, 4 * n), out = new Float32Array(10 * n), [low, high] = info.depth;
  const cell = 6, gw = Math.ceil(W / cell) + 1, gh = Math.ceil(H / cell) + 1, sum = new Float32Array(gw * gh), num = new Float32Array(gw * gh); let y = 0;
  for (let i = 0; i < n; i++) {
    y += dy[i]; const [size, bold] = info.styles[rest[i]], z = lerp(low, high, rest[4 * n + i] / 255), k = 10 * i, px = X[i] / 96, py = y / 96;
    out[k] = px; out[k + 1] = py; out[k + 2] = z; out[k + 3] = rest[3 * n + i] / 255; out[k + 4] = size; out[k + 5] = bold; out[k + 6] = rest[n + i]; out[k + 7] = rest[2 * n + i] * PI / 32;
    const c = Math.round(py / cell) * gw + Math.round(px / cell); sum[c] += z; num[c]++;
  }
  // The slope of the face, from the depths on a coarse grid
  const z = (x, y) => { let s = 0, m = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = clamp(x + i, 0, gw - 1), b = clamp(y + j, 0, gh - 1); s += sum[b * gw + a]; m += num[b * gw + a]; } return m ? s / m : NaN; };
  for (let k = 0; k < out.length; k += 10) { const x = Math.round(out[k] / cell), y = Math.round(out[k + 1] / cell), c = z(x, y), d = (a, b) => (Number.isNaN(a) || Number.isNaN(b) ? 0 : (b - a) / (2 * cell)); out[k + 8] = -d(z(x - 1, y), z(x + 1, y)); out[k + 9] = -d(z(x, y - 1), z(x, y + 1)); if (Number.isNaN(c)) out[k + 8] = out[k + 9] = 0; }
  return out;
}

/* ---- the figure ---- */

export default async function hero(figure, buttons, still) {
  const section = figure.closest('.hero'), caption = figure.querySelector('.portrait-caption'), narrow = matchMedia('(max-width: 980px)'), touch = matchMedia('(hover: none)');
  const info = await (await fetch('assets/portrait/symbols.json')).json(), name = () => (C.dark ? 'dark' : 'light');
  let theme = name(), [marks, sheet] = await Promise.all([read(theme, info), picture('assets/portrait/symbols.webp')]);

  mount(section, fig => {
    const gl = fig.g, make = (v, f) => { const p = gl.createProgram(); for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name] = gl.getUniformLocation(p, name); } return { p, u }; };
    const symbols = make(vertex, fragment), glass = make(lensVertex, lensFragment);
    const texture = (unit, set, filter = gl.NEAREST) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); set(); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
    const floats = (unit, w, h, data) => texture(unit, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, data));
    const G = info.glyphs.length, table = new Float32Array(8 * G); info.glyphs.forEach(([x, y, w, h, p], i) => { table.set([x, y, w, h], 4 * i); table[4 * (G + i)] = p; });
    texture(0, () => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, sheet), gl.LINEAR); floats(1, G, 2, table); floats(2, 512, 1, hilbert()); floats(3, 64, 12, descents(12));
    let photo = false; picture('assets/portrait/photo.webp').then(i => { texture(4, () => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, i); }, gl.LINEAR); photo = true; fig.redraw(); });

    const quad = gl.createBuffer(), data = gl.createBuffer(), plain = gl.createVertexArray(), all = gl.createVertexArray();
    const corners = vao => { gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); };
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); corners(plain); corners(all);
    gl.bindBuffer(gl.ARRAY_BUFFER, data); [[1, 4, 0], [2, 4, 16], [3, 2, 32]].forEach(([k, n, o]) => { gl.enableVertexAttribArray(k); gl.vertexAttribPointer(k, n, gl.FLOAT, false, 40, o); gl.vertexAttribDivisor(k, 1); });
    const load = () => { gl.bindBuffer(gl.ARRAY_BUFFER, data); gl.bufferData(gl.ARRAY_BUFFER, marks, gl.STATIC_DRAW); }; load();

    /* what is shown, and when it changes */
    let from = NONE, to = FACE, progress = 0, hold = 9, turnOf = 0, chosen = null, frame = [0, 0, 1, 1], middle = [0, 0], tilt = [0, 0], aim = [0, 0], over = false, lens = { x: 0, y: 0, r: 0, tx: 0, ty: 0 }, idle = 2.4, glide = -1, shown = 0, lift = 0;
    const words = () => captions[Object.keys(SHAPES).find(k => SHAPES[k] === to)] || `The author, in ${(marks.length / 10).toLocaleString('en')} mathematical symbols. ${touch.matches ? 'Touch' : 'Point at'} the portrait to see the photograph.`;
    function go(shape, seconds) { if (shape === to) { hold = seconds; return; } from = progress < .5 ? from : to; to = shape; progress = motion.still ? 2 : 0; hold = seconds; glide = -1; idle = 5; buttons.forEach(b => b.setAttribute('aria-pressed', SHAPES[b.dataset.shape] === to)); caption.classList.add('off'); setTimeout(() => { caption.textContent = words(); caption.classList.remove('off'); }, motion.still ? 0 : 260); fig.redraw(); }
    caption.textContent = words();
    buttons.forEach(b => {
      const shape = SHAPES[b.dataset.shape]; let timer; b.setAttribute('aria-pressed', 'false');
      b.addEventListener('click', () => { clearTimeout(timer); if (chosen === shape) { chosen = null; go(FACE, 10); } else { chosen = shape; go(shape, 20); } });
      b.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') timer = setTimeout(() => go(shape, 20), 140); });
      b.addEventListener('pointerleave', () => { clearTimeout(timer); if (chosen !== shape) hold = Math.min(hold, 3); });
    });
    const inside = (x, y) => x > frame[0] - 197 * frame[2] && x < frame[0] + 197 * frame[2] && y > frame[1] - 150 * frame[2];
    section.addEventListener('pointermove', e => { const r = fig.canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; aim = [clamp((x - frame[0]) / fig.w * 1.6, -1, 1), clamp((y - frame[1]) / fig.h * 1.6, -1, 1)]; over = to === FACE && inside(x, y); if (over) { if (lens.r < 2) { lens.x = x; lens.y = y; } lens.tx = x; lens.ty = y; idle = 5; glide = -1; if (motion.still) { lens.x = x; lens.y = y; lens.r = 42 * frame[2]; } } else if (motion.still) lens.r = 0; fig.redraw(); });
    section.addEventListener('pointerleave', () => { aim = [0, 0]; over = false; if (motion.still) { lens.r = 0; fig.redraw(); } });
    section.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') over = false; }); section.addEventListener('pointercancel', () => { over = false; });
    fig.canvas.addEventListener('webglcontextlost', e => { fig.canvas.style.display = 'none'; still(e.type); });

    return {
      still: 4,
      layout() { const a = figure.getBoundingClientRect(), b = fig.canvas.getBoundingClientRect(), box = figure.querySelector('.portrait-box')?.getBoundingClientRect() || a, s = box.width / W, wide = !narrow.matches, x = box.left - b.left, y = box.top - b.top; frame = [x + 197 * s, y + 150 * s, s, wide ? Math.min((fig.w - x) * .49, fig.h * .47) : box.height * .43]; middle = wide ? [(x + fig.w) / 2 - frame[0], fig.h / 2 - frame[1]] : [0, 4 * s]; },
      theme() { if (theme === name()) return; const t = theme = name(); read(t, info).then(m => { if (theme === t) { marks = m; load(); if (to === FACE) caption.textContent = words(); fig.redraw(); } }); },
      step(dt, t) {
        shown = Math.min(1, shown + dt / .7); progress = Math.min(2, progress + dt / (from === NONE ? 2.5 : 2.1));
        lift = clamp((64 - fig.canvas.getBoundingClientRect().top - frame[1] + 150 * frame[2]) / (380 * frame[2])); if (lift > .02) { glide = -1; idle = Math.max(idle, 2); } // the portrait dissolves as it leaves the page at the top
        const k = 1 - exp(-dt * 4); tilt[0] += ((aim[0] || .32 * sin(t * .5)) - tilt[0]) * k; tilt[1] += ((aim[1] || .2 * sin(t * .37)) - tilt[1]) * k;
        // now and then the lens crosses the face by itself, and the symbols build something else
        if (to === FACE && progress >= 1 && !over) { idle -= dt; if (glide < 0 && idle < 0 && photo) glide = 0; if (glide >= 0) { glide += dt / 5.2; const u = ease(glide); lens.tx = frame[0] + lerp(-62, 66, u) * frame[2]; lens.ty = frame[1] + (-6 - 26 * sin(PI * u)) * frame[2]; if (lens.r < 1) { lens.x = lens.tx; lens.y = lens.ty; } if (glide > 1) { glide = -1; idle = 7; } } }
        const want = to !== FACE || !photo || lift > .02 ? 0 : over ? 42 : glide >= 0 ? 46 * Math.min(1, 5 * glide, 5 * (1 - glide)) : 0; lens.r += (want * frame[2] - lens.r) * (1 - exp(-dt * 7)); if (lens.r < .6 && !want) lens.r = 0; const m = 1 - exp(-dt * 11); lens.x += (lens.tx - lens.x) * m; lens.y += (lens.ty - lens.y) * m;
        if (!over && glide < 0) hold -= dt; if (hold < 0) { if (to === FACE) { const order = Object.values(SHAPES); go(order[turnOf++ % 3], 9); } else { chosen = null; go(FACE, 12); } }
      },
      draw() {
        const c = C.dark ? [.961, .961, .961] : [.098, .098, .098], a = [tilt[0] * .16, -tilt[1] * .1]; gl.viewport(0, 0, fig.canvas.width, fig.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        if (lens.r > 1 && photo) { const { p, u } = glass; gl.useProgram(p); gl.uniform2f(u.view, fig.w, fig.h); gl.uniform3f(u.lens, lens.x, lens.y, lens.r); gl.uniform4f(u.frame, ...frame); gl.uniform2f(u.shift, 22 * sin(a[0]), 22 * sin(a[1])); gl.uniform3f(u.colour, ...c); gl.uniform1f(u.dpr, fig.dpr); gl.uniform1f(u.strength, clamp(lens.r / (12 * frame[2]))); gl.uniform1i(u.photo, 4); gl.bindVertexArray(plain); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        const { p, u } = symbols, n = marks.length / 10; gl.useProgram(p); gl.uniform1i(u.sheet, 0); gl.uniform1i(u.glyphs, 1); gl.uniform1i(u.curve, 2); gl.uniform1i(u.paths, 3);
        gl.uniform2f(u.view, fig.w, fig.h); gl.uniform4f(u.frame, ...frame); gl.uniform2f(u.middle, ...middle); gl.uniform2f(u.tilt, ...a); gl.uniform2f(u.light, tilt[0] * .55, tilt[1] * .55); gl.uniform3f(u.morph, from, to, Math.min(progress, 1)); gl.uniform3f(u.lens, lens.x, lens.y, photo ? lens.r : 0); gl.uniform1f(u.time, fig.t); gl.uniform1f(u.dpr, fig.dpr); gl.uniform1f(u.lift, motion.still ? 0 : lift); gl.uniform1f(u.count, n); gl.uniform1f(u.shown, motion.still ? 1 : ease(shown)); gl.uniform3f(u.colour, ...c);
        gl.bindVertexArray(all); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      },
    };
  }, { gl: true, before: section.firstElementChild, most: 7e6 });
}
