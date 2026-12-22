// Education: Economics, Management and Computer Science as three sets, each with its own hatching.
import { C, TAU, clamp, cos, disc, ease, easeOut, fade, fill, font, hypot, lerp, sin, stroke, tex, text } from '../draw.js';

export default fig => {
  const sets = [{ name: 'Economics', short: 'E', a: -TAU / 4 }, { name: 'Management', short: 'M', a: TAU / 4 + TAU / 6 }, { name: 'Computer Science', short: '"CS"', a: TAU / 4 - TAU / 6 }];
  let R, cx, cy, heat = 0;
  const hatch = (g, x, y, r, angle, gap, shift) => { const u = [cos(angle), sin(angle)], n = [-u[1], u[0]], o = n[0] * x + n[1] * y; g.beginPath(); for (let k = Math.ceil((o - r - shift) / gap); k * gap + shift < o + r; k++) { const d = k * gap + shift - o, l = Math.sqrt(Math.max(0, r * r - d * d)); g.moveTo(x + n[0] * d - u[0] * l, y + n[1] * d - u[1] * l); g.lineTo(x + n[0] * d + u[0] * l, y + n[1] * d + u[1] * l); } };
  return {
    still: 6, hover: true,
    layout(w, h) { R = Math.min((h - 50) / 3.06, w * .2); cx = w / 2; cy = 27 + R * 1.64; },
    step(dt) { heat = lerp(heat, 1, dt * 2); },
    draw(g, t) {
      const join = ease(t / 2.4), p = fig.pointer;
      sets.forEach((s, i) => { const a = s.a + .05 * sin(t * .5 + i * 2.1), side = [0, -1, 1][i]; s.x = lerp(cx + side * Math.min(2.14 * R, cx - R - 3), cx + .67 * R * cos(a), join) + 2 * sin(t * .43 + i); s.y = lerp(fig.h / 2, cy + .57 * R * sin(a), join) + 2 * cos(t * .37 + i * 1.7); s.in = p.inside && hypot(p.x - s.x, p.y - s.y) < R; });
      const any = sets.some(s => s.in), core = !any && join > .98;
      sets.forEach((s, i) => { hatch(g, s.x, s.y, R, TAU / 6 * i + TAU / 12, 6.5, (t * 1.6) % 6.5); stroke(g, s.in ? fade(C.ink, .62) : fade(C.ink3, any ? .2 : .38), .8); });
      // the region under the pointer, or the common part of the three
      g.save(); (any ? sets.filter(s => s.in) : core ? sets : []).forEach(s => { disc(g, s.x, s.y, R); g.clip(); });
      if (any || core) { if (any) sets.filter(s => !s.in).forEach(s => { g.beginPath(); g.rect(0, 0, fig.w, fig.h); g.arc(s.x, s.y, R, 0, TAU, true); g.clip(); }); g.fillStyle = fade(C.ink, any ? .16 : .1 + .04 * sin(t * 1.4)); g.fillRect(0, 0, fig.w, fig.h); }
      g.restore();
      sets.forEach(s => { disc(g, s.x, s.y, R); stroke(g, C.ink2, 1.2); });
      text(g, 'Economics', cx, sets[0].y - R - 11, { size: 15, color: C.ink });
      g.font = font(15); [1, 2].forEach(i => { const s = sets[i], half = g.measureText(s.name).width / 2; text(g, s.name, lerp(clamp(s.x, half + 2, fig.w - half - 2), cx + (i === 1 ? -1 : 1) * (10 + half), join), s.y + R + 13, { size: 15, color: C.ink }); });
      const inn = sets.filter(s => s.in).map(s => s.short), not = sets.filter(s => !s.in).map(s => s.short);
      if (any) tex(g, inn.join(' ∩ ') + (not.length ? ' ∖ ' + (not.length > 1 ? `(${not.join(' ∪ ')})` : not[0]) : ''), fig.w - 4, 14, { size: 16, color: C.ink, align: 'right' });
      if (!any && join > .98) { const k = easeOut((t - 2.4) / .8), x = (sets[0].x + sets[1].x + sets[2].x) / 3, y = (sets[0].y + sets[1].y + sets[2].y) / 3; fill(disc(g, x, y, 3.2 * k), C.ink); disc(g, x, y, 3.2 + 9 * ((t * .6) % 1)); stroke(g, fade(C.ink, .5 * k * (1 - (t * .6) % 1)), 1); }
    },
  };
};
