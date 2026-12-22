// Tools: a small network of routers. Dijkstra's algorithm runs again whenever a link fails or comes back.
import { C, clamp, disc, ease, fade, fill, hypot, lerp, line, min, seg, stroke, text } from '../draw.js';

export default fig => {
  const N = [[.05, .5], [.2, .17], [.22, .8], [.39, .45], [.45, .87], [.52, .12], [.64, .6], [.76, .24], [.8, .86], [.95, .5]], L = [[0, 1], [0, 2], [1, 3], [2, 3], [1, 5], [2, 4], [3, 5], [3, 6], [4, 6], [5, 7], [6, 7], [6, 8], [4, 8], [7, 9], [8, 9], [6, 9]].map(([a, b]) => ({ a, b, up: true, k: 1 }));
  let P = [], path = [], packets = [], next = 0, change = 4.2, hot = -1; const at = i => [N[i][0] * fig.w, N[i][1] * fig.h];
  function route(from, to) { const D = N.map(() => Infinity), via = N.map(() => -1), todo = new Set(N.keys()); D[from] = 0; while (todo.size) { let u = -1; for (const i of todo) if (u < 0 || D[i] < D[u]) u = i; if (D[u] === Infinity) break; todo.delete(u); for (const l of L) if (l.up && (l.a === u || l.b === u)) { const v = l.a === u ? l.b : l.a, [x0, y0] = at(u), [x1, y1] = at(v), d = D[u] + hypot(x1 - x0, y1 - y0); if (d < D[v]) { D[v] = d; via[v] = u; } } } if (D[to] === Infinity) return []; const p = [to]; while (p[0] !== from) p.unshift(via[p[0]]); return p; }
  const link = (a, b) => L.find(l => (l.a === a && l.b === b) || (l.a === b && l.b === a)), update = () => { path = route(0, 9); };
  const toggle = l => { l.up = !l.up; update(); if (!path.length) { L.filter(m => !m.up && m !== l).forEach(m => { m.up = true; }); update(); if (!path.length) { l.up = true; update(); } } packets.forEach(p => { if (!link(p.at, p.to).up && p.u < .5) { p.lost = true; } }); };
  const near = p => { let best = -1, d = 14; L.forEach((l, i) => { const [x0, y0] = at(l.a), [x1, y1] = at(l.b), t = clamp(((p.x - x0) * (x1 - x0) + (p.y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2)), q = hypot(p.x - lerp(x0, x1, t), p.y - lerp(y0, y1, t)); if (q < d) { d = q; best = i; } }); return best; };
  return {
    still: 3, layout: update,
    step(dt) {
      change -= dt; if (change < 0) { change = 4.6; const down = L.filter(l => !l.up); if (down.length > 1 || (down.length && fig.rand() < .3)) toggle(down[0]); else if (path.length) { const i = 1 + fig.rand.int(path.length - 2), l = link(path[i], path[i + 1]) || link(path[0], path[1]); toggle(l); } }
      next -= dt; if (next < 0 && path.length) { next = .52; packets.push({ at: 0, to: path[1], u: 0, age: 0 }); }
      for (const p of packets) { if (p.lost) { p.age += dt * 2.5; continue; } const [x0, y0] = at(p.at), [x1, y1] = at(p.to); p.u += dt * 95 / hypot(x1 - x0, y1 - y0); if (p.u >= 1) { p.at = p.to; p.u = 0; if (p.at === 9) p.age = 9; else { const r = route(p.at, 9); if (r.length > 1) p.to = r[1]; else p.lost = true; } } } packets = packets.filter(p => p.age < 1);
      for (const l of L) l.k += ((l.up ? 1 : 0) - l.k) * min(1, dt * 6);
    },
    down(p) { const i = near(p); if (i >= 0) { toggle(L[i]); change = 7; } return false; }, move(p) { hot = near(p); fig.canvas.style.cursor = hot >= 0 ? 'pointer' : ''; }, leave() { hot = -1; },
    draw(g) {
      const on = new Set(path.slice(1).map((n, i) => link(path[i], n))); L.forEach((l, i) => { const [x0, y0] = at(l.a), [x1, y1] = at(l.b), m = on.has(l), q = (1 - l.k) * .5; if (q > .01) { seg(g, x0, y0, x1, y1); stroke(g, fade(C.ink3, .6 * (1 - l.k)), 1, [2, 4]); } for (const [a, b] of [[0, .5 - q * .7], [.5 + q * .7, 1]]) { seg(g, lerp(x0, x1, a), lerp(y0, y1, a), lerp(x0, x1, b), lerp(y0, y1, b)); if (q < .49) stroke(g, m ? C.ink : i === hot ? C.ink2 : C.edge, m ? 2.1 : i === hot ? 2 : 1.1); } if (l.k < .5) { const x = (x0 + x1) / 2, y = (y0 + y1) / 2, r = 4; g.beginPath(); g.moveTo(x - r, y - r); g.lineTo(x + r, y + r); g.moveTo(x + r, y - r); g.lineTo(x - r, y + r); stroke(g, C.ink, 1.5); } });
      for (const p of packets) { const [x0, y0] = at(p.at), [x1, y1] = at(p.to), x = lerp(x0, x1, p.u), y = lerp(y0, y1, p.u) + 26 * p.age ** 2; g.save(); g.globalAlpha = 1 - clamp(p.age); g.translate(x, y); g.rotate(Math.atan2(y1 - y0, x1 - x0) + p.age * 2); g.beginPath(); g.roundRect(-6, -4, 12, 8, 1.5); g.fillStyle = C.ink; g.fill(); g.strokeStyle = fig.ground; g.lineWidth = 1.2; g.stroke(); g.restore(); }
      // routers, with the four arrows of their usual sign
      N.forEach((_, i) => { const [x, y] = at(i), end = i === 0 || i === 9, r = 11, m = path.includes(i); disc(g, x, y, r); fill(g, end ? C.ink : fig.ground); disc(g, x, y, r); stroke(g, m ? C.ink : C.edge, 1.3); const c = end ? C.bg : m ? C.ink : C.ink3; g.beginPath(); for (const [dx, dy, inn] of [[1, 0, 1], [-1, 0, 1], [0, 1, 0], [0, -1, 0]]) { const a = inn ? 7 : 2.4, b = inn ? 2.4 : 7; g.moveTo(x + dx * a, y + dy * a); g.lineTo(x + dx * b, y + dy * b); const s = inn ? 1 : -1; g.moveTo(x + dx * b + (dx * s * 2.2 + dy * 2), y + dy * b + (dy * s * 2.2 + dx * 2)); g.lineTo(x + dx * b, y + dy * b); g.lineTo(x + dx * b + (dx * s * 2.2 - dy * 2), y + dy * b + (dy * s * 2.2 - dx * 2)); } stroke(g, c, 1.1); });
    },
  };
};
