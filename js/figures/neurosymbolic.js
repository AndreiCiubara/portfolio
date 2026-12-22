// BAINSA: the example that opens the AlphaGeometry paper. AB = AC; are the angles at B and C equal? One new point settles it.
import { C, TAU, atan2, box, clamp, cos, disc, ease, easeOut, fade, fill, head, lerp, line, partial, seg, sin, stroke, tex, text } from '../draw.js';

export default fig => {
  const loop = 14.5, steps = [[.7, 'AB = AC', 'given'], [2.3, null, 'nothing new follows'], [4.5, null, 'let D be the midpoint of BC'], [6.6, 'BD = DC', ''], [7.9, 'ABD ≅ ACD', 'three equal sides'], [9.3, '∠ABC = ∠BCA', '']];
  const ticks = (g, a, b, n, u) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2, t = atan2(b[1] - a[1], b[0] - a[0]), s = 5.5 * u; for (let i = 0; i < n; i++) { const d = (i - (n - 1) / 2) * 4.5, X = x + d * cos(t), Y = y + d * sin(t); seg(g, X - s * sin(t), Y + s * cos(t), X + s * sin(t), Y - s * cos(t)); stroke(g, C.ink, 1.3); } };
  const angle = (g, p, a, b, r, u, n) => { const t0 = atan2(a[1] - p[1], a[0] - p[0]), t1 = atan2(b[1] - p[1], b[0] - p[0]); let d = t1 - t0; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(p[0], p[1], r + i * 4, t0, t0 + d * u, d < 0); stroke(g, C.ink, 1.4); } };
  return {
    still: 11,
    draw(g, t) {
      const s = t % loop, w = fig.w, h = fig.h, small = w < 460, on = (a, d = .5) => ease((s - a) / d), out = clamp((s - loop + .6) / .5); g.globalAlpha = 1 - out;
      const A = [w * .235, h * .15], B = [w * .075, h * .8], K = [w * .395, h * .8], D = [w * .235, h * .8];
      line(g, [A, B, K], true); fill(g, fade(C.ink3, .07)); partial(g, [A, B, K, A], on(0, 1.1)); stroke(g, C.ink, 1.5);
      const label = (v, p, dx, dy, u = 1) => { g.globalAlpha = u * (1 - out); fill(disc(g, ...p, 3), C.ink); tex(g, v, p[0] + dx, p[1] + dy, { size: 18, color: C.ink }); g.globalAlpha = 1 - out; };
      ticks(g, A, B, 1, on(.7)); ticks(g, A, K, 1, on(.7));
      const d = on(5.2, .5); if (d > 0) { partial(g, [A, D], on(5.4, .7)); stroke(g, C.ink, 1.3, [5, 4]); disc(g, ...D, 3 + 14 * on(5.2, 1)); stroke(g, fade(C.ink, 1 - on(5.2, 1)), 1.2); label('D', D, 0, 17, d); }
      if (s > 6.6) { ticks(g, B, D, 2, on(6.6)); ticks(g, D, K, 2, on(6.6)); }
      if (s > 7.9) { g.globalAlpha = on(7.9) * (1 - out) * (1 - .5 * on(9.3)); for (const P of [B, K]) { line(g, [A, P, D], true); fill(g, fade(C.ink, P === B ? .1 : .18)); } g.globalAlpha = 1 - out; }
      if (s > 9.3) { angle(g, B, K, A, 22, on(9.3), 2); angle(g, K, B, A, 22, on(9.3), 2); }
      label('A', A, 0, -16); label('B', B, -14, 6); label('C', K, 14, 6);

      /* the loop between the two halves */
      const x0 = w * .48, x1 = w - 24, bw = Math.min(132, (x1 - x0) * .4), mid0 = Math.max(h * .165, 56), e = [x0, mid0], m = [x1 - bw, mid0], bh = 32, engine = (s > .7 && s < 2.6) || (s > 6 && s < 9.9), model = s > 3.1 && s < 5.4;
      const node = (p, name, active) => { box(g, p[0], p[1] - bh / 2, bw, bh, 4); fill(g, active ? C.ink : fig.ground); box(g, p[0], p[1] - bh / 2, bw, bh, 4); stroke(g, active ? C.ink : C.edge, 1.1); text(g, name, p[0] + bw / 2, p[1], { size: bw < 110 ? 13 : 15, color: active ? C.bg : C.ink2 }); if (active) { const q = (t * .9) % 1, per = 2 * (bw + bh); g.save(); g.setLineDash([26, per - 26]); g.lineDashOffset = -q * per; box(g, p[0] - 3.5, p[1] - bh / 2 - 3.5, bw + 7, bh + 7, 6); g.strokeStyle = C.ink; g.lineWidth = 1.2; g.stroke(); g.restore(); } };
      node(e, bw < 110 ? 'engine' : 'symbolic engine', engine); node(m, bw < 110 ? 'model' : 'language model', model);
      const arc = (from, to, up, u) => { const pts = []; for (let i = 0; i <= 30; i++) { const q = i / 30; pts.push([lerp(from, to, q), mid0 + up * (bh / 2 + 7 + 17 * Math.sin(Math.PI * q))]); } line(g, pts); stroke(g, C.edge, 1); const z = pts.at(-1), y = pts.at(-3); head(g, z[0], z[1], atan2(z[1] - y[1], z[0] - y[0]), 7, C.ink3); if (u > 0 && u < 1) { const k = pts[Math.round(ease(u) * 30)]; fill(disc(g, ...k, 3.6), C.ink); } };
      arc(e[0] + bw * .62, m[0] + bw * .38, -1, (s - 2.5) / .7); arc(m[0] + bw * .38, e[0] + bw * .62, 1, (s - 5.4) / .7);
      const mid = (e[0] + m[0] + bw) / 2; text(g, 'stuck', mid, mid0 - bh / 2 - 31, { size: 13.5, style: 'italic', color: s > 2.4 && s < 3.4 ? C.ink : C.ink3 }); text(g, 'a new point', mid, mid0 + bh / 2 + 34, { size: 13.5, style: 'italic', color: s > 5.2 && s < 6.3 ? C.ink : C.ink3 });

      /* the proof as it grows */
      const top = Math.max(h * .4, mid0 + 62), gap = (h - top - 14) / 5.6; steps.forEach(([at, formula, note], i) => {
        const u = easeOut((s - at) / .5); if (u <= 0) return; const y = top + gap * (i + .5) + 5 * (1 - u); g.globalAlpha = u * (1 - out) * (i === 1 && s > 5 ? .55 : 1); let x = x0;
        if (formula) { x += tex(g, formula, x, y, { size: i === 5 ? Math.min(19, (w - x0 - 34) / 8.53) : 17, align: 'left', color: C.ink }) + 14; if (note && !(small && i === 4)) text(g, note, x, y, { size: 14.5, style: 'italic', align: 'left', color: C.ink3 }); }
        else { if (i === 2 && w < 340) note = 'let D halve BC'; const shown = i === 2 ? note.slice(0, Math.ceil((s - at) * 34)) : note; text(g, shown, x, y, { size: i === 2 ? (small ? 13.8 : 16.5) : 14.5, style: 'italic', align: 'left', color: i === 2 ? C.ink : C.ink3 }); if (i === 2 && shown.length < note.length) { const W = g.measureText(shown).width; g.fillStyle = C.ink; g.fillRect(x + W + 3, y - 8, 1.4, 16); } }
        if (i === 5) tex(g, '∎', small ? x : x1 - 6, y, { size: 17, color: C.ink });
      });
      // what the model weighs before it speaks
      if (s > 3.2 && s < 4.9) { const v = Math.min(on(3.2, .4), 1 - on(4.5, .35)), y0 = top + gap * 2.1; g.globalAlpha = v * (1 - out); ['midpoint of BC', 'foot from A', 'circle through A, B, C'].forEach((n, i) => { const y = y0 + 6 + i * 21, L = (x1 - x0) * .42 * [.92, .4, .22][i] * on(3.3 + i * .12, .8); text(g, n, x0, y, { size: 13.5, align: 'left', color: i ? C.ink3 : C.ink }); g.fillStyle = i ? fade(C.ink3, .5) : C.ink; g.fillRect(x0 + (x1 - x0) * .53, y - 3, L, 5); }); }
      g.globalAlpha = 1;
    },
  };
};
