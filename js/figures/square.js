// Tutoring: al-Khwarizmi's own equation, x² + 10x = 39, solved by completing a square; below, the average gain on a scale of ten.
import { C, arrow, box, clamp, ease, easeOut, fade, fill, lerp, seg, stroke, tex, text } from '../draw.js';

export default fig => {
  const loop = 13;
  return {
    still: 9.5,
    draw(g, t) {
      const s = t % loop, w = fig.w, h = fig.h, H = h - 58, u = (H - 10) / 8, X = 14, Y = 8, x = 3 * u, five = 5 * u, out = clamp((s - loop + .6) / .6); g.globalAlpha = 1 - out;
      const cut = ease((s - 1.5) / .9), move = ease((s - 2.7) / 1.1), corner = ease((s - 4.6) / .9), hatch = (a, b, W, L, gap, dir, color) => { g.save(); box(g, a, b, W, L); g.clip(); g.beginPath(); for (let d = -L; d < W + L; d += gap) { g.moveTo(a + d, dir > 0 ? b : b + L); g.lineTo(a + d + L, dir > 0 ? b + L : b); } stroke(g, color, .7); g.restore(); };
      // x² with the rectangle 10·x, which is cut in two; one half swings round to the foot of the square
      box(g, X, Y, x, x); fill(g, fade(C.ink3, .25)); box(g, X, Y, x, x); stroke(g, C.ink, 1.3); tex(g, 'x^2', X + x / 2, Y + x / 2, { size: 17, color: C.ink });
      const whole = cut ? 1 : 2; hatch(X + x, Y, whole * five, x, 5, 1, fade(C.ink3, .6)); box(g, X + x, Y, whole * five, x); stroke(g, C.ink, 1.3);
      const px = lerp(X + x + five, X, move), py = lerp(Y, Y + x, move), pw = lerp(five, x, move), ph = lerp(x, five, move), gap = 6 * cut * (1 - move); if (cut) { hatch(px + gap, py, pw, ph, 5, move < .5 ? 1 : -1, fade(C.ink3, .6)); box(g, px + gap, py, pw, ph); stroke(g, C.ink, 1.3); }
      const tag = (a, b, W, L, s2) => tex(g, s2, a + W / 2, b + L / 2, { size: 15, color: C.ink, halo: fig.ground, width: 6 }); if (cut < 1) { g.globalAlpha = (1 - cut) * (1 - out); tag(X + x, Y, 2 * five, x, '10x'); } g.globalAlpha = cut * (1 - out); tag(X + x, Y, five, x, '5x'); tag(px + gap, py, pw, ph, '5x'); g.globalAlpha = 1 - out;
      if (corner > 0) { box(g, X + x, Y + x, five * corner, five * corner); fill(g, C.ink); if (corner > .9) tex(g, '25', X + x + five / 2, Y + x + five / 2, { size: 16, color: fig.ground }); }
      // the same steps in algebra; the first one waits under the long rectangle until its half has swung out of the way
      const steps = [[.2, 'x^2 + 10x = 39'], [4.7, 'x^2 + 10x + 25 = 64'], [6.6, '(x + 5)^2 = 8^2'], [8, 'x = 3']], bx = Math.max(X + 8 * u + 24, w * .55), wait = i => i ? 0 : (x + 12) * (1 - ease((s - 3.15) / .9)); steps.forEach(([at, eq], i) => { const v = easeOut((s - at) / .7); if (v > 0) { g.globalAlpha = v * (1 - out); tex(g, eq, bx, Y + 16 + i * (H - 26) / 3.4 + 6 * (1 - v) + wait(i), { size: i === 3 ? 19 : 16.5, align: 'left', color: i === 3 ? C.ink : C.ink2 }); } });
      // a scale of ten and a step of two
      g.globalAlpha = 1; const y = h - 18, a = 12, b = w - 12, Z = v => lerp(a, b, v / 10), m = 5.2 + 1.1 * Math.sin(t * .55); seg(g, a, y, b, y); stroke(g, C.ink3, 1); g.beginPath(); for (let i = 0; i <= 40; i++) { const l = i % 4 ? 3 : 7; g.moveTo(Z(i / 4), y); g.lineTo(Z(i / 4), y - l); } stroke(g, C.ink3, .9); for (let i = 0; i <= 10; i += 1) text(g, String(i), Z(i), y + 11, { size: 12, color: C.ink3 });
      arrow(g, Z(m), y - 14, Z(m + 2), y - 14, C.ink, 1.6, 8); g.beginPath(); g.moveTo(Z(m), y - 19); g.lineTo(Z(m), y); stroke(g, C.ink, 1.1); g.beginPath(); g.moveTo(Z(m + 2), y - 11); g.lineTo(Z(m + 2), y); stroke(g, fade(C.ink, .6), 1, [2, 2]); text(g, '+2', Z(m + 1), y - 25, { size: 15, face: 'title', color: C.ink });
    },
  };
};
