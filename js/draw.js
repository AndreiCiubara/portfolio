// Small drawing vocabulary shared by every figure: numbers, easing, colours, text and formulas on a canvas.

export const TAU = Math.PI * 2;
export const { abs, min, max, sin, cos, acos, sqrt, floor, ceil, round, exp, log, PI, hypot, atan2, sign } = Math;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const unlerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = t => (t = clamp(t), t * t * (3 - 2 * t));
export const ease = t => (t = clamp(t), t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOut = t => 1 - (1 - clamp(t)) ** 3;
export const span = (t, a, b) => ease((t - a) / (b - a));
export const range = (n, f = i => i) => Array.from({ length: n }, (_, i) => f(i));

// Seeded random numbers, so that a figure looks the same on every visit
export function rng(seed = 1) {
  const next = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  next.normal = () => sqrt(-2 * log(1 - next())) * cos(TAU * next());
  next.int = n => floor(next() * n);
  next.pick = list => list[floor(next() * list.length)];
  next.shuffle = list => { for (let i = list.length - 1; i > 0; i--) { const j = next.int(i + 1); [list[i], list[j]] = [list[j], list[i]]; } return list; };
  return next;
}

/* ---- colours: read from the stylesheet, so that the figures follow the theme ---- */

export const C = {};
const names = { bg: '--bg', ink: '--ink', ink2: '--ink-2', ink3: '--ink-3', rule: '--rule', border: '--border', edge: '--border-hover', card: '--card', c1: '--c1', c2: '--c2', c3: '--c3', c4: '--c4', c5: '--c5', c6: '--c6', c7: '--c7', c8: '--c8' };
const rgb = {};
export function readTheme() {
  const style = getComputedStyle(document.documentElement);
  for (const [key, name] of Object.entries(names)) {
    C[key] = style.getPropertyValue(name).trim();
    rgb[C[key]] = [1, 3, 5].map(i => parseInt(C[key].slice(i, i + 2), 16));
  }
  C.dark = rgb[C.bg][0] < 128;
}
export const parts = color => rgb[color] ??= [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16));
export const fade = (color, alpha) => { const [r, g, b] = parts(color); return `rgba(${r},${g},${b},${clamp(alpha).toFixed(3)})`; };
export const mix = (a, b, t) => { const p = parts(a), q = parts(b); return `rgb(${p.map((v, i) => round(lerp(v, q[i], clamp(t)))).join()})`; };

/* ---- strokes ---- */

export function line(g, points, close) {
  g.beginPath();
  for (let i = 0; i < points.length; i++) i ? g.lineTo(points[i][0], points[i][1]) : g.moveTo(points[i][0], points[i][1]);
  if (close) g.closePath();
  return g;
}
export const seg = (g, x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); return g; };
export const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, max(r, 0), 0, TAU); return g; };
export function stroke(g, color, width = 1, dash) { g.strokeStyle = color; g.lineWidth = width; if (dash) g.setLineDash(dash); g.stroke(); if (dash) g.setLineDash([]); }
export function fill(g, color) { g.fillStyle = color; g.fill(); }
export function box(g, x, y, w, h, r = 0) { g.beginPath(); r ? g.roundRect(x, y, w, h, min(r, abs(w) / 2, abs(h) / 2)) : g.rect(x, y, w, h); return g; }
export function head(g, x, y, angle, size, color) {
  g.beginPath(); g.moveTo(x, y);
  g.lineTo(x - size * cos(angle - .38), y - size * sin(angle - .38)); g.quadraticCurveTo(x - size * .62 * cos(angle), y - size * .62 * sin(angle), x - size * cos(angle + .38), y - size * sin(angle + .38));
  g.closePath(); fill(g, color);
}
export function arrow(g, x0, y0, x1, y1, color, width = 1, size = 7) {
  const a = atan2(y1 - y0, x1 - x0); seg(g, x0, y0, x1 - cos(a) * size * .6, y1 - sin(a) * size * .6); stroke(g, color, width); head(g, x1, y1, a, size, color);
}
// The point at a fraction of a polyline's length
export function along(points, t) {
  let total = 0; const L = points.map((p, i) => total += i ? hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), stop = total * clamp(t);
  for (let i = 1; i < points.length; i++) if (L[i] >= stop) { const u = (stop - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(points[i - 1][0], points[i][0], u), lerp(points[i - 1][1], points[i][1], u)]; }
  return points.at(-1);
}
// The first part of a polyline, up to a fraction of its length: lines that draw themselves
export function partial(g, points, t) {
  if (t >= 1) return line(g, points);
  let total = 0; const L = points.map((p, i) => total += i ? hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), stop = total * clamp(t);
  g.beginPath(); g.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    if (L[i] <= stop) { g.lineTo(points[i][0], points[i][1]); continue; }
    const u = (stop - L[i - 1]) / (L[i] - L[i - 1] || 1); g.lineTo(lerp(points[i - 1][0], points[i][0], u), lerp(points[i - 1][1], points[i][1], u)); break;
  }
  return g;
}

/* ---- text ---- */

const faces = { serif: '"CMU Serif", Georgia, serif', sans: 'Inter, system-ui, sans-serif', mono: '"CMU Typewriter", monospace', math: '"LM Math", "CMU Serif", serif' };
export const font = (size, face = 'serif', style = '') => `${style} ${size}px ${faces[face]}`;

export function text(g, string, x, y, { size = 13, face = 'serif', style = '', color = C.ink2, align = 'center', base = 'middle', halo, width = 4 } = {}) {
  g.font = font(size, face, style); g.textAlign = align; g.textBaseline = base === 'middle' ? 'alphabetic' : base;
  if (base === 'middle') y += size * (face === 'math' ? .25 : .31);
  if (halo) { g.strokeStyle = halo; g.lineWidth = width; g.lineJoin = 'round'; g.strokeText(string, x, y); }
  g.fillStyle = color; g.fillText(string, x, y);
}

// Letters as mathematical italics, the way TeX sets variables
const italic = ch => {
  const c = ch.codePointAt(0);
  if (ch === 'h') return 'ℎ';
  if (c >= 97 && c <= 122) return String.fromCodePoint(0x1D44E + c - 97);
  if (c >= 65 && c <= 90) return String.fromCodePoint(0x1D434 + c - 65);
  if (c >= 0x3B1 && c <= 0x3C9) return String.fromCodePoint(0x1D6FC + c - 0x3B1);
  return ch;
};
// A formula in one line: letters are variables, "quoted" text is upright, _ and ^ lower and raise what follows (one sign or {…})
const parsed = new Map();
function parse(s) {
  if (parsed.has(s)) return parsed.get(s);
  const out = []; const ch = [...s]; let i = 0;
  const run = (level, shift) => {
    let roman = false, buf = '';
    const flush = () => { if (buf) out.push([buf, level, shift]); buf = ''; };
    while (i < ch.length) {
      const c = ch[i];
      if (c === '}') { i++; break; }
      if (c === '"') { roman = !roman; i++; continue; }
      if (c === '_' || c === '^') { flush(); i++; const s2 = shift + (c === '_' ? .2 : -.36) * level; if (ch[i] === '{') { i++; run(level * .7, s2); } else { out.push([italic(ch[i++]), level * .7, s2]); } continue; }
      buf += roman ? c : italic(c); i++;
    }
    flush();
  };
  run(1, 0); parsed.set(s, out); return out;
}
export function tex(g, s, x, y, { size = 14, color = C.ink2, align = 'center', halo, width = 4 } = {}) {
  const runs = parse(s), font = k => `${(size * k).toFixed(2)}px ${faces.math}`; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  let total = 0; const widths = runs.map(([r, k]) => { g.font = font(k); const w = g.measureText(r).width; total += w; return w; });
  let at = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x; const from = at; y += size * .25;
  if (halo) { g.strokeStyle = halo; g.lineWidth = width; g.lineJoin = 'round'; runs.forEach(([r, k, d], i) => { g.font = font(k); g.strokeText(r, at, y + d * size); at += widths[i]; }); at = from; }
  g.fillStyle = color; runs.forEach(([r, k, d], i) => { g.font = font(k); g.fillText(r, at, y + d * size); at += widths[i]; });
  return total;
}

/* ---- three dimensions ---- */

// Rotation matrix from angles about the vertical and the horizontal axis; the camera looks along -z
export function spin(yaw, pitch) {
  const a = cos(yaw), b = sin(yaw), c = cos(pitch), d = sin(pitch);
  return [a, 0, b, b * d, c, -a * d, -b * c, d, a * c];
}
export const turn = (m, [x, y, z]) => [m[0] * x + m[1] * y + m[2] * z, m[3] * x + m[4] * y + m[5] * z, m[6] * x + m[7] * y + m[8] * z];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const unit = a => { const n = hypot(...a) || 1; return a.map(v => v / n); };
