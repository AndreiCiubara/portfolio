// Operations Research Lab: a linear program in three variables. All corners are found by brute force, then the simplex method climbs.
import { C, arrow, clamp, cross, dot, disc, ease, fade, fill, lerp, line, range, rng, seg, spin, stroke, tex, text, turn, unit, sub } from '../draw.js';

export default fig => {
  let seed = 3, V, E, F, path, c, t0 = 0, yaw = .5, speed = .22, pitch = -.32, R, cx, cy;
  function build() {
    const r = rng(seed++), planes = [], m = 17; for (let i = 0; i < m; i++) { const y = 1 - 2 * (i + .5) / m, a = i * 2.39996 + r() * .5, q = Math.sqrt(1 - y * y); planes.push({ n: unit([q * Math.cos(a) + .15 * r.normal(), y + .1 * r.normal(), q * Math.sin(a) + .15 * r.normal()]), d: .82 + .16 * r() }); }
    V = []; for (let i = 0; i < m; i++) for (let j = i + 1; j < m; j++) for (let k = j + 1; k < m; k++) { const A = planes[i], B = planes[j], D = planes[k], q = cross(B.n, D.n), det = dot(A.n, q); if (Math.abs(det) < 1e-6) continue; const u = cross(D.n, A.n), w = cross(A.n, B.n), p = [0, 1, 2].map(x => (A.d * q[x] + B.d * u[x] + D.d * w[x]) / det); if (planes.every(P => dot(P.n, p) < P.d + 1e-7)) V.push({ p, on: [i, j, k] }); }
    E = []; V.forEach((a, i) => V.forEach((b, j) => { if (j > i) { const both = a.on.filter(x => b.on.includes(x)); if (both.length === 2) E.push({ a: i, b: j, f: both }); } }));
    F = planes.map((P, i) => { const ids = V.map((_, k) => k).filter(k => V[k].on.includes(i)); if (ids.length < 3) return null; const mid = [0, 1, 2].map(x => ids.reduce((s, k) => s + V[k].p[x], 0) / ids.length), u = unit(sub(V[ids[0]].p, mid)), w = cross(P.n, u); return { n: P.n, ids: ids.sort((a, b) => Math.atan2(dot(sub(V[a].p, mid), w), dot(sub(V[a].p, mid), u)) - Math.atan2(dot(sub(V[b].p, mid), w), dot(sub(V[b].p, mid), u))) }; });
    c = unit([.35, 1, .2]); const value = i => dot(c, V[i].p); let at = V.map((_, i) => i).sort((a, b) => value(a) - value(b))[0]; path = [at];
    // among the neighbours that improve, take the smallest gain: a longer walk, but always uphill
    for (;;) { const up = E.filter(e => e.a === at || e.b === at).map(e => e.a === at ? e.b : e.a).filter(k => value(k) > value(at) + 1e-9).sort((a, b) => value(a) - value(b)); if (!up.length) break; at = up[Math.floor(up.length / 3)]; path.push(at); }
    if (path.length < 6 || path.length > 11) build();
  }
  build(); const each = .95;
  return {
    still: 7.5, layout(w, h) { R = Math.min(h * .4, w * .29); cx = w < 480 ? w * .32 : w * .36; cy = h * .53; },
    step(dt, t) { if (!fig.pointer.down) { yaw += speed * dt; speed += (.22 - speed) * dt; pitch += (-.32 - pitch) * dt * .6; } if (t - t0 > path.length * each + 4) { t0 = t; build(); } },
    down(p) { this.x = p.x; this.y = p.y; fig.canvas.classList.add('dragging'); }, up() { fig.canvas.classList.remove('dragging'); },
    move(p) { if (!p.down) return; const d = (p.x - this.x) / R; yaw += d; speed = clamp(d * 20, -5, 5); pitch = clamp(pitch - (p.y - this.y) / R, -1.4, 1.4); this.x = p.x; this.y = p.y; },
    key(e) { const d = { ArrowLeft: -.15, ArrowRight: .15 }[e.key]; if (!d) return false; yaw += d; },
    draw(g, t) {
      const s = t - t0, m = spin(yaw, pitch), P = p => { const q = turn(m, p), f = 1 / (1 - q[2] * .16); return [cx + R * q[0] * f, cy - R * q[1] * f, q[2]]; }, at = V.map(v => P(v.p)), out = clamp((s - path.length * each - 3.4) / .5), into = ease(s / .6); g.globalAlpha = Math.min(into, 1 - out);
      const facing = F.map(f => f && turn(m, f.n)[2] > .02), L = unit([-.5, .8, .5]);
      F.forEach((f, i) => { if (f && facing[i]) { line(g, f.ids.map(k => at[k]), true); fill(g, fade(C.ink3, .06 + .2 * clamp(C.dark ? .5 + .5 * dot(turn(m, f.n), L) : .5 - .5 * dot(turn(m, f.n), L)))); } });
      g.beginPath(); E.forEach(e => { if (!facing[e.f[0]] && !facing[e.f[1]]) { g.moveTo(at[e.a][0], at[e.a][1]); g.lineTo(at[e.b][0], at[e.b][1]); } }); stroke(g, fade(C.ink3, .7), .8, [3, 4]);
      g.beginPath(); E.forEach(e => { if (facing[e.f[0]] || facing[e.f[1]]) { g.moveTo(at[e.a][0], at[e.a][1]); g.lineTo(at[e.b][0], at[e.b][1]); } }); stroke(g, C.ink2, 1.1);
      const u = clamp((s - .8) / each, 0, path.length - 1), i = Math.floor(u), v = ease(u - i), a = at[path[i]], b = at[path[Math.min(i + 1, path.length - 1)]], x = lerp(a[0], b[0], v), y = lerp(a[1], b[1], v);
      line(g, [...path.slice(0, i + 1).map(k => at[k]), [x, y]]); stroke(g, C.ink, 2.6); path.slice(0, i + 1).forEach(k => fill(disc(g, at[k][0], at[k][1], 2.8), C.ink)); disc(g, x, y, 5.2); fill(g, fig.ground); disc(g, x, y, 5.2); stroke(g, C.ink, 2);
      const end = u >= path.length - 1; if (end) { const q = (t * .7) % 1; disc(g, x, y, 5 + 16 * q); stroke(g, fade(C.ink, 1 - q), 1.2); }
      // the objective: a direction in space, and its value at every corner of the walk
      const o = P([0, 0, 0]), tip = P(c.map(k => k * .62)); fill(disc(g, o[0], o[1], 2), C.ink3); arrow(g, o[0], o[1], tip[0], tip[1], C.ink3, 1.3, 8); tex(g, 'c', tip[0] + 11, tip[1] - 3, { size: 17, color: C.ink2, halo: fig.ground });
      const x0 = fig.w * .68, x1 = fig.w - 26, y0 = fig.h - 50, y1 = 74, value = k => dot(c, V[k].p), lo = value(path[0]), hi = value(path.at(-1)), X = k => lerp(x0, x1, k / (path.length - 1)), Y = z => lerp(y0, y1, (z - lo) / (hi - lo));
      if (x1 - x0 > 70) { tex(g, '"max "c^{⊤}x', x0, 26, { size: 17, align: 'left', color: C.ink }); tex(g, '"s.t. "Ax ≤ b', x0, 48, { size: 17, align: 'left', color: C.ink2 }); seg(g, x0 - 8, y0 + 8, x1 + 4, y0 + 8); stroke(g, C.edge, 1); const pts = path.map((k, j) => [X(j), Y(value(k))]); line(g, pts); stroke(g, fade(C.ink3, .35), 1); const w = lerp(value(path[i]), value(path[Math.min(i + 1, path.length - 1)]), v); line(g, [...pts.slice(0, i + 1), [X(i + v * (end ? 0 : 1)), Y(w)]]); stroke(g, C.ink, 1.8); pts.slice(0, i + 1).forEach(p => fill(disc(g, ...p, 2.4), C.ink)); path.forEach((_, j) => { text(g, String(j), X(j), y0 + 20, { size: 12, color: j <= u ? C.ink2 : C.ink3 }); }); text(g, 'pivots', (x0 + x1) / 2, y0 + 33, { size: 13, style: 'italic', color: C.ink3 }); }
      g.globalAlpha = 1;
    },
  };
};
