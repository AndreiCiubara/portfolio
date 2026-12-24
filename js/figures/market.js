// Microeconomics: supply, demand and the cobweb. Demand jumps; sellers answer yesterday's price; the price spirals in.
import { C, along, arrow, clamp, disc, ease, fade, fill, lerp, line, partial, seg, stroke, tex } from '../draw.js';

export default fig => {
  // demand p = a − b q, supply p = c + d q, with b < d so that the spiral converges
  const b = .74, d = .92, c = .1, levels = [.98, .66, .86, .58, 1.02], period = 8.4; let L, T, W, H;
  const cross = a => { const q = (a - c) / (b + d); return [q, c + d * q]; }, P = ([q, p]) => [L + W * q, T + H * (1 - p)];
  return {
    still: period * 1.8,
    layout(w, h) { L = 20; T = 14; W = w - L - 8; H = h - T - 20; },
    draw(g, t) {
      const k = Math.floor(t / period), s = t - k * period, before = levels[k % levels.length], after = levels[(k + 1) % levels.length], a = lerp(before, after, ease(s / 1.3)), old = cross(before), goal = cross(after), out = clamp((s - period + .8) / .8);
      const x0 = L, y0 = T + H; arrow(g, x0, y0, x0, T - 10, C.ink3, 1, 7); arrow(g, x0, y0, L + W + 6, y0, C.ink3, 1, 7); tex(g, 'p', 7, T - 4, { size: 15 }); tex(g, 'q', L + W, y0 + 13, { size: 15 });
      const demand = v => { const q0 = Math.max(0, (v - 1) / b), q1 = Math.min(1, v / b); return [P([q0, v - b * q0]), P([q1, v - b * q1])]; }, dl = demand(a), sl = [P([0, c]), P([1 - .03, c + d * .97])];
      if (s > .1) { line(g, demand(before)); stroke(g, fade(C.ink3, .55 * (1 - out)), 1, [3, 4]); }
      line(g, sl); stroke(g, C.ink2, 1.5); line(g, dl); stroke(g, C.ink2, 1.5);
      tex(g, 'S', sl[1][0] - 3, sl[1][1] + 14, { size: 16, color: C.ink, halo: fig.ground }); { const q = .9, y = a - b * q; if (y > .05) tex(g, 'D', ...((v) => [v[0], v[1] - 13])(P([q, y])), { size: 16, color: C.ink, halo: fig.ground }); else tex(g, 'D', dl[1][0] + 1, dl[1][1] - 15, { size: 16, color: C.ink, halo: fig.ground }); }
      // yesterday's price sets today's supply, today's supply sets today's price
      const path = [old]; let p = old[1]; for (let i = 0; i < 14; i++) { const q = (p - c) / d; path.push([q, p]); p = after - b * q; path.push([q, p]); }
      const u = clamp((s - 1.2) / 4.4), web = path.map(P); g.globalAlpha = 1 - out; if (u > 0) { partial(g, web, 1 - (1 - u) ** 1.7); stroke(g, C.ink, 1.3); }
      const [px, py] = u > 0 ? along(web, 1 - (1 - u) ** 1.7) : web[0];
      g.globalAlpha = 1; seg(g, px, py, L, py); stroke(g, fade(C.ink3, .8), .8, [2, 3]); seg(g, px, py, px, y0); stroke(g, fade(C.ink3, .8), .8, [2, 3]);
      disc(g, px, py, 3.6); fill(g, C.ink); tex(g, 'p^∗', 8, py, { size: 14, color: C.ink, halo: fig.ground }); tex(g, 'q^∗', px, y0 + 12, { size: 14, color: C.ink });
    },
  };
};
