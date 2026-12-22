// Computer Programming: merge sort as a weave. Each line is a number, each column one round of merges.
import { C, clamp, easeOut, fade, lerp, log, mix, range, rng, stroke, text } from '../draw.js';

export default fig => {
  const n = 32, rounds = 5, dash = 1.35; let rows, heavy, seed = 3, t0 = 0;
  const shuffle = () => {
    const r = rng(seed++), order = r.shuffle(range(n)); rows = [order];
    // bottom-up merge sort: blocks of 2, 4, 8, … become sorted
    for (let size = 2; size <= n; size *= 2) { const last = rows.at(-1), next = []; for (let i = 0; i < n; i += size) next.push(...last.slice(i, i + size).sort((a, b) => a - b)); rows.push(next); }
    rows = rows.map(row => { const place = []; row.forEach((v, i) => { place[v] = i; }); return place; }); heavy = r.int(n);
  };
  shuffle();
  return {
    still: rounds * dash + .5,
    step(dt, t) { if (t - t0 > rounds * dash + 4) { t0 = t; shuffle(); } },
    draw(g, t) {
      const s = t - t0, w = fig.w, h = fig.h, pad = 5, X = c => lerp(3, w - 3, c / rounds), Y = i => lerp(pad + 6, h - pad - 6, i / (n - 1)), reach = s / dash, out = clamp((s - rounds * dash - 3.2) / .7);
      g.lineCap = 'butt';
      for (const v of [...range(n).filter(v => v !== heavy), heavy]) {
        const tone = mix(C.dark ? '#4a4a4a' : '#d2d2d2', C.ink, (v / (n - 1)) ** 1.3), bold = v === heavy; g.beginPath(); g.moveTo(X(0), Y(rows[0][v]));
        for (let c = 0; c < rounds; c++) {
          // inside a round, a line moves when its turn in the merge comes
          const size = 2 << c, from = rows[c][v], to = rows[c + 1][v], a = (to % size) / size * .5, b = a + .5, u = clamp(reach - c); if (!u) break;
          const xa = lerp(X(c), X(c + 1), a), xb = lerp(X(c), X(c + 1), b), y0 = Y(from), y1 = Y(to), steps = 14, head = lerp(X(c), X(c + 1), u);
          if (head <= xa) { g.lineTo(head, y0); break; } g.lineTo(xa, y0);
          for (let i = 1; i <= steps; i++) { const q = i / steps, x = lerp(xa, xb, q), e = q * q * (3 - 2 * q); if (x > head) { const p = (head - xa) / (xb - xa); g.lineTo(head, lerp(y0, y1, p * p * (3 - 2 * p))); break; } g.lineTo(x, lerp(y0, y1, e)); }
          if (head > xb) g.lineTo(head, y1);
        }
        if (bold) stroke(g, fig.ground, 5); stroke(g, bold ? fade(C.ink, 1 - out) : tone.replace('rgb', 'rgba').replace(')', `,${1 - out})`), bold ? 2.4 : 1.35);
      }
      // the blocks that are sorted after each round
      g.beginPath(); for (let c = 1; c <= rounds; c++) if (reach >= c) { const size = 1 << c; for (let i = 0; i < n; i += size) { const k = easeOut((reach - c) * 3), m = (Y(i) + Y(i + size - 1)) / 2, half = (Y(i + size - 1) - Y(i)) / 2 + 1.6; g.moveTo(X(c), m - half * k); g.lineTo(X(c), m + half * k); } } stroke(g, fade(C.ink3, 1 - out), 1);
    },
  };
};
