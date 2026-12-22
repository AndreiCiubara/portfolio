// BSML: the beginning of the human β-globin gene. One letter changes, the codon is read again, a score slides along its scale.
// Three known variants: c.9T>C (silent), c.20A>T (sickle cell), c.48G>A (a stop, β-thalassaemia). The scores are illustrative.
import { C, TAU, box, clamp, cos, disc, ease, easeOut, fade, fill, lerp, mix, seg, sin, stroke, text } from '../draw.js';

export default fig => {
  const gene = 'ATGGTGCATCTGACTCCTGAGGAGAAGTCTGCCGTTACTGCCCTGTGGGGCAAGGTGAACGTG', pair = { A: 'T', T: 'A', G: 'C', C: 'G' };
  const cases = [{ at: 19, to: 'T', from: 'Glu', aa: 'Val', name: 'c.20A>T', score: .94, says: 'pathogenic' }, { at: 8, to: 'C', from: 'His', aa: 'His', name: 'c.9T>C', score: .05, says: 'benign' }, { at: 47, to: 'A', from: 'Trp', aa: 'stop', name: 'c.48G>A', score: .98, says: 'pathogenic' }];
  const loop = 7.2; let centre = 19;
  return {
    still: 4.6,
    draw(g, t) {
      const k = Math.floor(t / loop), v = cases[k % 3], s = t - k * loop, w = fig.w, h = fig.h, before = cases[(k + 2) % 3].at, travel = ease(s / 1.5); centre = k || t > 1.5 ? lerp(k ? before : v.at, v.at, travel) : v.at;
      const flip = ease((s - 2) / .7), read = easeOut((s - 2.9) / .6), judge = ease((s - 3.5) / 1.3), back = ease((s - loop + .5) / .45), changed = flip * (1 - back);
      const step = clamp(w / 24, 17, 27), cx = w / 2, cy = h * .32, R = h * .19, phase = t * .55, codon = v.at - v.at % 3; const X = i => cx + (i - centre) * step, A = i => i * TAU / 10.5 + phase; const items = [];
      for (let i = Math.floor(centre - cx / step) - 1; i <= centre + cx / step + 1; i++) {
        if (i < 0 || i >= gene.length) { continue; } const a = A(i), hot = i === v.at; let base = gene[i]; if (hot && changed > .5) base = v.to; items.push({ i, z: cos(a), y: sin(a), base, hot });
      }
      // strands behind, then rungs with letters, then strands in front
      const lo = Math.max(0, centre - cx / step - 1), hi = Math.min(gene.length - 1, centre + cx / step + 1);
      const strand = (front, sgn) => { const m = Math.ceil((hi - lo) * 5); for (let j = 0; j < m; j++) { const u = lerp(lo, hi, j / m), v2 = lerp(lo, hi, (j + 1) / m), z = cos(A(u)) * sgn; if ((z >= 0) !== front) continue; seg(g, X(u), cy + sgn * R * sin(A(u)), X(v2), cy + sgn * R * sin(A(v2))); const edge = Math.min(1, Math.min(X(u), w - X(u)) / 60); stroke(g, fade(mix(C.ink3, C.ink, (z + 1) / 2), clamp(edge) * (front ? 1 : .55)), front ? 3 : 1.6); } };
      strand(false, 1); strand(false, -1);
      for (const b of items) {
        const x = X(b.i), y = cy + R * b.y, Y = cy - R * b.y, edge = clamp(Math.min(x, w - x) / 60), open = Math.abs(b.y); seg(g, x, y, x, Y); stroke(g, fade(b.hot ? C.ink : C.ink3, edge * (b.hot ? 1 : .55)), b.hot ? 2.2 : 1.1);
        if (open > .34) { const size = 13, s1 = lerp(cy, y, .6), s2 = lerp(cy, Y, .6), turn = b.hot && flip > 0 && flip < 1 ? Math.abs(cos(Math.PI * flip)) : 1; for (const [c, yy] of [[b.base, s1], [pair[b.base], s2]]) { g.save(); g.translate(x, yy); g.scale(1, turn); text(g, c, 0, 0, { size: b.hot ? 15 : size, style: b.hot ? '700' : '', color: fade(b.hot ? C.ink : C.ink3, edge * clamp((open - .34) * 5)), halo: fig.ground, width: 5 }); g.restore(); } }
      }
      strand(true, 1); strand(true, -1);

      /* the sequence, read three letters at a time */
      const y1 = h * .635; g.textBaseline = 'alphabetic'; for (let i = Math.max(0, Math.floor(lo)); i <= hi; i++) { const x = X(i), edge = clamp(Math.min(x, w - x) / 70), hot = i === v.at, inside = i >= codon && i < codon + 3; text(g, hot && changed > .5 ? v.to : gene[i], x, y1, { size: inside ? 17 : 15, face: 'mono', color: fade(inside ? C.ink : C.ink3, edge) }); if (i % 3 === 0) { seg(g, x - step * .5, y1 + 13, x - step * .5, y1 + 18); stroke(g, fade(C.ink3, edge * .7), 1); } }
      const bx = X(codon) - step * .5, a = travel; g.globalAlpha = a; box(g, bx + 1, y1 - 13, step * 3 - 2, 26, 4); stroke(g, C.ink, 1.3); seg(g, X(v.at), cy + R + 8, X(v.at), y1 - 17); stroke(g, fade(C.ink, .7), 1, [2, 3]);
      const word = changed > .5 ? v.aa : v.from; text(g, word, bx + step * 1.5, y1 + 27, { size: 16.5, style: 'italic', color: C.ink }); g.globalAlpha = 1;

      /* the verdict */
      const y2 = h - 34, x0 = 24 + 58, x1 = w - 24 - 82, u = judge * (1 - back), x = lerp(x0, x1, lerp(.5, v.score, u)); seg(g, x0, y2, x1, y2); stroke(g, C.edge, 1); g.beginPath(); for (let i = 0; i <= 20; i++) { const X = lerp(x0, x1, i / 20); g.moveTo(X, y2); g.lineTo(X, y2 - (i % 5 ? 4 : 8)); } stroke(g, C.edge, 1);
      text(g, 'benign', x0 - 12, y2, { size: 14.5, align: 'right', color: u > .8 && v.score < .5 ? C.ink : C.ink3 }); text(g, 'pathogenic', x1 + 12, y2, { size: 14.5, align: 'left', color: u > .8 && v.score > .5 ? C.ink : C.ink3 });
      // the classifier's belief as a density that narrows
      const sd = lerp(.2, .025, u), top = 30; g.beginPath(); g.moveTo(x0, y2); for (let i = 0; i <= 120; i++) { const p = i / 120, d = p - lerp(.5, v.score, u); g.lineTo(lerp(x0, x1, p), y2 - top * lerp(.3, 1, u) * Math.exp(-d * d / (2 * sd * sd))); } g.lineTo(x1, y2); g.closePath(); fill(g, fade(C.ink3, .28)); stroke(g, C.ink2, 1); fill(disc(g, x, y2, 4), C.ink);
      if (read > 0) { g.globalAlpha = read * (1 - back); text(g, v.name, w / 2, y2 + 17, { size: 14, face: 'mono', color: C.ink2 }); g.globalAlpha = 1; }
    },
  };
};
