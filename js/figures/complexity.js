// Computer science: an AVL tree taking in random numbers and turning itself to stay shallow, beside the usual growth curves.
import { C, clamp, disc, ease, easeOut, fade, fill, lerp, line, partial, rng, seg, stroke, tex, text } from '../draw.js';

export default fig => {
  let r = rng(21), root = null, size = 0, wait = .2, found = null, all = [];
  const H = n => n ? n.h : 0, fix = n => { n.h = 1 + Math.max(H(n.l), H(n.r)); return n; };
  const right = n => { const m = n.l; n.l = m.r; m.r = fix(n); return fix(m); }, left = n => { const m = n.r; n.r = m.l; m.l = fix(n); return fix(m); };
  function insert(n, v) { if (!n) { const e = { v, h: 1, x: null, y: null, age: 0 }; all.push(e); return e; } if (v < n.v) n.l = insert(n.l, v); else n.r = insert(n.r, v); fix(n); const b = H(n.l) - H(n.r); if (b > 1) { if (H(n.l.l) < H(n.l.r)) n.l = left(n.l); return right(n); } if (b < -1) { if (H(n.r.r) < H(n.r.l)) n.r = right(n.r); return left(n); } return n; }
  const target = () => { let i = 0; const go = (n, d, up) => { if (!n) return; go(n.l, d + 1, n); n.tx = i++; n.ty = d; n.up = up; go(n.r, d + 1, n); }; go(root, 0, null); return i; };
  const look = v => { const path = []; let n = root; while (n) { path.push(n); if (v === n.v) break; n = v < n.v ? n.l : n.r; } return path; };
  return {
    still: 14,
    step(dt) {
      wait -= dt; if (wait <= 0) { if (found) { found = null; if (size >= 31) { root = null; size = 0; all = []; } wait = .35; } else if (size < 31) { root = insert(root, r()); size++; wait = size < 8 ? .5 : .3; target(); if (size === 31) wait = 1; } else { found = { path: look(r.pick(all).v), t: 0 }; if (found.path.length < 4) found = { path: look(all.find(n => !n.l && !n.r).v), t: 0 }; wait = 4.4; } }
      if (found) found.t += dt; for (const n of all) { if (n.x === null) { n.x = n.up?.x ?? n.tx; n.y = n.up?.y ?? n.ty; } const k = 1 - Math.exp(-dt * 7); n.x += (n.tx - n.x) * k; n.y += (n.ty - n.y) * k; n.age += dt; }
    },
    draw(g, t) {
      const w = fig.w, h = fig.h, m = w * .55, X = x => lerp(10, m - 14, (x + .5) / Math.max(size, 7)), Y = y => 16 + y * Math.min(38, (h - 40) / 5);
      for (const n of all) if (n.up && n.x !== null) { seg(g, X(n.up.x), Y(n.up.y), X(n.x), Y(n.y)); stroke(g, C.edge, 1); }
      const steps = found ? found.t / .42 : 0; if (found) { const p = found.path.slice(0, Math.floor(steps) + 1).map(n => [X(n.x), Y(n.y)]); if (p.length > 1) { line(g, p); stroke(g, C.ink, 2.2); } }
      for (const n of all) { if (n.x === null) continue; const i = found ? found.path.indexOf(n) : -1, on = i >= 0 && i <= steps, u = easeOut(n.age * 3); disc(g, X(n.x), Y(n.y), (on ? 4.6 : 3.5) * u); fill(g, on ? C.ink : fig.ground); disc(g, X(n.x), Y(n.y), (on ? 4.6 : 3.5) * u); stroke(g, on ? C.ink : C.ink2, 1.1); }
      text(g, found ? `${size} numbers, ${found.path.length} comparisons` : `${size} number${size === 1 ? '' : 's'}`, 6, h - 9, { size: 13.5, style: 'italic', align: 'left', color: C.ink3 });
      // growth curves
      const x0 = m + 14, x1 = w - 6, y0 = h - 20, y1 = 8, N = 24, u = ease(t / 2.6), P = f => { const pts = []; for (let i = 0; i <= 60; i++) { const n = lerp(1, N, i / 60), v = f(n) / N; if (v > 1.02) { break; } pts.push([lerp(x0, x1, (n - 1) / (N - 1)), lerp(y0, y1, v)]); } return pts; };
      seg(g, x0, y0, x1, y0); stroke(g, C.edge, 1); seg(g, x0, y0, x0, y1); stroke(g, C.edge, 1); tex(g, 'n', x1 - 3, y0 + 11, { size: 14, color: C.ink3 });
      const curves = [['2^n', n => 2 ** n], ['n^2', n => n * n], ['n" log "n', n => n * Math.log2(n)], ['n', n => n], ['"log "n', n => Math.log2(n)]]; curves.forEach(([name, f], i) => { const p = P(f), me = i === 4; partial(g, p, u); stroke(g, me ? C.ink : fade(C.ink3, .45 + .13 * i), me ? 2.2 : 1.1); });
      const end = P(curves[4][1]).at(-1), pulse = P(curves[4][1])[Math.min(60, Math.round(60 * clamp(size / N)))]; tex(g, 'O("log "n)', end[0], end[1] - 14, { size: 15, align: 'right', color: C.ink, halo: fig.ground }); tex(g, 'O(n)', lerp(x0, x1, .8), lerp(y0, y1, .62), { size: 13.5, align: 'left', color: C.ink3, halo: fig.ground }); tex(g, 'O(n^2)', lerp(x0, x1, .2), y1 + 8, { size: 13.5, align: 'left', color: C.ink3, halo: fig.ground }); if (u >= 1) fill(disc(g, pulse[0], pulse[1], 3.4), C.ink);
    },
  };
};
