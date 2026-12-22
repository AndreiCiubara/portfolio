// Machine Learning: a network with two hidden layers, trained here by gradient descent. The dots show its opinion of the plane.
import { C, TAU, clamp, cos, disc, fade, fill, floor, hypot, lerp, line, log, max, min, sin, sqrt, stroke, tex } from '../draw.js';

export default fig => {
  const sizes = [2, 9, 9, 1], G = 26, r = fig.rand; let W, M, V, steps, points, set = 0, losses, field = new Float32Array(G * G), done = 0;
  const shapes = [
    () => { const out = []; for (let i = 0; i < 44; i++) { const a = i / 44 * 3.6 * Math.PI + .5, d = .1 + .82 * i / 44; for (const s of [0, 1]) out.push([d * cos(a * .62 + s * Math.PI) + .03 * r.normal(), d * sin(a * .62 + s * Math.PI) + .03 * r.normal(), s]); } return out; },
    () => { const out = []; for (let i = 0; i < 42; i++) { const a = Math.PI * i / 41; out.push([-.28 + .62 * cos(a) + .06 * r.normal(), .22 - .72 * sin(a) + .06 * r.normal(), 0], [.28 + .62 * cos(a) + .06 * r.normal(), -.22 + .72 * sin(a) + .06 * r.normal(), 1]); } return out; },
    () => { const out = []; for (let i = 0; i < 90; i++) { const a = TAU * r(), s = i % 2, d = s ? .74 + .07 * r.normal() : .32 * sqrt(r()); out.push([d * cos(a), d * sin(a), s]); } return out; },
  ];
  function reset() {
    W = []; for (let l = 0; l < 3; l++) { const n = (sizes[l] + 1) * sizes[l + 1], w = new Float64Array(n), k = 1.3 / sqrt(sizes[l]); for (let i = 0; i < n; i++) w[i] = r.normal() * k; W.push(w); }
    M = W.map(w => new Float64Array(w.length)); V = W.map(w => new Float64Array(w.length)); steps = 0; done = 0; losses = []; points = shapes[set++ % shapes.length]();
  }
  const act = sizes.map(n => new Float64Array(n)), del = sizes.map(n => new Float64Array(n));
  function forward(x, y) { act[0][0] = x; act[0][1] = y; for (let l = 0; l < 3; l++) { const n = sizes[l], w = W[l]; for (let j = 0; j < sizes[l + 1]; j++) { let s = w[j * (n + 1) + n]; for (let i = 0; i < n; i++) s += w[j * (n + 1) + i] * act[l][i]; act[l + 1][j] = l < 2 ? Math.tanh(s) : 1 / (1 + Math.exp(-s)); } } return act[3][0]; }
  function train() {
    const grad = W.map(w => new Float64Array(w.length)); let loss = 0;
    for (const [x, y, t] of points) {
      const p = forward(x, y); loss -= t ? log(p + 1e-9) : log(1 - p + 1e-9); del[3][0] = p - t;
      for (let l = 2; l >= 0; l--) { const n = sizes[l], w = W[l]; if (l) del[l].fill(0); for (let j = 0; j < sizes[l + 1]; j++) { const d = del[l + 1][j]; for (let i = 0; i < n; i++) { grad[l][j * (n + 1) + i] += d * act[l][i]; if (l) del[l][i] += d * w[j * (n + 1) + i]; } grad[l][j * (n + 1) + n] += d; } if (l) for (let i = 0; i < n; i++) del[l][i] *= 1 - act[l][i] ** 2; }
    }
    steps++; const lr = .018, n = points.length;
    W.forEach((w, l) => { for (let i = 0; i < w.length; i++) { const d = grad[l][i] / n; M[l][i] = .9 * M[l][i] + .1 * d; V[l][i] = .999 * V[l][i] + .001 * d * d; w[i] -= lr * (M[l][i] / (1 - .9 ** steps)) / (sqrt(V[l][i] / (1 - .999 ** steps)) + 1e-8); } });
    return loss / n;
  }
  reset();
  const at = (i, j) => [((i + .5) / G * 2 - 1), ((j + .5) / G * 2 - 1)];
  return {
    still: 9, down(p) { const S = min(fig.w, fig.h), x = (p.x - (fig.w - S) / 2) / S * 2 - 1, y = p.y / S * 2 - 1; if (abs1(x) && abs1(y)) { points.push([x, y, forward(x, y) > .5 ? 0 : 1], [x + .02, y + .02, forward(x, y) > .5 ? 0 : 1]); done = 0; } return false; },
    step(dt) { let loss; for (let k = 0; k < 5; k++) loss = train(); losses.push(loss); if (losses.length > 900) losses.splice(0, 1); if (loss < .035 || steps > 5200) done += dt; if (done > 4.5) reset(); },
    draw(g) {
      const S = min(fig.w, fig.h), w = S, left = (fig.w - S) / 2; g.save(); g.translate(left, 0); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const [x, y] = at(i, j); field[j * G + i] = forward(x, y); }
      const cell = S / G, corner = (x, y) => x > S - 84 && y < 46; g.beginPath(); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const p = field[j * G + i], q = cell * .56 * sqrt(p); if (q > .3 && !corner(i * cell, j * cell)) { const X = (i + .5) * cell, Y = (j + .5) * cell; g.moveTo(X + q, Y); g.arc(X, Y, q, 0, TAU); } } fill(g, fade(C.ink3, C.dark ? .34 : .3));
      // the line where the network is undecided, by marching squares
      g.beginPath(); const F = (i, j) => field[j * G + i] - .5, X = i => (i + .5) * cell;
      for (let j = 0; j < G - 1; j++) for (let i = 0; i < G - 1; i++) { if (corner(X(i + 1), X(j))) continue; const a = F(i, j), b = F(i + 1, j), c = F(i + 1, j + 1), d = F(i, j + 1), pts = []; if (a * b < 0) pts.push([X(i) + cell * a / (a - b), X(j)]); if (b * c < 0) pts.push([X(i + 1), X(j) + cell * b / (b - c)]); if (c * d < 0) pts.push([X(i) + cell * d / (d - c), X(j + 1)]); if (d * a < 0) pts.push([X(i), X(j) + cell * a / (a - d)]); for (let k = 0; k + 1 < pts.length; k += 2) { g.moveTo(...pts[k]); g.lineTo(...pts[k + 1]); } } stroke(g, C.ink, 1.6);
      for (const [x, y, s] of points) { if ((x + 1) / 2 * S > S - 82 && (y + 1) / 2 * S < 52) continue; disc(g, (x + 1) / 2 * S, (y + 1) / 2 * S, 2.9); fill(g, s ? C.ink : fig.ground); stroke(g, s ? fig.ground : C.ink, s ? .8 : 1.1); }
      const l = losses.length; if (l > 2) { const W0 = 62, H0 = 24, x0 = w - W0 - 6, y0 = 8; line(g, losses.map((v, i) => [x0 + W0 * i / max(l - 1, 60), y0 + H0 * (1 - clamp(v / .75))])); stroke(g, C.ink, 1.1); tex(g, `ℒ = ${losses.at(-1).toFixed(2)}`, x0 + W0, y0 + H0 + 11, { size: 13, align: 'right', color: C.ink2 }); }
      g.restore();
    },
  };
  function abs1(v) { return v > -1 && v < 1; }
};
