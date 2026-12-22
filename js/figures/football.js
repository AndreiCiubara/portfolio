// Football: the author on the pitch, as dots, and the ball: a truncated icosahedron. V − E + F = 60 − 90 + 32 = 2.
import { C, TAU, clamp, cross, disc, dot, ease, fade, fill, hypot, line, max, min, mix, sin, spin, sqrt, stroke, sub, tex, turn, unit } from '../draw.js';
import { tones } from '../halftone.js';

export default fig => {
  // icosahedron, then every corner cut off at a third of the edges
  const k = (1 + sqrt(5)) / 2, I = []; for (const a of [-1, 1]) for (const b of [-k, k]) I.push([0, a, b], [a, b, 0], [b, 0, a]);
  const near = (p, q) => Math.abs(hypot(...sub(p, q)) - 2) < 1e-6, faces = [], around = (mid, pts) => { const u = unit(sub(pts[0], mid)), w = cross(unit(mid), u); return pts.sort((a, b) => Math.atan2(dot(sub(a, mid), w), dot(sub(a, mid), u)) - Math.atan2(dot(sub(b, mid), w), dot(sub(b, mid), u))); }, third = (p, q) => p.map((v, i) => (2 * v + q[i]) / 3), mean = l => [0, 1, 2].map(i => l.reduce((s, p) => s + p[i], 0) / l.length);
  I.forEach(p => { const pts = I.filter(q => near(p, q)).map(q => third(p, q)); faces.push({ pts: around(mean(pts), pts), five: true }); });
  for (let a = 0; a < 12; a++) for (let b = a + 1; b < 12; b++) for (let c = b + 1; c < 12; c++) if (near(I[a], I[b]) && near(I[b], I[c]) && near(I[a], I[c])) { const T = [I[a], I[b], I[c]], pts = T.flatMap(p => T.filter(q => q !== p).map(q => third(p, q))); faces.push({ pts: around(mean(pts), pts), five: false }); }
  // edges split and pushed onto the sphere, so that the ball is round
  faces.forEach(f => { f.n = unit(mean(f.pts)); f.ring = f.pts.flatMap((p, i) => { const q = f.pts[(i + 1) % f.pts.length]; return [0, 1, 2, 3].map(j => unit(p.map((v, x) => v + (q[x] - v) * j / 4))); }); });
  let image, yaw = 0, pitch = .5, vy = .7, vp = .25, dots; tones('assets/photos/football.webp', 62).then(v => { image = v; fig.redraw(); });
  return {
    still: 1.4, step(dt) { if (!fig.pointer.down) { yaw += vy * dt; pitch += vp * dt; vy += (.7 - vy) * dt * .7; vp += (.25 - vp) * dt * .7; } },
    down(p) { this.x = p.x; this.y = p.y; fig.canvas.classList.add('dragging'); }, up() { fig.canvas.classList.remove('dragging'); }, move(p) { if (!p.down) return; const s = fig.w * .27, dx = (p.x - this.x) / s, dy = (p.y - this.y) / s; yaw += dx; pitch -= dy; vy = clamp(dx * 22, -9, 9); vp = clamp(-dy * 22, -9, 9); this.x = p.x; this.y = p.y; },
    draw(g, t) {
      const w = fig.w, h = fig.h, R = w * .265, cx = w - R - 3, cy = h - R - 4, a = spin(yaw, 0), b = spin(0, pitch), P = p => { const q = turn(b, turn(a, p)); return [cx + R * q[0], cy - R * q[1], q[2]]; };
      if (image) { const s = h / image.rows; g.beginPath(); for (let j = 0; j < image.rows; j++) for (let i = 0; i < image.cols; i++) { const n = j * image.cols + i, m = image.mask[n]; if (m < .35) continue; const v = C.dark ? image.light[n] : 1 - image.light[n] * .9, r = s * .7 * sqrt(clamp(v * .95 + .05)) * m, x = (i + (j % 2 ? 1 : .5)) * s, y = (j + .5) * s; if (r < .14 || hypot(x - cx, y - cy) < R + 5) continue; g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } fill(g, C.ink2); }
      disc(g, cx, cy, R); fill(g, C.dark ? '#d9d9d9' : '#ffffff');
      for (const f of faces) { const z = turn(b, turn(a, f.n))[2]; if (z < -.35) continue; const pts = f.ring.map(P).filter(p => p[2] > -.02); if (pts.length < 3) continue; line(g, pts, true); if (f.five) fill(g, C.dark ? '#1b1b1b' : '#262626'); stroke(g, C.dark ? '#5a5a5a' : '#6f6f6f', .9); }
      const shade = g.createRadialGradient(cx - R * .4, cy - R * .45, R * .1, cx, cy, R * 1.02); shade.addColorStop(0, 'rgba(255,255,255,.16)'); shade.addColorStop(.5, 'rgba(0,0,0,0)'); shade.addColorStop(1, `rgba(0,0,0,${C.dark ? .5 : .26})`); disc(g, cx, cy, R); g.fillStyle = shade; g.fill(); disc(g, cx, cy, R); stroke(g, C.dark ? '#8a8a8a' : C.ink2, 1);
      g.beginPath(); g.moveTo(0, h - .5); g.lineTo(w, h - .5); stroke(g, C.edge, 1);
    },
  };
};
