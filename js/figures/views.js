// BSQF: Black and Litterman's formula for two assets, computed as you drag the view. The dots are draws from the distribution.
import { C, TAU, arrow, atan2, clamp, disc, ease, easeOut, fade, fill, lerp, line, min, range, rng, seg, sin, cos, sqrt, stroke, tex, text, box } from '../draw.js';

export default fig => {
  const Pi = [.44, .42], S = [.021, .0092, .0092, .0165], omega = .0028, r = rng(4), z = range(340, () => [r.normal(), r.normal()]); let S0, X0, Y0, q = 0, aim = .2, grabbed = false, idle = 0;
  const chol = ([a, b, , d]) => { const l = sqrt(a), m = b / l; return [l, 0, m, sqrt(d - m * m)]; };
  // one relative view, "asset 2 returns q more than asset 1", with variance ω
  const update = q => { const P = [-1, 1], v = [S[0] * P[0] + S[1] * P[1], S[2] * P[0] + S[3] * P[1]], k = P[0] * v[0] + P[1] * v[1] + omega, e = q - (P[0] * Pi[0] + P[1] * Pi[1]); return { mu: [Pi[0] + v[0] * e / k, Pi[1] + v[1] * e / k], cov: [S[0] - v[0] * v[0] / k, S[1] - v[0] * v[1] / k, S[2] - v[1] * v[0] / k, S[3] - v[1] * v[1] / k] }; };
  const weights = mu => { const d = S[0] * S[3] - S[1] * S[2], w = [(S[3] * mu[0] - S[1] * mu[1]) / d, (S[0] * mu[1] - S[2] * mu[0]) / d], n = Math.max(.001, w[0] + w[1]); return w.map(x => x / n); };
  const at = ([x, y]) => [X0 + S0 * x, Y0 - S0 * y];
  const ellipse = (g, mu, L, k) => { g.beginPath(); for (let i = 0; i <= 64; i++) { const a = i / 64 * TAU, u = k * cos(a), v = k * sin(a), p = at([mu[0] + L[0] * u, mu[1] + L[2] * u + L[3] * v]); i ? g.lineTo(...p) : g.moveTo(...p); } };
  return {
    still: 8, layout(w, h) { S0 = min(h - 52, w * (w < 460 ? .5 : .56)) / .86; X0 = 44; Y0 = h - 30; },
    step(dt, t) { idle -= dt; if (!grabbed && idle <= 0) aim = .22 * sin(t * .55) + .06 * sin(t * .23 + 1); q = lerp(q, aim, 1 - Math.exp(-dt * 5)); },
    down(p) { grabbed = true; this.move(p); fig.canvas.classList.add('dragging'); }, up() { grabbed = false; idle = 6; fig.canvas.classList.remove('dragging'); },
    move(p) { if (grabbed) { aim = clamp((Y0 - p.y) / S0 - (p.x - X0) / S0, -.36, .36); if (matchMedia('(prefers-reduced-motion: reduce)').matches) q = aim; } },
    key(e) { const d = { ArrowUp: .03, ArrowRight: -.03, ArrowDown: -.03, ArrowLeft: .03 }[e.key]; if (!d) return false; idle = 8; aim = clamp(aim + d, -.36, .36); },
    draw(g, t) {
      const post = update(q), L0 = chol(S), L1 = chol(post.cov), W = .86 * S0, sd = sqrt(omega) * 1.2;
      arrow(g, X0, Y0, X0 + W + 8, Y0, C.ink3, 1); arrow(g, X0, Y0, X0, Y0 - W - 8, C.ink3, 1); tex(g, 'μ_1', X0 + W - 2, Y0 + 15, { size: 16 }); tex(g, 'μ_2', X0 - 18, Y0 - W + 2, { size: 16 });
      g.save(); g.beginPath(); g.rect(X0 + 1, Y0 - W - 2, W + 2, W + 1); g.clip();
      // the view: a line with a band of doubt
      const band = d => [at([-.2, -.2 + q + d]), at([1.1, 1.1 + q + d])], hi = band(sd), lo = band(-sd); g.save(); line(g, [hi[0], hi[1], lo[1], lo[0]], true); g.clip(); g.beginPath(); for (let i = -40; i < 90; i++) { const y = Y0 - W + i * 6; g.moveTo(X0, y); g.lineTo(X0 + W + 20, y); } stroke(g, fade(C.ink3, .5), .7); g.restore();
      line(g, band(0)); stroke(g, C.ink2, 1.3);
      for (const k of [.8, 1.5, 2.15]) { ellipse(g, Pi, L0, k); stroke(g, fade(C.ink3, .75), 1, [4, 4]); }
      g.beginPath(); for (const [u, v] of z) { const [x, y] = at([post.mu[0] + L1[0] * u, post.mu[1] + L1[2] * u + L1[3] * v]); g.moveTo(x + 1.35, y); g.arc(x, y, 1.35, 0, TAU); } fill(g, fade(C.ink, .5));
      for (const k of [.8, 1.5, 2.15]) { ellipse(g, post.mu, L1, k); stroke(g, C.ink, k < 1 ? 1.6 : 1.1); }
      g.restore();
      const a = at(Pi), b = at(post.mu); disc(g, ...a, 3.4); fill(g, fig.ground); disc(g, ...a, 3.4); stroke(g, C.ink2, 1.2); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 9) arrow(g, a[0] + (b[0] - a[0]) * .12, a[1] + (b[1] - a[1]) * .12, ...b, C.ink, 1.6, 8); fill(disc(g, ...b, 3.6), C.ink);
      const tag = (s, [x, y], o) => text(g, s, x, y, { size: 14.5, style: 'italic', color: C.ink, halo: fig.ground, width: 5, ...o }), far = at([Pi[0] - 2.15 * L0[0] * .72, Pi[1] - 2.15 * (L0[2] * .72 + L0[3] * .69)]); tag('prior', [far[0] - 6, far[1] + 6], { align: 'right', color: C.ink3 });
      const v = .8 - Math.max(0, q), e = at([Math.min(.79, v), Math.min(.79, v) + q]); tag('view', [e[0] - 8, e[1] - 12], { align: 'right' }); tag('posterior', [b[0] + 14, b[1] + 20], { align: 'left' });
      /* what it does to the portfolio */
      const small = fig.w < 460, x = X0 + W + (small ? 22 : 44), w = fig.w - x - (small ? 14 : 24); if (w < 60) return; const w0 = weights(Pi), w1 = weights(post.mu), y0 = 34; text(g, 'weights', x, y0 - 12, { size: 14.5, style: 'italic', align: 'left', color: C.ink3 });
      [0, 1].forEach(i => { const y = y0 + 22 + i * 58; tex(g, `w_${i + 1}`, x, y, { size: 17, align: 'left', color: C.ink }); const X = x + 32, len = w - 32 - 40; g.fillStyle = fade(C.ink3, .38); g.fillRect(X, y - 11, len * clamp(w0[i], 0, 1.2), 7); g.fillStyle = C.ink; g.fillRect(X, y - 1, len * clamp(w1[i], 0, 1.2), 9); text(g, `${Math.round(100 * w1[i])}%`, fig.w - (small ? 14 : 24), y + 3, { size: 15, align: 'right', color: C.ink }); });
      if (w > 170) { const y = fig.h - 78; tex(g, 'μ = Π + τΣP^{⊤}K^{−1}(q − PΠ)', x, y, { size: 15.5, align: 'left', color: C.ink }); tex(g, 'K = PτΣP^{⊤} + Ω', x, y + 26, { size: 15.5, align: 'left', color: C.ink2 }); }
    },
  };
};
