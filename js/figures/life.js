// TheHackLab: Conway's Game of Life with Gosper's glider gun, the first pattern known to grow for ever.
import { C, box, clamp, ease, fade, fill, floor, stroke } from '../draw.js';

export default fig => {
  const gun = '........................O...........|......................O.O...........|............OO......OO............OO|...........O...O....OO............OO|OO........O.....O...OO..............|OO........O...O.OO....O.O...........|..........O.....O.......O...........|...........O...O....................|............OO......................'.split('|');
  const beat = .085; let W, H, s, a, b, age, wait = 0, gen = 0, drawing = null, x0, y0;
  const reset = () => { a = new Uint8Array(W * H); b = new Uint8Array(W * H); age = new Float32Array(W * H); gen = 0; gun.forEach((row, j) => [...row].forEach((c, i) => { if (c === 'O') a[(j + 2) * W + i + 2] = 1; })); };
  function next() {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let n = 0; for (let j = Math.max(0, y - 1); j <= Math.min(H - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(W - 1, x + 1); i++) n += a[j * W + i]; const k = y * W + x; n -= a[k]; b[k] = n === 3 || (n === 2 && a[k]) ? 1 : 0; }
    [a, b] = [b, a]; if (++gen > 2400) reset();
  }
  return {
    still: 14, layout(w, h) { s = clamp(w / 62, 6, 10.5); W = floor(w / s); H = floor(h / s); x0 = (w - W * s) / 2; y0 = (h - H * s) / 2; if (W < 40) { W = 40; s = w / 40; H = floor(h / s); x0 = 0; y0 = (h - H * s) / 2; } reset(); },
    step(dt) { wait -= dt; if (wait < 0 && !drawing) { wait = beat; next(); } for (let k = 0; k < a.length; k++) age[k] += (a[k] - age[k]) * Math.min(1, dt * (a[k] ? 26 : 6)); },
    down(p) { drawing = {}; this.move(p); }, up() { drawing = null; },
    move(p) { if (!drawing) return; const x = floor((p.x - x0) / s), y = floor((p.y - y0) / s); if (x >= 0 && y >= 0 && x < W && y < H) { a[y * W + x] = 1; age[y * W + x] = 1; if (x + 1 < W && (x + y) % 2) a[y * W + x + 1] = 1; } },
    draw(g) {
      g.beginPath(); for (let i = 0; i <= W; i++) { g.moveTo(x0 + i * s, y0); g.lineTo(x0 + i * s, y0 + H * s); } for (let j = 0; j <= H; j++) { g.moveTo(x0, y0 + j * s); g.lineTo(x0 + W * s, y0 + j * s); } stroke(g, fade(C.border, .42), .6);
      for (let k = 0; k < a.length; k++) { const v = age[k]; if (v < .03) continue; const x = x0 + (k % W) * s, y = y0 + floor(k / W) * s, m = a[k] ? 1 : 1; box(g, x + m, y + m, s - 2 * m, s - 2 * m, 1.2); fill(g, a[k] ? C.ink : fade(C.ink3, v * .42)); }
      if (fig.pointer.inside && !fig.pointer.down) { const x = floor((fig.pointer.x - x0) / s), y = floor((fig.pointer.y - y0) / s); box(g, x0 + x * s, y0 + y * s, s, s); stroke(g, C.ink2, 1.2); }
    },
  };
};
