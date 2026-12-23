// TEF Ignition: seven weeks as seven dominoes, each 1.5 times the size of the one before, about the most that a domino can topple
// (L. A. Whitehead, Am. J. Phys. 51, 1983). The slabs measure 1 : 4 : 9. The fall is computed: gravity, slabs that lean on the next, impacts that do not bounce.
import { C, PI, acos, arrow, atan2, clamp, cos, disc, ease, easeOut, exp, fade, fill, floor, font, line, max, min, mix, range, sin, sqrt, stroke, text } from '../draw.js';

const n = 7, r = 1.5, thick = 1 / 9, wide = 4 / 9, gap = .5, pitch = gap + thick * r, gravity = 88, rate = 120;
const size = range(n, i => r ** i), foot = range(n, i => pitch * (r ** i - 1) / (r - 1)), hit = Math.asin(gap), flush = acos(thick * r / pitch);

// The angle of a slab that leans on the next one, which stands at angle q: first with its top edge, then with its whole face against the other's foot
const lean = q => q < flush ? q + Math.asin(pitch * cos(q) - thick * r) : atan2(pitch - thick * r * cos(q), thick * r * sin(q));

// All angles after a push at slab k, frame by frame. One number moves the chain: the angle q of the slab in front.
function fall(k) {
  const state = (f, q) => { const a = new Float32Array(n); a[f] = q; for (let j = f - 1; j >= k; j--) a[j] = lean(a[j + 1]); return a; };
  const height = a => a.reduce((s, q, j) => s + size[j] ** 4 * gravity / 2 * (cos(q) + thick * sin(q)), 0);
  const inertia = (f, q) => { const e = 1e-3, a = state(f, q + e), b = state(f, q); return a.reduce((s, v, j) => s + size[j] ** 5 * (1 + thick * thick) / 3 * ((v - b[j]) / e) ** 2, 0); };
  let f = k, q = 0, energy = height(state(f, 0)) + size[k] ** 4 * gravity / 2 * (sqrt(1 + thick * thick) - 1) * 1.8; const frames = [], hits = [];
  while (frames.length < 1200) {
    const a = state(f, q); frames.push(a); if (q >= PI / 2) break;
    const speed = sqrt(max(1e-4, 2 * (energy - height(a)) / inertia(f, q))); q = min(q + speed / rate, f === n - 1 ? PI / 2 : hit);
    if (f < n - 1 && q >= hit) { const m = inertia(f, hit), v = sqrt(max(1e-4, 2 * (energy - height(state(f, hit))) / m)) * 1.25 * m / (m + size[f + 1] ** 5 * (1 + thick * thick) / 3); hits.push(frames.length / rate); f++; q = 0; energy = height(state(f, 0)) + inertia(f, 0) * v * v / 2; }
  }
  return { frames, hits, from: k, long: frames.length / rate };
}

export const options = { focus: 'Seven dominoes, each larger than the one before. Press Enter to push the first.' };

export default fig => {
  const yaw = .7, tilt = .15, wait = 1.5, rest = 3.6, back = 1.7, runs = []; let run = runs[0] = fall(0), clock = 0, u = 1, ox = 0, oy = 0, over = -1;
  const right = (x, z) => x * cos(yaw) + z * sin(yaw), up = (x, y, z) => y * cos(tilt) + (x * sin(yaw) - z * cos(yaw)) * sin(tilt), P = (x, y, z) => [ox + u * right(x, z), oy - u * up(x, y, z)];
  const phase = () => { const t = clock - wait; return t < 0 ? 0 : t < run.long + rest ? min(t, run.long) : run.long * (1 - ease((t - run.long - rest) / back)); };
  const push = k => { run = runs[k] ||= fall(k); clock = wait - .3; };
  const at = p => { let best = -1; for (let i = 0; i < n; i++) { const [x0] = P(foot[i] - thick * size[i], 0, -wide / 2 * size[i]), [x1, y] = P(foot[i], size[i], wide / 2 * size[i]); if (p.x > x0 - 6 && p.x < x1 + 6 && p.y > y - 8) best = best < 0 ? i : best; } return best; };
  return {
    still: wait + run.hits[3] + .16,
    layout(w, h) {
      const last = size[n - 1], x0 = right(-thick, -wide / 2), x1 = right(foot[n - 1] + last, wide / 2 * last), y1 = up(foot[n - 1], last, -wide / 2 * last), y0 = up(0, 0, wide / 2 * last) * .55;
      u = min((w - 28) / (x1 - x0), (h - 8) / (y1 - y0)); ox = 26 - u * x0 + max(0, (w - 28 - u * (x1 - x0)) / 2); oy = h - 4 + u * y0;
    },
    step(dt) { clock += dt; if (clock > wait + run.long + rest + back + .5) { clock = 0; run = runs[0]; } },
    hover: true,
    move(p) { over = at(p); fig.canvas.style.cursor = over >= 0 ? 'pointer' : 'default'; }, leave() { over = -1; },
    down(p) { const k = at(p); if (k >= 0) push(k); return false; },
    key(e) { if (e.key === 'Enter' || e.key === ' ') { push(0); e.preventDefault(); } },
    draw(g) {
      const t = phase(), falling = clock - wait < run.long + rest, i = min(floor(t * rate), run.frames.length - 1), a = run.frames[i], b = run.frames[min(i + 1, run.frames.length - 1)], angle = k => a[k] + (b[k] - a[k]) * clamp(t * rate - i);
      const since = clock - wait - run.long, jolt = falling && since > 0 ? u * .16 * exp(-7 * since) * cos(34 * since) : 0; g.translate(0, jolt);

      /* the construction: all slabs are one slab, enlarged about a point on the left */
      const O = -pitch / (r - 1), rays = [[0, 1, -wide / 2], [0, 0, wide / 2], [0, 0, -wide / 2]];
      g.beginPath(); for (const [x, y, z] of rays) { g.moveTo(...P(O, 0, 0)); const s = size[n - 1]; g.lineTo(...P(O + (x - O) * s, y * s, z * s)); } stroke(g, C.border, 1);
      for (let k = 0; k < n; k++) { // where each top edge goes
        const s = size[k], z = -wide / 2 * s, end = k === n - 1 ? PI / 2 : lean(PI / 2), arc = to => range(33, j => { const q = to * j / 32; return P(foot[k] + s * sin(q), s * cos(q), z); });
        line(g, arc(end)); stroke(g, C.border, 1); const q = angle(k); if (q > .02) { line(g, arc(q)); stroke(g, C.ink3, 1.1); }
      }

      /* the slabs, from the far end to the near one */
      for (let k = n - 1; k >= 0; k--) {
        const s = size[k], q = angle(k), c = cos(q), d = sin(q), x = foot[k], T = thick * s, H = s, Z = wide / 2 * s, V = (back, high, z) => P(x - back * c + high * d, back * d + high * c, z), lit = .5 * c + .82 * d;
        const face = (pts, tone) => { line(g, pts, true); fill(g, mix(C.bg, C.ink, tone)); stroke(g, C.bg, max(.6, u * s * .008)); };
        if (tilt > 0 && c * sin(tilt) > d * sin(yaw) * cos(tilt)) face([V(0, H, -Z), V(0, H, Z), V(T, H, Z), V(T, H, -Z)], .98);
        face([V(0, 0, Z), V(0, H, Z), V(T, H, Z), V(T, 0, Z)], .34);
        face([V(T, 0, -Z), V(T, 0, Z), V(T, H, Z), V(T, H, -Z)], .5 + .46 * lit + (over === k && q === 0 ? .1 : 0));
        // the number of the week, cut into the face
        const [mx, my] = V(T, H * .5, 0), [zx, zy] = [sin(yaw), cos(yaw) * sin(tilt)], [hx, hy] = [d * cos(yaw), -(c * cos(tilt) + d * sin(yaw) * sin(tilt))];
        g.save(); g.transform(zx, zy, -hx, -hy, mx, my); g.font = font(u * s * .5, 'title'); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = C.bg; g.fillText(String(k + 1), 0, u * s * .17); g.restore();
      }

      /* the push, and the thud of the last slab */
      const p = clock - wait; if (p < .25 && run.from < n) { const k = run.from, s = size[k], z = clamp((p + 1.1) / .8), [x, y] = P(foot[k] - thick * s, s * .86, 0), away = (1 - ease(z)) * 16 + clamp(p / .25) * 7, alpha = min(z * 1.6, 1 - clamp(p / .25)); g.globalAlpha = alpha; arrow(g, x - 24 - away, y, x - 2 - away, y, C.ink, 1.6, 8); g.globalAlpha = 1; }
      if (falling && since > 0 && since < 1.1) { const s = size[n - 1], v = easeOut(since / 1.1); for (let j = 0; j < 26; j++) { const f = j / 25, h = (j * .618) % 1, z = (j % 2 ? 1 : -1) * wide / 2 * s * (1 + .5 * v * (.4 + h)), [x, y] = P(foot[n - 1] + s * (.12 + .92 * f) + v * s * .05 * (f - .3), s * .05 * v * (1 - v) * 4 * h, z); disc(g, x, y, (1.2 + 1.3 * h) * (1 - v)); fill(g, fade(C.ink2, .8 * (1 - v))); } }

      /* how the energy grows */
      let done = -1; for (let k = run.from; k < n; k++) if (angle(k) > .04) done = k; const times = done < 0 ? 0 : (r ** 4) ** done, small = fig.w < 400;
      text(g, done < 0 ? '' : `×${times < 100 ? times.toFixed(times < 10 && times > 1 ? 1 : 0) : Math.round(times).toLocaleString('en')}`, 0, small ? 14 : 19, { size: small ? 24 : 34, face: 'title', align: 'left', color: C.ink });
      if (done >= 0) text(g, 'the energy of the first', 1, small ? 34 : 47, { size: small ? 12.5 : 14.5, align: 'left', color: C.ink3 });
    },
  };
};
