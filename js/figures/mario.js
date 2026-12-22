// CS50x: the pyramid exercise. The program prints the rows; then the hashes become stairs and something climbs them.
import { C, box, clamp, disc, ease, fade, fill, floor, lerp, sin, stroke, text } from '../draw.js';

export default fig => {
  const n = 8, loop = 13.5, cols = 2 * n + 2;
  return {
    still: 8.2,
    draw(g, t) {
      const s = t % loop, w = fig.w, h = fig.h, c = Math.min((h - 14) / (n + .4), (w * .62) / cols), X = w - cols * c - 6, Y = h - n * c - 8, type = (str, at, x, y) => { const k = clamp((s - at) * 18, 0, str.length), shown = str.slice(0, floor(k)); text(g, shown, x, y, { size: 14, face: 'mono', align: 'left', color: C.ink2 }); return k >= str.length; }, out = clamp((s - loop + .5) / .4); g.globalAlpha = 1 - out;
      text(g, '$', 4, 18, { size: 14, face: 'mono', align: 'left', color: C.ink3 }); type('./mario', .3, 20, 18); if (s > 1) text(g, 'Height:', 4, 42, { size: 14, face: 'mono', align: 'left', color: C.ink2 }); if (s > 1.5) text(g, '8', 70, 42, { size: 14, face: 'mono', align: 'left', color: C.ink }); if (s < 1.9 && s % .8 < .5) { g.fillStyle = C.ink2; const x = s > 1.5 ? 80 : s > 1 ? 70 : 20 + clamp((s - .3) * 18, 0, 7) * 7.4; g.fillRect(x, s > 1 ? 34 : 10, 7, 15); }
      const print = (s - 2) * 34, solid = ease((s - 5.6) / .8), run = s - 6.6; let count = 0; const top = Array(cols).fill(n);
      for (let r = 0; r < n; r++) for (let q = 0; q < cols; q++) { const left = q >= n - 1 - r && q < n, right = q >= n + 2 && q <= n + 2 + r; if (!left && !right) continue; top[q] = Math.min(top[q], r); const u = clamp(print - count++); if (!u) continue; const x = X + q * c, y = Y + r * c; if (solid < 1) text(g, '#', x + c / 2, y + c / 2, { size: c * 1.05, face: 'mono', color: fade(C.ink, u * (1 - solid)) }); if (solid > 0) { box(g, x + .8, y + .8, c - 1.6, c - 1.6, 1.2); fill(g, fade(C.ink3, .3 * solid)); box(g, x + .8, y + .8, c - 1.6, c - 1.6, 1.2); stroke(g, fade(C.ink2, solid), 1); } }
      // one hop per column, over the gap in the middle
      if (run > 0) { const k = run / .3, i = floor(k), u = k - i, hgt = q => q < 0 || q >= cols ? n : top[q], from = i - 1, to = i, y0 = Y + hgt(from) * c, y1 = Y + hgt(to) * c, x = X + lerp(from, to, u) * c + c / 2, y = lerp(y0, y1, u) - sin(Math.PI * u) * c * (y1 < y0 ? 1.15 : .6) - 4.6; if (i <= cols + 1) fill(disc(g, x, Math.min(y, Y + n * c - 4.6), 4.4), C.ink); }
      g.beginPath(); g.moveTo(X - 6, Y + n * c + .5); g.lineTo(X + cols * c + 6, Y + n * c + .5); stroke(g, fade(C.ink3, solid), 1); g.globalAlpha = 1;
    },
  };
};
