// Chess: a closed knight's tour, found by Warnsdorff's rule with a little search: always go where the fewest exits are left.
import { C, clamp, disc, ease, fade, fill, floor, lerp, line, rng, sin, stroke } from '../draw.js';
import { board, piece } from '../chess.js';

export default fig => {
  const jumps = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], to = s => jumps.map(([a, b]) => [s % 8 + a, floor(s / 8) + b]).filter(([x, y]) => x >= 0 && y >= 0 && x < 8 && y < 8).map(([x, y]) => 8 * y + x);
  let seed = 1, tour, t0 = 0; const beat = .3;
  function find() {
    for (;;) { const r = rng(seed++), start = 8 * r.int(8) + r.int(8), seen = new Set([start]), path = [start]; while (path.length < 64) { const next = to(path.at(-1)).filter(s => !seen.has(s)).map(s => [to(s).filter(q => !seen.has(q)).length + r() * .5, s]).sort((a, b) => a[0] - b[0])[0]; if (!next) break; path.push(next[1]); seen.add(next[1]); } if (path.length === 64 && to(path[63]).includes(start)) return tour = [...path, start]; }
  }
  find();
  return {
    still: 64 * beat + .5, step(dt, t) { if (t - t0 > 64 * beat + 4.5) { t0 = t; find(); } },
    draw(g, t) {
      const S = floor((fig.w - 2) / 8) * 8, o = (fig.w - S) / 2, c = S / 8, s = (t - t0) / beat, i = clamp(floor(s), 0, 63), u = s >= 64 ? 1 : ease((s - i) / .8), P = k => [o + (tour[k] % 8 + .5) * c, o + (floor(tour[k] / 8) + .5) * c], out = clamp((t - t0 - 64 * beat - 4) / .4); board(g, o, o, S, fade(C.edge, .8), C.ink3); g.globalAlpha = 1 - out;
      const a = P(i), b = P(i + 1), x = lerp(a[0], b[0], u), y = lerp(a[1], b[1], u) - sin(Math.PI * u) * c * .5; const pts = []; for (let k = 0; k <= i; k++) pts.push(P(k)); pts.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]);
      line(g, pts); stroke(g, fig.ground, 4.5); line(g, pts); stroke(g, C.ink, 1.5); for (let k = 0; k <= i; k++) fill(disc(g, ...P(k), 2), C.ink);
      piece(g, 'N', x, y, c * 1.5); g.globalAlpha = 1;
    },
  };
};
