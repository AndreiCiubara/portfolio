// TEF Ignition: seven weeks as a branching process with two roots. Ideas split or stop; one line reaches the end.
import { C, clamp, disc, ease, easeOut, fade, fill, lerp, max, min, range, rng, seg, stroke, text } from '../draw.js';

export default fig => {
  const weeks = 7, pace = .92; let seed = 2, nodes, alive, t0 = 0;
  function grow() {
    const r = rng(seed++), quota = [2, 7, 10, 8, 5, 3, 2, 1]; nodes = []; let row = range(2, i => ({ w: 0, from: null, kids: [], root: i })); nodes.push(...row); let star = row[seed % 2 ? 0 : 1]; star.star = true;
    for (let w = 1; w <= weeks; w++) { const next = [], want = quota[w]; const parents = [star]; while (parents.length < want) parents.push(r.pick(row)); for (const p of parents) { const k = { w, from: p, kids: [], star: p === star && !next.length }; p.kids.push(k); next.push(k); } r.shuffle(next.slice()); star = next.find(k => k.star); row = next; nodes.push(...row); }
    // leaves in depth-first order; a parent sits in the middle of its children
    let leaf = 0; const place = v => { r.shuffle(v.kids); if (!v.kids.length) { v.y = leaf++; } else { v.kids.forEach(place); v.y = v.kids.reduce((s, k) => s + k.y, 0) / v.kids.length; } }; nodes.slice(0, 2).forEach(v => { place(v); leaf += .7; });
    const top = leaf - .7 - 1 || 1; nodes.forEach(v => { v.y /= top; v.late = v.w ? r() * .35 : 0; }); alive = quota;
  }
  grow();
  return {
    still: weeks * pace + 1.4,
    step(dt, t) { if (t - t0 > weeks * pace + 5.4) { t0 = t; grow(); } },
    draw(g, t) {
      const w = fig.w, h = fig.h, s = (t - t0) / pace, x0 = 58, x1 = w - 12, y0 = 10, y1 = h - 50, X = k => lerp(x0, x1, k / weeks), Y = v => lerp(y0, y1, v.y), out = clamp((t - t0 - weeks * pace - 4.8) / .6); g.globalAlpha = 1 - out;
      for (let k = 0; k <= weeks; k++) { seg(g, X(k), y0 - 6, X(k), y1 + 12); stroke(g, fade(C.border, .55), 1); }
      const paint = v => { if (!v.from) return; const u = ease((s - (v.w - 1) - v.late) / .95); if (u <= 0) return; const a = v.from, xa = X(a.w), ya = Y(a), xb = X(v.w), yb = Y(v), m = 18, end = max(0, s - weeks); g.beginPath(); g.moveTo(xa, ya); for (let i = 1; i <= m; i++) { const q = u * i / m, e = q * q * (3 - 2 * q); g.lineTo(lerp(xa, xb, q), lerp(ya, yb, e)); } const bold = v.star; stroke(g, bold ? C.ink : fade(C.ink3, lerp(.9, .5, clamp(end))), bold ? 2.1 : 1.05); };
      nodes.filter(v => !v.star).forEach(paint); nodes.filter(v => v.star).forEach(paint);
      for (const v of nodes) { const u = clamp((s - v.w - (v.w ? v.late : -.2)) * 5); if (!u) continue; const x = X(v.w), y = Y(v), dead = !v.kids.length && v.w < weeks, q = 2.6 * u; if (dead && s > v.w + .3) { g.beginPath(); g.moveTo(x + 2 - q, y - q); g.lineTo(x + 2 + q, y + q); g.moveTo(x + 2 + q, y - q); g.lineTo(x + 2 - q, y + q); stroke(g, C.ink3, 1); } else { disc(g, x, y, (v.star ? 3.3 : 2) * u); fill(g, v.star ? C.ink : C.ink3); } if (v.w === weeks) { const p = (t * .6) % 1; disc(g, x, y, 4 + 12 * p); stroke(g, fade(C.ink, .55 * (1 - p)), 1.1); } }
      nodes.slice(0, 2).forEach((v, i) => text(g, ['Bocconi', 'PoliMi'][i], x0 - 8, Y(v), { size: 14, align: 'right', color: C.ink }));
      // how many are still alive each week
      const base = h - 17; for (let k = 1; k <= weeks; k++) { const u = easeOut((s - k + .1) * 2.2), H = 17 * alive[k] / 10; g.fillStyle = k === weeks ? C.ink : fade(C.ink3, .45); g.fillRect(X(k) - 7, base - H * u, 14, H * u); text(g, String(k), X(k), h - 7, { size: 12.5, color: s >= k ? C.ink2 : C.ink3 }); }
      seg(g, X(0) + 14, base + .5, x1 + 8, base + .5); stroke(g, C.border, 1); text(g, 'week', x0 - 8, h - 7, { size: 13, style: 'italic', align: 'right', color: C.ink3 }); g.globalAlpha = 1;
    },
  };
};
