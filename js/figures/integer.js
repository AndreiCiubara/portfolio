// Quantitative methods: an integer program. Cutting planes, taken from the hull of the whole-number points, trim the region.
import { C, arrow, clamp, disc, ease, easeOut, fade, fill, hypot, lerp, line, rng, seg, stroke, tex, text } from '../draw.js';

export default fig => {
  const NX = 9, NY = 5, beat = 1.7; let seed = 5, stages, points, obj, t0 = 0;
  const clip = (P, [a, b, c]) => { const out = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = a * p[0] + b * p[1] - c, v = a * q[0] + b * q[1] - c; if (u <= 1e-9) out.push(p); if (u * v < -1e-12) { const t = u / (u - v); out.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); } }); return out; };
  const best = P => P.reduce((a, p) => obj[0] * p[0] + obj[1] * p[1] > obj[0] * a[0] + obj[1] * a[1] + 1e-9 ? p : a);
  function build() {
    const r = rng(seed++); obj = [1, 1.25 + r()]; let P = [[0, 0], [NX, 0], [NX, NY], [0, NY]]; P = clip(P, [1, .35 + .25 * r(), 6.6 + 1.6 * r()]); P = clip(P, [.28 + .16 * r(), 1, 4.5 + .7 * r()]); P = clip(P, [-1, .5 + .3 * r(), 1.6 + r()]); P = clip(P, [.95, 1, 7.6 + .9 * r()]);
    points = []; for (let x = 0; x <= NX; x++) for (let y = 0; y <= NY; y++) points.push([x, y, clip([[x, y], [x, y], [x, y]], [0, 0, 1]) && inside(P, x, y)]);
    const pts = points.filter(p => p[2]).sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = l => { const h = []; for (const p of l) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (p[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (p[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; }, hull = [...half(pts), ...half([...pts].reverse())];
    const facets = hull.map((p, i) => { const q = hull[(i + 1) % hull.length], a = q[1] - p[1], b = p[0] - q[0]; return [a, b, a * p[0] + b * p[1]]; });
    stages = [{ P, z: best(P), cut: null }]; for (let k = 0; k < 6; k++) { const { P, z } = stages.at(-1); if (Math.abs(z[0] - Math.round(z[0])) + Math.abs(z[1] - Math.round(z[1])) < 1e-6) break; const f = facets.map(f => ({ f, v: (f[0] * z[0] + f[1] * z[1] - f[2]) / hypot(f[0], f[1]) })).sort((a, b) => b.v - a.v)[0].f, Q = clip(P, f); stages.push({ P: Q, z: best(Q), cut: f, from: P }); }
    if (stages.length < 3 || stages.length > 5) build();
  }
  function inside(P, x, y) { return P.every((p, i) => { const q = P[(i + 1) % P.length]; return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) >= -1e-9; }); }
  build();
  return {
    still: 6.5, step(dt, t) { if (t - t0 > stages.length * beat + 4) { t0 = t; build(); } },
    draw(g, t) {
      const s = t - t0, w = fig.w, h = fig.h, u = Math.min((w - 40) / (NX + .4), (h - 26) / (NY + .3)), X = x => 16 + u * x, Y = y => h - 14 - u * y, at = p => [X(p[0]), Y(p[1])], i = clamp(Math.floor(s / beat), 0, stages.length - 1), v = s / beat - i, S = stages[i], out = clamp((s - stages.length * beat - 3.4) / .5); g.globalAlpha = Math.min(1 - out, ease(s / .5));
      arrow(g, X(0), Y(0), X(NX + .3), Y(0), C.ink3, 1, 6); arrow(g, X(0), Y(0), X(0), Y(NY + .1), C.ink3, 1, 6);
      if (S.from) { line(g, S.from.map(at), true); fill(g, fade(C.ink3, .16 * (1 - ease((v - .35) / .4)))); }
      line(g, S.P.map(at), true); fill(g, fade(C.ink3, .16)); line(g, S.P.map(at), true); stroke(g, C.ink2, 1.3);
      if (S.cut) { const [a, b, c] = S.cut, n = hypot(a, b), p = [a * c / n / n, b * c / n / n], d = [-b / n, a / n], e = ease(v / .45); g.save(); g.beginPath(); g.rect(X(0) - 6, 0, w, h - 8); g.clip(); line(g, [at([p[0] - 14 * d[0], p[1] - 14 * d[1]]), at([lerp(p[0] - 14 * d[0], p[0] + 14 * d[0], e), lerp(p[1] - 14 * d[1], p[1] + 14 * d[1], e)])]); stroke(g, C.ink, 1.5, [6, 4]); g.restore(); }
      for (const [x, y, on] of points) { disc(g, X(x), Y(y), on ? 2.5 : 1.5); fill(g, on ? C.ink : fade(C.ink3, .5)); }
      const prev = stages[Math.max(0, i - 1)].z, m = i ? ease((v - .45) / .4) : 1, z = [lerp(prev[0], S.z[0], m), lerp(prev[1], S.z[1], m)], [zx, zy] = at(z), whole = i === stages.length - 1 && m >= 1, k = hypot(obj[0], -obj[1]);
      seg(g, zx - 60 * obj[1] / k, zy - 60 * obj[0] / k, zx + 60 * obj[1] / k, zy + 60 * obj[0] / k); stroke(g, fade(C.ink3, .8), 1); arrow(g, zx, zy, zx + 30 * obj[0] / k, zy - 30 * obj[1] / k, C.ink, 1.4, 7); disc(g, zx, zy, 5); fill(g, whole ? C.ink : fig.ground); disc(g, zx, zy, 5); stroke(g, C.ink, 1.8);
      const label = `(${z.map(c => Math.abs(c - Math.round(c)) < 1e-6 ? Math.round(c) : c.toFixed(2)).join(', ')})`; tex(g, label, w - 8, 12, { size: 15, align: 'right', color: C.ink }); text(g, whole ? 'whole: optimal' : i ? `cut ${i}` : 'relaxation', w - 8, 32, { size: 13.5, style: 'italic', align: 'right', color: C.ink3 }); g.globalAlpha = 1;
    },
  };
};
