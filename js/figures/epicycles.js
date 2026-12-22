// Mathematics: the outline of π as a sum of rotating circles, its Fourier series, with more and more terms.
import { C, TAU, clamp, cos, disc, ease, fade, fill, line, mix, sin, stroke, tex } from '../draw.js';

// 256 points on the outline of the letter, at equal distances
const outline = Uint8Array.from(atob('4zjiNOAx3C/YL9Qv0C/ML8gvxC/AL7wvty+zL68vqy+nL6Mvny+bL5cvky+PL4svhy+DL38vey93L3Mvby9qL2YvYi9eL1ovVi9SL04wSjFGMkM0PzY8ODk7Nj4zQDBELkcrSilNJ1AkVCJXIFseXh1iIGUkZCZhKV4rWy5YMFUzUjZPOk09SkFJREdIRkxFUERURFhEXERgRGREaERqRmlKaE5nUmZWZFljXWJhYWVfaV5tXXBbdFp4WHxXgFWDVIdSi1GPT5JOlkyaSp5JoUelRqlErEKwQbQ/tz27O786wjnGOco7zj/QQtFG0UrPTc1QyVHGU8JUvlW6V7ZYslmvWqtbp1yjXZ9em1+XYJNhj2KLY4dkg2WAZnxneGh0aXBqbGtobGRtYG5cb1hwVHFQckxzSXRFeER8RIBEhESIRIxEkESURJhEnESdR5xLm0+aU5pXmVuYX5djlmaVapRulHKTdpJ6kX6RgpCGkIqPjo+Sj5aOmo6fjqOOp46rj6+Ps5C3kLuRv5LDk8eVypfOmtCe0aLRps+pzazJrcatwqy+q7qptqiyp6+mq6WnpKOjn6Kbopehk6GPoYuhh6GDoX+heqF2oXKhbqFqomaiYqNeo1qkVqVSpU6mSqdGqUStRLFEtUS5RL1EwUTGRMpEzkTSRNZE2kPdQuE/4jw='), c => c.charCodeAt(0)), N = outline.length / 2;

export default fig => {
  // The discrete Fourier transform, largest circles first
  const terms = [];
  for (let k = -N / 2; k < N / 2; k++) { let re = 0, im = 0; for (let j = 0; j < N; j++) { const x = (outline[2 * j] - 128) / 99, y = (outline[2 * j + 1] - 128) / 99, a = -TAU * k * j / N; re += x * cos(a) - y * sin(a); im += x * sin(a) + y * cos(a); } terms.push({ k, re: re / N, im: im / N, size: Math.hypot(re, im) / N }); }
  terms.sort((a, b) => b.size - a.size);
  const counts = [4, 12, 40, 160], turn = 8.5; let R, cx, cy;
  const at = (t, n, visit) => { let x = 0, y = 0; for (let i = 0; i < n; i++) { const c = terms[i], a = TAU * c.k * t, u = c.re * cos(a) - c.im * sin(a), v = c.re * sin(a) + c.im * cos(a); visit?.(x, y, c.size, u, v); x += u; y += v; } return [x, y]; };
  const curves = counts.map(n => Array.from({ length: 401 }, (_, i) => at(i / 400, n)));
  return {
    still: turn * 3.72,
    layout(w, h) { R = Math.min(w, h) * .4; cx = w / 2; cy = h * .5; },
    draw(g, t) {
      const whole = t / turn, stage = Math.floor(whole) % counts.length, u = ease(whole % 1) * .15 + (whole % 1) * .85, n = counts[stage], P = ([x, y]) => [cx + R * x, cy + R * y];
      curves.forEach((c, i) => { if (i < stage) { line(g, c.map(P), true); stroke(g, fade(C.ink3, .22 + .1 * i), .8); } });
      const c = curves[stage], m = Math.floor(u * 400); g.lineCap = 'butt';
      for (let i = 0; i < m; i += 8) { line(g, c.slice(i, Math.min(i + 9, m + 1)).map(P)); stroke(g, mix(C.ink3, C.ink, clamp(1 - (m - i) / 320)), 1.9); }
      g.beginPath(); at(u, n, (x, y, r) => { if (R * r > .8) { const [X, Y] = P([x, y]); g.moveTo(X + R * r, Y); g.arc(X, Y, R * r, 0, TAU); } }); stroke(g, fade(C.ink3, .42), .7);
      const arms = [[0, 0]]; at(u, n, (x, y, r, a, b) => arms.push([x + a, y + b])); line(g, arms.map(P)); stroke(g, fade(C.ink, .85), 1);
      const [x, y] = P(arms.at(-1)); fill(disc(g, x, y, 3), C.ink);
      tex(g, `n = ${n}`, 2, fig.h - 9, { size: 14, align: 'left', color: C.ink3 });
    },
  };
};
