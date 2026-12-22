// AI: attention between the words of a sentence. The weights are drawn by hand to show the idea, not taken from a model.
import { C, clamp, ease, fade, floor, lerp, stroke, text } from '../draw.js';

export default fig => {
  const words = ['the', 'proof', 'was', 'long', 'but', 'Ada', 'read', 'it', 'because', 'it', 'was', 'beautiful'], look = { 6: { 5: .5, 1: .34, 7: .16 }, 7: { 1: .72, 6: .18, 5: .1 }, 3: { 1: .74, 2: .26 }, 9: { 1: .62, 11: .22, 7: .16 }, 11: { 9: .42, 1: .42, 10: .16 }, 4: { 3: .5, 8: .28, 6: .22 } }, order = [3, 6, 7, 9, 11, 4], beat = 2.3;
  let hover = -1; return {
    still: beat * 3.6, move(p) { const i = floor((p.y - 4) / ((fig.h - 8) / words.length)); hover = look[i] ? i : -1; }, leave() { hover = -1; },
    draw(g, t) {
      const w = fig.w, h = fig.h, n = words.length, Y = i => 4 + (h - 8) * (i + .5) / n, x0 = w * .36, x1 = w * .66, k = floor(t / beat), u = t / beat - k, now = hover >= 0 ? hover : order[k % order.length], old = hover >= 0 ? hover : order[(k + order.length - 1) % order.length], m = hover >= 0 ? 1 : ease(u * 2.6), size = Math.min(15.5, h / n * .95);
      const curve = (i, j, v, a) => { g.beginPath(); g.moveTo(x0 + 5, Y(i)); g.bezierCurveTo(lerp(x0, x1, .5), Y(i), lerp(x0, x1, .5), Y(j), x1 - 5, Y(j)); g.lineCap = 'butt'; stroke(g, fade(C.ink, a * (.25 + .75 * v)), 1 + 9 * v); };
      // every word looks a little at its neighbours; the chosen one looks where its weights say
      for (let i = 0; i < n; i++) for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++) { g.beginPath(); g.moveTo(x0 + 5, Y(i)); g.bezierCurveTo(lerp(x0, x1, .5), Y(i), lerp(x0, x1, .5), Y(j), x1 - 5, Y(j)); stroke(g, fade(C.ink3, .16), .8); }
      if (m < 1) for (const j in look[old]) curve(old, +j, look[old][j], .85 * (1 - m)); for (const j in look[now]) curve(now, +j, look[now][j] * (.3 + .7 * m), .85 * m);
      words.forEach((s, i) => { text(g, s, x0, Y(i), { size, align: 'right', style: i === now ? '700' : '', color: i === now ? C.ink : C.ink3 }); const v = (look[now][i] || 0) * m; text(g, s, x1, Y(i), { size, align: 'left', style: v > .3 ? '700' : '', color: v > .12 ? C.ink : C.ink3 }); });
    },
  };
};
