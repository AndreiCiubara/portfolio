// Fondazione Zoncada: one series of events in two records, a health record (the line) and the accounts (the bars), each kept on its own clock.
// Dynamic time warping matches them again in every frame, from nothing but the heights: each bar gets a point of the line, in order.
import { C, clamp, disc, exp, fade, fill, floor, line, max, min, mix, range, seg, sin, stroke, text } from '../draw.js';

export const options = { focus: 'Two records of the same events. The left and right arrows shift the lower one.' };

export default fig => {
  const fine = 3, step = 5, side = 90, stretch = .0016, reach = 6; // `side`: the records go on beyond the picture, so that the threads at its edges are right too
  let J = 0, I = 0, A, B, cost, from, match, ends, shift, grip = null, top, low, tall, deep;
  // One event a week: a pulse with a second, smaller wave, like the pulse of an artery. No two are the same height.
  const high = k => .62 + .38 * sin(k * 2.4 + 1) * sin(k * .71), bump = (x, m, s) => exp(-(((x - m) / s) ** 2));
  const events = q => { let v = 0; for (let k = floor(q) - 1; k <= floor(q) + 1; k++) { const x = q - k; v += high(k) * (bump(x, .3, .1) + .5 * bump(x, .56, .13)); } return .05 + v; };
  const span = () => clamp(fig.w / 82, 4, 7), now = t => t * .24;
  const late = (q, t) => .21 * sin(q * 1.3 + t * .33) + .17 * sin(q * .57 - t * .21 + 1); // how late, in weeks, the accounts are
  const bent = (list, x) => { const i = clamp(x / fig.w, 0, 1) * 40, a = min(floor(i), 39); return list[a] + (list[a + 1] - list[a]) * (i - a); };
  const over = (x, t) => events(now(t) + (x - bent(shift[0], x)) / fig.w * span()), under = (x, t) => { const q = now(t) + (x - bent(shift[1], x)) / fig.w * span(); return events(q - late(q, t)); };

  // The cheapest way through the grid of all pairs, bar by bar. A step of `fine` samples means equal clocks; anything else costs a little.
  function warp() {
    const band = floor(I * .3); cost.fill(1e9);
    for (let j = 0; j < J; j++) for (let i = max(0, j * fine - band); i < min(I, j * fine + band); i++) {
      let best = j ? 1e9 : 0, k0 = 0; if (j) for (let k = 0; k <= reach && k <= i; k++) { const c = cost[(j - 1) * I + i - k] + stretch * (k - fine) ** 2; if (c < best) { best = c; k0 = k; } }
      cost[j * I + i] = best + (A[i] - B[j]) ** 2; from[j * I + i] = k0;
    }
    let i = 0, end = 1e9; for (let k = 0; k < I; k++) if (cost[(J - 1) * I + k] < end) { end = cost[(J - 1) * I + k]; i = k; }
    for (let j = J - 1; j >= 0; j--) { match[j] = i * step / fine - side; i -= from[j * I + i]; }
  }
  const sample = t => { for (let i = 0; i < I; i++) A[i] = over(i * step / fine - side, t); for (let j = 0; j < J; j++) B[j] = under(j * step - side, t); };
  const pull = (which, x, d) => { const list = shift[which]; for (let i = 0; i < 41; i++) list[i] = clamp(list[i] + d * exp(-(((i / 40 * fig.w - x) / (fig.w * .13)) ** 2)) * clamp(min(i, 40 - i) / 5), -fig.w * .11, fig.w * .11); };
  return {
    still: 6,
    layout(w, h) {
      J = floor((w + 2 * side) / step) + 1; I = (J - 1) * fine + 1; A = new Float32Array(I); B = new Float32Array(J); cost = new Float32Array(I * J); from = new Uint8Array(I * J); match = new Float32Array(J); ends = null; shift ??= [new Float32Array(41), new Float32Array(41)];
      top = h * .32; tall = h * .235; low = h - 26; deep = h * .27;
    },
    step(dt, t) {
      if (!grip) for (const list of shift) for (let i = 0; i < 41; i++) list[i] *= exp(-dt * .9);
      sample(t); warp(); const k = ends ? 1 - exp(-dt * 9) : 1; ends ??= new Float32Array(J); for (let j = 0; j < J; j++) ends[j] += (match[j] - ends[j]) * k;
    },
    key(e) { const d = { ArrowLeft: -.04, ArrowRight: .04 }[e.key]; if (!d) return false; pull(1, fig.w / 2, d * fig.w); },
    down(p) { grip = { x: p.x, side: p.y < fig.h / 2 ? 0 : 1 }; fig.canvas.classList.add('dragging'); }, up() { grip = null; fig.canvas.classList.remove('dragging'); },
    move(p) { if (grip) { pull(grip.side, p.x, p.x - grip.x); grip.x = p.x; } },
    draw(g, t) {
      if (!ends) { sample(t); warp(); ends = match.slice(); }
      const w = fig.w, Y = x => top - tall * over(x, t), Z = v => low - deep * v;
      // the threads: a bar goes on as a thread to its point of the line
      for (let j = 0; j < J; j++) {
        const x = j * step - side + .5, y = Z(B[j]), X = ends[j], v = clamp(B[j] * 1.1); if (max(x, X) < 0 || min(x, X) > w) continue; seg(g, x, low, x, y); stroke(g, C.ink, 1.7);
        seg(g, x, y, X, Y(X)); stroke(g, mix(C.border, C.ink3, .25 + .75 * v), .8);
      }
      line(g, range(floor(w / 1.5) + 1, i => [i * 1.5, Y(i * 1.5)])); stroke(g, C.ink, 1.9);
      // the peak of each week, and its partner
      const q0 = now(t); for (let k = Math.ceil(q0 - 1.3); k < q0 + span() + 1; k++) {
        let x = (k + .3 - q0) / span() * w; x += bent(shift[0], clamp(x, 0, w)); let j = 1; while (j < J - 1 && ends[j] < x) j++; const u = clamp((x - ends[j - 1]) / (ends[j] - ends[j - 1] || 1)), near = (j - 1 + u) * step - side, xb = range(13, i => near + (i - 6) * 1.5).reduce((a, b) => (under(b, t) > under(a, t) ? b : a), near), yb = Z(under(xb, t));
        seg(g, xb, yb, x, Y(x)); stroke(g, C.ink, 1.5); for (const [a, b] of [[x, Y(x)], [xb, yb]]) { disc(g, a, b, 3.6); fill(g, C.bg); disc(g, a, b, 3.6); stroke(g, C.ink, 1.5); }
      }
      seg(g, 0, low + .5, w, low + .5); stroke(g, C.edge, 1);
      text(g, 'health records', 0, 8, { size: 14, align: 'left', color: C.ink3 }); text(g, 'accounts', 0, fig.h - 9, { size: 14, align: 'left', color: C.ink3 });
    },
  };
};
