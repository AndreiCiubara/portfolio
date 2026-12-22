// AI & software: an agent's loop. The transcript is an example.
import { C, TAU, atan2, box, clamp, cos, disc, ease, easeOut, fade, fill, floor, head, lerp, seg, sin, stroke, text } from '../draw.js';

export default fig => {
  const log = [['think', 'which model forecasts best?'], ['call', 'sql("select model, qlike")'], ['read', '7 rows'], ['think', 'is the lead significant?'], ['call', 'python("confidence_set")'], ['read', 'p = 0.72'], ['think', 'no: report a tie'], ['call', 'write("report.md")'], ['read', 'done']], beat = 1.7, names = ['think', 'call', 'read'];
  return {
    still: beat * 5.6,
    draw(g, t) {
      const k = t / beat, n = floor(k), u = k - n, w = fig.w, h = fig.h, R = Math.min(h * .33, w * .15), cx = R + 22, cy = h * .5, a = i => -TAU / 4 + i * TAU / 3, phase = n + ease(clamp(u * 1.5 - .45));
      for (let i = 0; i < 3; i++) { const a0 = a(i) + .5, a1 = a(i + 1) - .42; g.beginPath(); g.arc(cx, cy, R, a0, a1); stroke(g, C.edge, 1.1); head(g, cx + R * cos(a1 + .05), cy + R * sin(a1 + .05), a1 + TAU / 4 + .1, 8, C.ink3); }
      const p = a(phase), trail = 26; for (let i = trail; i > 0; i--) { const q = p - i * .028; g.beginPath(); g.arc(cx, cy, R, q - .03, q); stroke(g, fade(C.ink, .5 * (1 - i / trail)), 2.4); }
      names.forEach((name, i) => { const x = cx + R * cos(a(i)), y = cy + R * sin(a(i)), on = n % 3 === i ? 1 - ease((u - .5) / .3) : (n + 1) % 3 === i ? ease((u - .65) / .3) : 0; disc(g, x, y, 17); fill(g, fig.ground); if (on > 0) { disc(g, x, y, 17); fill(g, fade(C.ink, on)); } disc(g, x, y, 17); stroke(g, on > .5 ? C.ink : C.edge, 1.2); text(g, name, x, y - .5, { size: 13.5, style: 'italic', color: on > .5 ? C.bg : C.ink2 }); });
      fill(disc(g, cx + R * cos(p), cy + R * sin(p), 3.6), C.ink); text(g, 'LLM', cx, cy, { size: 15, color: C.ink });
      // the transcript scrolls up one line at a time
      const x = cx + R + 30, rows = Math.max(4, floor((h - 10) / 31)), size = Math.min(12.8, (w - x - 40) / 25 / .535), scroll = ease(clamp(u * 3)); g.save(); g.beginPath(); g.rect(x - 8, 0, w - x + 8, h); g.clip();
      for (let j = Math.max(0, n - rows); j <= n; j++) { const [kind, line] = log[j % log.length], y = h - 22 - (n - j + scroll - 1) * 31, me = j === n, shown = me ? line.slice(0, Math.ceil(clamp(u * 1.9) * line.length)) : line, dim = clamp(1 - (n - j) * .2, .22), fadeTop = clamp((y - 4) / 26); text(g, kind, x, y, { size: 13.5, style: 'italic', align: 'left', color: fade(C.ink3, fadeTop * dim) }); text(g, shown, x + 38, y, { size, face: 'mono', align: 'left', color: fade(me ? C.ink : C.ink2, fadeTop * dim) }); if (me && shown.length < line.length) { const W = g.measureText(shown).width; g.fillStyle = C.ink; g.fillRect(x + 40 + W, y - 7, 6, 13); } }
      g.restore();
    },
  };
};
