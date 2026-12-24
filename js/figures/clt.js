// Statistics: Galton's board. Every ball takes ten random turns; together they draw the bell curve.
import { C, TAU, clamp, cos, disc, exp, fade, fill, floor, lerp, line, max, min, mix, sqrt, stroke, tex } from '../draw.js';

export default fig => {
  const rows = 11, count = new Float64Array(rows + 1), balls = []; let total = 0, shown = 0, wait = 0, gap, top, floorY, x0, dy;
  const X = (r, k) => x0 + (k - r / 2) * gap, pace = 5.2;
  const drop = () => { let k = 0; const path = [0]; for (let r = 0; r < rows; r++) { if (fig.rand() < .5) k++; path.push(k); } balls.push({ path, t: 0, j: fig.rand() * .4 }); };
  const settle = b => { count[b.path[rows]]++; total++; };
  return {
    still: 9,
    layout(w, h) { gap = w / (rows + 1.6); x0 = w / 2; top = 12; dy = min(gap * .66, h * .053); floorY = h - 3; },
    step(dt) {
      wait -= dt; while (wait < 0) { drop(); wait += total < 12 ? .3 : .085; }
      for (const b of balls) b.t += dt * pace * (1.6 + b.j) * .62;
      for (let i = balls.length - 1; i >= 0; i--) if (balls[i].t > rows + 2.4) { settle(balls[i]); balls.splice(i, 1); }
      // keep the picture alive: old balls are slowly forgotten
      if (total > 900) { for (let k = 0; k <= rows; k++) count[k] *= .998; total *= .998; }
    },
    draw(g, t) {
      const base = top + rows * dy + 8, H = floorY - base - 6, sigma = sqrt(rows) / 2, peak = 1 / (sigma * sqrt(TAU)), y = p => floorY - H * .92 * p / peak, n = max(total, 14);
      for (let k = 0; k <= rows; k++) { const p = count[k] / n, x = X(rows, k), h = floorY - y(p); g.beginPath(); g.rect(x - gap * .38, floorY - h, gap * .76, h); fill(g, fade(C.ink3, .32)); if (h > .5) { g.beginPath(); g.moveTo(x - gap * .38, floorY - h); g.lineTo(x + gap * .38, floorY - h); stroke(g, C.ink2, 1.2); } }
      g.beginPath(); for (let r = 0; r < rows; r++) for (let k = 0; k <= r; k++) { const x = X(r, k), Y = top + r * dy + dy * .42; g.moveTo(x + 1.5, Y); g.arc(x, Y, 1.5, 0, TAU); } fill(g, C.ink3);
      const curve = []; for (let i = 0; i <= 80; i++) { const z = lerp(-3.4, 3.4, i / 80); curve.push([x0 + z * sigma * gap, y(peak * exp(-z * z / 2))]); }
      line(g, curve); stroke(g, fade(C.ink, clamp(total / 60)), 1.5); g.beginPath(); g.moveTo(0, floorY + .5); g.lineTo(fig.w, floorY + .5); stroke(g, C.edge, 1);
      for (const b of balls) {
        const r = floor(b.t), u = b.t - r; let x, Y;
        if (r < rows) { x = lerp(X(r, b.path[r]), X(r + 1, b.path[r + 1]), u); Y = top + r * dy + dy * (u * u * .9 + u * .1 - .16 * Math.sin(Math.PI * u) * (r ? 1 : 0)); }
        else { const v = (b.t - rows) / 2.4, end = y(count[b.path[rows]] / n) - 2; x = X(rows, b.path[rows]); Y = lerp(top + rows * dy, end, v * v); }
        fill(disc(g, x, Y, 2.5), C.ink);
      }
      tex(g, `n = ${Math.round(total)}`, 2, 12, { size: 14, align: 'left', color: C.ink3 });
    },
  };
};
