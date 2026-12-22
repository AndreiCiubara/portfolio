// Languages: the edit distance between the words for mathematics in Italian, Romanian and English, with its table.
import { C, box, clamp, ease, easeOut, fade, fill, floor, lerp, line, min, stroke, text } from '../draw.js';

export default fig => {
  const pairs = [['matematica', 'mathematics'], ['matematică', 'matematica'], ['mathematics', 'matematică']].map(([a, b]) => {
    const A = [...a], B = [...b], D = [...Array(A.length + 1)].map((_, i) => [...Array(B.length + 1)].map((_, j) => i && j ? 0 : i + j)); for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) D[i][j] = min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
    const path = []; let i = A.length, j = B.length; while (i || j) { const same = i && j && A[i - 1] === B[j - 1]; if (i && j && D[i][j] === D[i - 1][j - 1] + (same ? 0 : 1)) { path.unshift([i, j, same ? '=' : '≠']); i--; j--; } else if (j && D[i][j] === D[i][j - 1] + 1) { path.unshift([i, j, '+']); j--; } else { path.unshift([i, j, '−']); i--; } }
    return { A, B, D, path, d: D[A.length][B.length] };
  }), loop = 8.5;
  return {
    still: 5.4,
    draw(g, t) {
      const p = pairs[floor(t / loop) % 3], s = t % loop, w = fig.w, h = fig.h, c = min((h - 24) / 11, w * .45 / 11), x0 = 26, y0 = 22, wave = ease(s / 2.4) * 24, back = clamp((s - 2.6) / 1.5) * p.path.length, out = clamp((s - loop + .5) / .4); g.globalAlpha = 1 - out;
      const on = new Map(p.path.map(([i, j, op], k) => [i + ',' + j, k])); p.B.forEach((ch, j) => text(g, ch, x0 + c * (j + .5), y0 - 11, { size: 14.5, style: 'italic', color: C.ink2 })); p.A.forEach((ch, i) => text(g, ch, x0 - 12, y0 + c * (i + .5), { size: 14.5, style: 'italic', color: C.ink2 }));
      for (let i = 1; i <= p.A.length; i++) for (let j = 1; j <= p.B.length; j++) { const u = clamp(wave - i - j + 1.5); if (!u) continue; const x = x0 + c * (j - 1), y = y0 + c * (i - 1), k = on.get(i + ',' + j), hit = k !== undefined && k < back; box(g, x + .75, y + .75, c - 1.5, c - 1.5, 1.5); fill(g, hit ? C.ink : fade(C.ink3, u * clamp(.42 - p.D[i][j] * .045, .03, .42))); if (c > 13) text(g, String(p.D[i][j]), x + c / 2, y + c / 2, { size: c * .58, color: hit ? C.bg : fade(C.ink2, u * .85) }); }
      // the two words, one above the other
      const X = x0 + c * 11 + 28, W = w - X - 4, n = p.path.length, step = min(W / n, 15.5), y = h * .36; let gone = 0; p.path.forEach(([i, j, op], k) => { const u = easeOut((back - k) * 1.4); if (u <= 0) return; const x = X + step * (k + .5), diff = op !== '='; g.globalAlpha = u * (1 - out); text(g, op === '+' ? '–' : p.A[i - 1], x, y, { size: 17, color: diff ? C.ink : C.ink2 }); text(g, op === '−' ? '–' : p.B[j - 1], x, y + 30, { size: 17, color: diff ? C.ink : C.ink2 }); if (diff) { box(g, x - step * .5, y - 13, step, 56, 3); fill(g, fade(C.ink3, .25)); } else { g.beginPath(); g.moveTo(x, y + 11); g.lineTo(x, y + 18); stroke(g, C.edge, 1); } });
      const v = easeOut((s - 4.2) / .5); if (v > 0) { g.globalAlpha = v * (1 - out); text(g, p.d === 1 ? 'one edit' : `${['no', 'one', 'two', 'three', 'four'][p.d]} edits`, X, y + 64, { size: 15.5, style: 'italic', align: 'left', color: C.ink }); } g.globalAlpha = 1;
    },
  };
};
