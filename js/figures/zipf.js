// Non-fiction: Zipf's law, checked on the words of this very page.
import { C, clamp, disc, ease, fade, fill, floor, lerp, line, log, seg, stroke, tex, text } from '../draw.js';

export default fig => {
  const count = new Map(), page = document.querySelector('main').cloneNode(true); page.querySelectorAll('noscript, svg, math, pre').forEach(n => n.replaceWith(' ')); page.querySelectorAll('*').forEach(n => n.append(' ')); for (const w of page.textContent.toLowerCase().match(/[a-zàèéìòùășțâî]{1,}/g) || []) count.set(w, (count.get(w) || 0) + 1);
  const words = [...count].filter(([w]) => w.length > 1 || w === 'a').sort((a, b) => b[1] - a[1]).slice(0, 240), n = words.length, top = words[0][1]; let hover = -1;
  const L = 28, X = r => lerp(L, fig.w - 6, log(r) / log(n)), Y = c => lerp(fig.h - 22, 12, log(c) / log(top * 1.25));
  return {
    still: 6, move(p) { hover = -1; let d = 16; words.forEach(([, c], i) => { const q = Math.hypot(X(i + 1) - p.x, Y(c) - p.y); if (q < d) { d = q; hover = i; } }); }, leave() { hover = -1; },
    draw(g, t) {
      const w = fig.w, h = fig.h, u = clamp(t / 3), k = hover >= 0 ? hover : floor(Math.exp((t * .55) % log(60))) - 1; seg(g, L, h - 22, w - 4, h - 22); stroke(g, C.edge, 1); seg(g, L, h - 22, L, 8); stroke(g, C.edge, 1);
      g.beginPath(); for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 200]) { if (d <= n) { const l = [1, 10, 100].includes(d) ? 6 : 3; g.moveTo(X(d), h - 22); g.lineTo(X(d), h - 22 + l); } if (d <= top) { const l = [1, 10, 100].includes(d) ? 6 : 3; g.moveTo(L, Y(d)); g.lineTo(L - l, Y(d)); } } stroke(g, C.edge, 1); for (const d of [1, 10, 100]) if (d <= n) text(g, String(d), X(d), h - 8, { size: 11.5, color: C.ink3 }); for (const d of [1, 10, 100]) if (d <= top) text(g, String(d), L - 9, Y(d), { size: 11.5, align: 'right', color: C.ink3 });
      line(g, [[X(1), Y(top)], [X(top), Y(1)]].map(([x, y]) => [lerp(X(1), x, ease(u * 1.4)), lerp(Y(top), y, ease(u * 1.4))])); stroke(g, C.ink3, 1, [4, 4]);
      const m = n * u; for (let i = 0; i < m; i++) { disc(g, X(i + 1), Y(words[i][1]), i < 12 ? 2.4 : 1.7); fill(g, fade(C.ink, i < 12 ? 1 : .55)); }
      if (k < m) { const [word, c] = words[k], x = X(k + 1), y = Y(c); disc(g, x, y, 5.5); stroke(g, C.ink, 1.3); text(g, word, w - 6, 20, { size: 21, align: 'right', color: C.ink }); const said = [`no. ${k + 1}`, `${c} time${c > 1 ? 's' : ''}`]; (w < 200 ? said : [said.join(', ')]).forEach((s, i) => text(g, s, w - 6, 40 + 15 * i, { size: 13, align: 'right', color: C.ink3 })); }
    },
  };
};
