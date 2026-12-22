// Spods: hiring as stable matching. Gale and Shapley's algorithm runs on random preferences; the lists cross themselves out.
import { C, clamp, disc, box, ease, fade, fill, lerp, mix, range, rng, seg, sin, stroke, text } from '../draw.js';

export default fig => {
  const n = 5, L = 'abcde', beat = 1.15; let seed = 11, P, Q, events, t0 = 0, x0, x1, Y;
  function deal() {
    const r = rng(seed++); P = range(n, () => r.shuffle(range(n))); Q = range(n, () => r.shuffle(range(n)));
    events = []; const next = Array(n).fill(0), held = Array(n).fill(null), free = range(n);
    while (free.length) { const c = free.shift(), k = P[c][next[c]++], old = held[k]; if (old === null) { held[k] = c; events.push({ c, k, won: true, lost: null }); } else if (Q[k].indexOf(c) < Q[k].indexOf(old)) { held[k] = c; free.push(old); events.push({ c, k, won: true, lost: old }); } else { free.push(c); events.push({ c, k, won: false, lost: c }); } }
    if (events.length < 9 || events.length > 13) deal();
  }
  deal();
  return {
    still: 26,
    layout(w, h) { x0 = w * .3; x1 = w * .7; Y = i => lerp(30, h - 14, i / (n - 1)); },
    step(dt, t) { if (t - t0 > events.length * beat + 4.6) { t0 = t; deal(); } },
    draw(g, t) {
      const s = t - t0, j = Math.floor(s / beat), u = s / beat - j, done = j >= events.length, out = clamp((s - events.length * beat - 4) / .5), held = Array(n).fill(null), struck = P.map(() => []); g.globalAlpha = 1 - out;
      for (let e = 0; e < Math.min(j, events.length); e++) { const v = events[e]; if (v.won) held[v.k] = v.c; if (v.lost !== null) struck[v.lost].push(v.k); }
      text(g, 'candidates', x0, 9, { size: 13.5, style: 'italic', color: C.ink3 }); text(g, 'companies', x1, 9, { size: 13.5, style: 'italic', color: C.ink3 });
      const now = done ? null : events[j], hit = ease((u - .5) / .3);
      struck.forEach((list, c) => list.forEach(k => { seg(g, x0 + 11, Y(c), x1 - 11, Y(k)); stroke(g, fade(C.ink3, .35), .8, [2, 4]); }));
      held.forEach((c, k) => { if (c === null) return; const loses = now && now.won && now.k === k, a = loses ? 1 - hit : 1; seg(g, x0 + 11, Y(c), x1 - 11, Y(k)); stroke(g, fade(C.ink, (done ? 1 : .8) * a * (1 - out)), done ? 2 : 1.5); });
      if (now) { const v = ease(u / .5), xa = x0 + 11, ya = Y(now.c), xb = x1 - 11, yb = Y(now.k), x = lerp(xa, xb, v), y = lerp(ya, yb, v); seg(g, xa, ya, x, y); if (u < .5 || now.won) stroke(g, C.ink, 1.5); else stroke(g, fade(C.ink3, 1 - hit * .6), 1.1, [2 + 6 * (1 - hit), 4 * hit]); if (u < .62) fill(disc(g, x, y, 3), C.ink); }
      for (let i = 0; i < n; i++) {
        disc(g, x0, Y(i), 10.5); fill(g, fig.ground); const active = now && now.c === i; if (active) { disc(g, x0, Y(i), 10.5); fill(g, C.ink); } disc(g, x0, Y(i), 10.5); stroke(g, C.ink, 1.1); text(g, L[i], x0, Y(i) - .5, { size: 14.5, style: 'italic', color: active ? C.bg : C.ink });
        box(g, x1 - 10, Y(i) - 10, 20, 20, 2); fill(g, fig.ground); box(g, x1 - 10, Y(i) - 10, 20, 20, 2); stroke(g, C.ink, 1.1); text(g, String(i + 1), x1, Y(i), { size: 14, color: C.ink });
        // preference lists: left the candidate's, right the company's
        P[i].forEach((k, r) => { const x = x0 - 24 - (n - 1 - r) * 15, gone = struck[i].includes(k) || (now && now.lost === i && now.k === k && hit > .5), mine = held[k] === i && !gone; text(g, String(k + 1), x, Y(i), { size: 13, color: gone ? fade(C.ink3, .55) : mine ? C.ink : C.ink3, style: mine ? '700' : '' }); if (gone) { seg(g, x - 5, Y(i) + 4.5, x + 5, Y(i) - 4.5); stroke(g, fade(C.ink3, .8), .9); } });
        Q[i].forEach((c, r) => { const x = x1 + 24 + r * 15, mine = held[i] === c; text(g, L[c], x, Y(i), { size: 14, color: mine ? C.ink : C.ink3, style: mine ? '700' : 'italic' }); });
      }
      g.globalAlpha = 1;
    },
  };
};
