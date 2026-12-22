// High school: the rhombicuboctahedron Leonardo drew for Luca Pacioli, with hollow faces, hanging from a cord.
import { C, clamp, cross, dot, line, mix, range, seg, spin, stroke, sub, turn, unit, fill, disc } from '../draw.js';

export default fig => {
  const k = 1 + Math.SQRT2, V = [];
  for (const p of [[1, 1, k], [1, k, 1], [k, 1, 1]]) for (let s = 0; s < 8; s++) V.push(p.map((v, i) => s >> i & 1 ? -v : v).map(v => v / Math.hypot(1, 1, k)));
  // Faces: 6 + 12 squares and 8 triangles, found from their outward directions
  const normals = []; for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) normals.push(unit([x, y, z]));
  const quads = [], deep = .85, ring = .66;
  for (const n of normals) {
    const top = Math.max(...V.map(v => dot(v, n))), face = V.filter(v => dot(v, n) > top - 1e-6), mid = [0, 1, 2].map(i => face.reduce((s, v) => s + v[i], 0) / face.length);
    const u = unit(sub(face[0], mid)), w = cross(n, u); face.sort((a, b) => Math.atan2(dot(sub(a, mid), w), dot(sub(a, mid), u)) - Math.atan2(dot(sub(b, mid), w), dot(sub(b, mid), u)));
    const hole = face.map(v => v.map((c, i) => mid[i] + (c - mid[i]) * (face.length === 3 ? .5 : ring)));
    face.forEach((a, i) => { const b = face[(i + 1) % face.length], c = hole[(i + 1) % face.length], d = hole[i], back = p => p.map(v => v * deep);
      quads.push({ p: [a, b, c, d], n }, { p: [back(b), back(a), back(d), back(c)], n: n.map(v => -v) });
      const m = unit(sub(mid, d.map((v, j) => (v + c[j]) / 2))); quads.push({ p: [d, c, back(c), back(d)], n: m }); });
  }
  let yaw = .4, speed = .32, pitch = -.2, R, cx, cy; const light = unit([-.55, .75, .62]);
  return {
    still: 1.2,
    layout(w, h) { R = Math.min(w, h) * .415; cx = w / 2; cy = h - R - 6; },
    step(dt) { if (!fig.pointer.down) { yaw += speed * dt; speed += (.32 - speed) * dt * .8; pitch += (-.2 - pitch) * dt; } },
    down(p) { this.x = p.x; this.y = p.y; fig.canvas.classList.add('dragging'); }, up() { fig.canvas.classList.remove('dragging'); },
    move(p) { if (!p.down) return; const d = (p.x - this.x) / R; yaw += d; speed = clamp(speed * .6 + d * 24, -7, 7); pitch = clamp(pitch - (p.y - this.y) / R * .7, -1, .7); this.x = p.x; this.y = p.y; },
    key(e) { const d = { ArrowLeft: -.2, ArrowRight: .2 }[e.key]; if (!d) return false; yaw += d; },
    draw(g) {
      const m = spin(yaw, pitch), P = p => { const q = turn(m, p), f = 1 / (1 - q[2] * .12); return [cx + R * q[0] * f, cy - R * q[1] * f, q[2]]; };
      const top = V.filter(v => v[1] > .8).map(P), knot = [cx, cy - R * 1.17]; seg(g, cx, 0, ...knot); stroke(g, C.ink3, 1.2);
      const ordered = quads.map(q => { const p = q.p.map(P); return { p, z: (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4, s: dot(turn(m, q.n), light), f: turn(m, q.n)[2] }; }).sort((a, b) => a.z - b.z);
      const cords = z => top.forEach(t => { if ((t[2] > 0) === z) { seg(g, ...knot, t[0], t[1]); stroke(g, C.ink3, .9); } }); cords(false);
      for (const q of ordered) { if (q.f < -.02) continue; const tone = clamp(.5 + .5 * q.s); line(g, q.p, true); fill(g, C.dark ? mix('#1b1b1b', '#8f8f8f', tone ** 2.1) : mix('#8a8a8a', '#ffffff', tone ** .9)); stroke(g, C.dark ? mix('#6f6f6f', '#ececec', clamp(q.z + .5)) : mix('#8a8a8a', '#1f1f1f', clamp(q.z + .5)), .9); }
      cords(true); fill(disc(g, ...knot, 2.4), C.ink2);
    },
  };
};
