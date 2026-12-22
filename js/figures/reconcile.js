// Fondazione Zoncada: two ledgers in different orders are matched line by line; a pair of swapped digits is caught.
import { C, box, clamp, ease, easeOut, fade, fill, lerp, range, rng, seg, stroke, text } from '../draw.js';

export default fig => {
  const n = 7, beat = .62; let seed = 5, A, B, order, bad, t0 = 0;
  const money = v => { const s = (v / 100).toFixed(2).split('.'); return s[0].replace(/\B(?=(\d{3})+$)/g, ' ') + '.' + s[1]; };
  function deal() {
    const r = rng(seed++), values = range(n, () => 10000 + r.int(890000)); A = values.map((v, i) => ({ v, id: i })); bad = 1 + r.int(n - 2);
    const digits = String(values[bad]).split(''); let k = 0; while (digits[k] === digits[k + 1] || (k === 0 && digits[1] === '0')) k++; [digits[k], digits[k + 1]] = [digits[k + 1], digits[k]];
    B = r.shuffle(A.map(a => ({ ...a, v: a.id === bad ? +digits.join('') : a.v }))); order = B.map(b => b.id);
  }
  deal();
  return {
    still: n * beat + 2.6,
    step(dt, t) { if (t - t0 > n * beat + 6) { t0 = t; deal(); } },
    draw(g, t) {
      const s = t - t0, w = fig.w, h = fig.h, top = 24, rowH = (h - 66 - top) / n, Y = i => top + rowH * (i + .5), a1 = w * .3, b0 = w * .7, out = clamp((s - n * beat - 5.4) / .5); g.globalAlpha = 1 - out;
      text(g, 'bank', a1, 9, { size: 13.5, style: 'italic', align: 'right', color: C.ink3 }); text(g, 'books', w - 14, 9, { size: 13.5, style: 'italic', align: 'right', color: C.ink3 });
      g.beginPath(); for (let i = 0; i <= n; i++) { const y = Math.round(top + rowH * i) + .5; g.moveTo(8, y); g.lineTo(a1 + 6, y); g.moveTo(b0 - 6, y); g.lineTo(w - 8, y); } stroke(g, C.rule, 1);
      const j = Math.floor(s / beat), row = Math.min(j, n - 1);
      if (j < n) { box(g, 8, Y(row) - rowH / 2 + 1, a1 - 2, rowH - 1, 2); fill(g, fade(C.ink3, .18)); }
      A.forEach((a, i) => {
        const u = ease((s - i * beat) / (beat * .85)), k = order.indexOf(a.id), wrong = a.id === bad, y0 = Y(i), y1 = Y(k);
        if (u > 0) { g.beginPath(); g.moveTo(a1 + 10, y0); const m = 22; for (let q = 1; q <= m; q++) { const v = u * q / m; g.lineTo(lerp(a1 + 10, b0 - 10, v), lerp(y0, y1, v * v * (3 - 2 * v))); } if (wrong && u >= 1) stroke(g, C.ink, 1.6, [4, 4]); else stroke(g, wrong ? C.ink : fade(C.ink3, .85), 1); }
        const checked = u >= 1, tone = checked ? (wrong ? C.ink : C.ink3) : C.ink2; text(g, money(a.v), a1, y0, { size: 13.5, face: 'mono', align: 'right', color: tone });
        const b = B[k]; text(g, money(b.v), w - 14, y1, { size: 13.5, face: 'mono', align: 'right', color: tone });
        if (checked && !wrong) { const v = clamp((s - i * beat - beat * .85) * 6), x = b0 + 4; g.beginPath(); g.moveTo(x - 3, y1); g.lineTo(x - 3 + 3 * v, y1 + 3 * v); if (v > .5) g.lineTo(x + 6 * (v - .5) * 2, y1 + 3 - 7 * (v - .5) * 2); stroke(g, C.ink3, 1.1); }
        if (checked && wrong) { const p = .5 + .5 * Math.sin(t * 4); box(g, 5, y0 - rowH / 2 + 1.5, a1 + 4, rowH - 2, 3); stroke(g, fade(C.ink, .5 + .5 * p), 1.2); box(g, b0 - 4, y1 - rowH / 2 + 1.5, w - b0 - 2, rowH - 2, 3); stroke(g, fade(C.ink, .5 + .5 * p), 1.2); }
      });
      // time per report, before and after
      const y = h - 30, x0 = 62, x1 = w - 8, len = x1 - x0, u = easeOut((s - n * beat - .3) / 1.2); g.globalAlpha = 1;
      text(g, 'before', x0 - 8, y, { size: 13, align: 'right', color: C.ink3 }); text(g, 'after', x0 - 8, y + 18, { size: 13, align: 'right', color: C.ink2 });
      box(g, x0, y - 3, len, 6, 3); fill(g, fade(C.ink3, .4)); const cut = t0 > 0 ? 1 : u; box(g, x0, y + 15, len * (1 - .2 * cut), 6, 3); fill(g, C.ink2); if (cut > .05) text(g, `−${Math.round(20 * cut)}%`, x1, y + 18, { size: 14, style: '700', align: 'right', color: C.ink });
    },
  };
};
