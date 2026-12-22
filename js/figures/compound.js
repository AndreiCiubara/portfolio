// Personal finance: one euro at 100% for a year, with interest paid 1, 2, 4, 12, 52, 365 times. The steps close in on e.
import { C, clamp, disc, exp, fade, fill, floor, lerp, line, log, seg, stroke, tex } from '../draw.js';

export default fig => {
  const N = [1, 2, 3, 4, 6, 12, 52, 365], hold = 1.7, loop = N.length * hold + 2;
  return {
    still: hold * 5.5,
    draw(g, t) {
      const s = t % loop, w = fig.w, h = fig.h, x0 = 20, x1 = w - 28, y0 = h - 20, X = v => lerp(x0, x1, v), Y = v => lerp(y0, 14, (v - 1) / 1.8), i = Math.min(N.length - 1, floor(s / hold)), u = i === N.length - 1 ? clamp((s - i * hold) / hold) : s / hold - i, n = N[i], stairs = m => { const p = [[X(0), Y(1)]]; for (let k = 1; k <= m; k++) { const v = (1 + 1 / m) ** (k - 1); p.push([X(k / m), Y(v)], [X(k / m), Y(v * (1 + 1 / m))]); } return p; };
      seg(g, x0, y0, x1 + 8, y0); stroke(g, C.edge, 1); seg(g, x0, y0, x0, 8); stroke(g, C.edge, 1); seg(g, x0, Y(Math.E), x1, Y(Math.E)); stroke(g, C.ink3, .9, [3, 4]); tex(g, 'e', x1 + 13, Y(Math.E), { size: 18, color: C.ink }); tex(g, '1', 10, Y(1) - 2, { size: 13, color: C.ink3 }); tex(g, '2', 10, Y(2), { size: 13, color: C.ink3 });
      for (let k = 0; k < i; k++) { line(g, stairs(N[k])); stroke(g, fade(C.ink3, .28), .8); }
      const curve = []; for (let k = 0; k <= 50; k++) curve.push([X(k / 50), Y(exp(k / 50))]); line(g, curve); stroke(g, fade(C.ink3, .7), 1);
      const p = stairs(n), head = clamp(u * 1.5), shown = []; for (const q of p) { if (q[0] <= X(head) + .01) shown.push(q); } shown.push([X(head), shown.at(-1)[1]]); line(g, shown); stroke(g, C.ink, n > 60 ? 2 : 1.8); const area = [...shown, [X(head), y0], [x0, y0]]; line(g, area, true); fill(g, fade(C.ink3, .13));
      const e = shown.at(-1); fill(disc(g, head >= 1 ? X(1) : e[0], head >= 1 ? p.at(-1)[1] : e[1], 3.4), C.ink);
      const top = Y(Math.E), room = y => X(log(1 + 1.8 * (y0 - top - y - 8) / (y0 - 14))) - x0 - 20, value = ((1 + 1 / n) ** n).toFixed(3), put = (s, y, size = 13.5) => tex(g, s, x0 + 12, top + y, { size, align: 'left', color: C.ink2 });
      put(`n = ${n}`, 20, 16); if (head >= 1) { if (room(42) > 106) put(`(1 + 1/n)^n = ${value}`, 42); else if (room(42) > 60 && room(62) > 46) { put('(1 + 1/n)^n', 42); put(`= ${value}`, 62); } else put(value, 41); }
    },
  };
};
