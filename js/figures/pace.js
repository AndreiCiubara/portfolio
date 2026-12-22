// Running: a stride in the manner of Marey's chronophotographs. Joint angles of a running gait, 90 strides (180 steps) a minute.
import { C, TAU, cos, disc, fade, fill, floor, line, seg, sin, stroke } from '../draw.js';

export default fig => {
  // key angles in degrees through one stride of one leg, from foot strike to foot strike
  const T = [0, .12, .25, .37, .5, .62, .75, .88], hip = [32, 22, 2, -20, -8, 24, 48, 46], knee = [14, 38, 32, 14, 72, 112, 88, 32], foot = [8, 0, -8, -42, -30, -12, 0, 6];
  const at = (K, p) => { p = (p % 1 + 1) % 1; const n = T.length; let i = n - 1; while (T[i] > p) i--; const j = (i + 1) % n, d = (j ? T[j] : 1) - T[i], u = (p - T[i]) / d, s = k => { const a = (k + n - 1) % n, b = (k + 1) % n, da = (T[k] - T[a] + 1) % 1 || 1, db = (T[b] - T[k] + 1) % 1; return (K[b] - K[a]) / (da + db) * d; }; const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * K[i] + (u3 - 2 * u2 + u) * s(i) + (3 * u2 - 2 * u3) * K[j] + (u3 - u2) * s(j); };
  const rad = Math.PI / 180;
  function body(p, x, H) {
    const y = H * (.525 + .017 * cos(TAU * 2 * (p - .02) + Math.PI)), S = H * .245, L = H * .245, lean = 9 * rad, hipP = [x, -y], out = { legs: [], arms: [] };
    for (const q of [p, p + .5]) { const a = at(hip, q) * rad, b = a - at(knee, q) * rad, k = [hipP[0] + S * sin(a), hipP[1] + S * cos(a)], e = [k[0] + L * sin(b), k[1] + L * cos(b)], f = b + Math.PI / 2 + at(foot, q) * rad * .7; out.legs.push([hipP, k, e, [e[0] + H * .07 * sin(f), e[1] + H * .07 * cos(f)]]); }
    const neck = [x + H * .3 * sin(lean), hipP[1] - H * .3 * cos(lean)], sh = [x + H * .272 * sin(lean), hipP[1] - H * .272 * cos(lean)]; out.trunk = [hipP, neck]; out.head = [neck[0] + H * .03, neck[1] - H * .062, H * .052];
    for (const q of [p + .5, p]) { const a = (38 * cos(TAU * (q - .86)) - 14) * rad, b = a + (92 + 12 * cos(TAU * (q - .8))) * rad, e = [sh[0] + H * .15 * sin(a), sh[1] + H * .15 * cos(a)]; out.arms.push([sh, e, [e[0] + H * .145 * sin(b), e[1] + H * .145 * cos(b)]]); }
    return out;
  }
  return {
    still: 1.13,
    draw(g, t) {
      const w = fig.w, h = fig.h, H = h * .74, ground = h - 12, f = 1.5, ghosts = 15, gap = .085, pace = H * 1.18; g.save(); g.translate(0, ground);
      const X = w * .74, frame = (p, x, c, k, far) => { const b = body(p, x, H); g.lineCap = 'round'; line(g, b.arms[1]); stroke(g, far, k * .9); line(g, b.legs[1]); stroke(g, far, k); line(g, b.trunk); stroke(g, c, k * 1.35); line(g, b.legs[0]); stroke(g, c, k * 1.15); line(g, b.arms[0]); stroke(g, c, k); fill(disc(g, b.head[0], b.head[1], b.head[2]), c); return b; };
      // the exposures are fixed in space, so they slide back as the runner moves on
      const phase = t * f, since = (phase % gap) / gap; for (let i = ghosts; i >= 1; i--) { const p = floor(phase / gap) * gap - (i - 1) * gap, x = X - (phase - p) * pace, a = 1 - (i - 1 + since) / ghosts; if (a > 0 && x > -40) frame(p, x, fade(C.ink3, .55 * a), 1.1, fade(C.ink3, .32 * a)); }
      frame(phase, X, C.ink, 2.7, fade(C.ink3, .95));
      const run = phase * pace; g.beginPath(); for (let i = -1; i < w / 14 + 1; i++) { const x = i * 14 - run % 14; g.moveTo(x, 9); g.lineTo(x + 5, 3); } stroke(g, fade(C.ink3, .6), 1); g.restore(); seg(g, 0, ground + 2, w, ground + 2); stroke(g, C.edge, 1);
    },
  };
};
