// Resolvo: more than fifty teams as dots; one comes first, and its dot opens into the prize-giving.
import { C, TAU, clamp, disc, ease, easeOut, fade, fill, floor, hypot, lerp, range, rng, sin, sqrt, stroke, text } from '../draw.js';
import { tones } from '../halftone.js';

export default fig => {
  const teams = 52, r = rng(9); let image, dots = [], pitch, X, Y, W, H, gx, gy, gap, cols; const order = r.shuffle(range(teams));
  const place = () => {
    if (!image || !fig.w) return; H = fig.h - 26; pitch = H / image.rows; W = pitch * image.cols; X = fig.w - W - (fig.w > 520 ? 46 : 14); Y = 26; cols = fig.w > 520 ? 8 : 5; gap = Math.min((X - 44) / cols, 34, (fig.h - 24) / Math.ceil(teams / cols)); gx = 24 + gap / 2; gy = (fig.h - gap * (Math.ceil(teams / cols) - 1)) / 2;
    dots = []; for (let j = 0; j < image.rows; j++) for (let i = 0; i < image.cols; i++) { const k = j * image.cols + i, m = image.mask[k]; if (m < .4) continue; const x = X + (i + .5 + (j % 2 ? .5 : 0)) * pitch, y = Y + (j + .5) * pitch; dots.push({ x, y, l: image.light[k], m, a: r(), d: r() }); }
  };
  tones('assets/photos/prize.webp', 74).then(v => { image = v; place(); fig.redraw(); });
  return {
    still: 6, layout: place, hover: true, move() {},
    draw(g, t) {
      if (!image) return; const sort = ease((t - .9) / 1.5), open = (t - 2.3) / 1.5, p = fig.pointer;
      const at = i => [gx + (i % cols) * gap, gy + floor(i / cols) * gap], first = at(0);
      for (let k = 0; k < teams; k++) { const a = at(order[k]), b = at(k), u = easeOut((t - k * .012) / .5), wob = sin(Math.PI * sort) * gap * .5 * (k % 2 ? 1 : -1), x = lerp(a[0], b[0], sort) + wob * .4, y = lerp(a[1], b[1], sort) + wob; if (k === 0) { const q = ease((t - 2.2) / .4); disc(g, x, y, gap * lerp(.2, .36, q) * u); fill(g, q ? C.ink : fade(C.ink3, .8)); if (q > .5) text(g, '1', x, y, { size: gap * .46, face: 'title', color: fig.ground }); if (open > 0) { const z = (t * .45) % 1; disc(g, x, y, gap * (.36 + .5 * z)); stroke(g, fade(C.ink, .5 * (1 - z)), 1.1); } } else { disc(g, x, y, gap * .2 * u); stroke(g, C.ink3, 1.1); } }
      // the photograph: bright dots on black, dark dots on white
      g.beginPath(); for (const d of dots) { const u = easeOut(clamp(open * 1.6 - d.a * .6)); if (u <= 0) continue; let v = C.dark ? d.l * .93 + .07 : 1 - d.l * .96; let x = lerp(first[0], d.x, u), y = lerp(first[1], d.y, u) - sin(Math.PI * u) * 46 * (d.d - .3); if (p.inside) { const dx = x - p.x, dy = y - p.y, q = hypot(dx, dy); if (q < 60 && q > .1) { const f = (1 - q / 60) ** 2 * 11; x += dx / q * f; y += dy / q * f; } } const R = pitch * .66 * sqrt(v) * d.m; if (R < .18) continue; g.moveTo(x + R, y); g.arc(x, y, R, 0, TAU); } fill(g, C.ink);
    },
  };
};
