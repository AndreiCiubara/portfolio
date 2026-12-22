// About: Paul Morphy's mate in two, solved here by brute force, with the whole search drawn as a radial tree.
import { C, TAU, atan2, clamp, cos, disc, ease, easeOut, fade, fill, font, hypot, lerp, line, max, min, mix, seg, sin, stroke, text } from '../draw.js';
import { board, mateInTwo, piece, play, read } from '../chess.js';

export default fig => {
  const start = read('kbK5/pp6/1P6/8/8/8/8/R7'), tree = mateInTwo(start);
  const winner = tree.findIndex(n => n.works), refute = n => n.replies.findIndex(r => !r.mate);
  // The search tries the moves in this order and finds the right one last
  const order = [...tree.keys()].filter(i => i !== winner); order.push(winner);
  const each = .5, hunt = order.length * each, perLine = 5.2;
  const LOW = .74; tree.forEach(n => { n.far = n.replies.some(r => r.mate); });
  let S, R, cx, cy, wide, leaves = [], focus = null, since = 0, clock = 0;

  // Angles: every reply gets the same slice, first moves with a little air between them
  const total = tree.reduce((s, n) => s + max(n.replies.length, 1.6) + 1.3, 0); let at = -.25 * total;
  tree.forEach(n => { const w = max(n.replies.length, 1.6); n.a0 = at / total * TAU; n.a1 = (at + w) / total * TAU; n.a = (n.a0 + n.a1) / 2; n.replies.forEach((r, k) => { r.a = lerp(n.a0, n.a1, (k + .5) / n.replies.length); }); at += w + 1.3; });

  const P = (a, r) => [cx + r * cos(a), cy + r * sin(a)];
  const branch = (g, a, r0, b, r1) => { const [x0, y0] = P(a, r0), [x1, y1] = P(b, r1), m = (r0 + r1) / 2, [u0, v0] = P(a, m), [u1, v1] = P(b, m); g.moveTo(x0, y0); g.bezierCurveTo(u0, v0, u1, v1, x1, y1); };

  function moment() {
    if (focus) { const n = tree[focus.i], k = focus.k ?? (n.works ? 0 : refute(n)); return { i: focus.i, k, s: since, found: true, pinned: true }; }
    if (clock < hunt) { const j = Math.floor(clock / each), i = order[j]; return { i, k: -1, s: clock - j * each, hunting: true }; }
    const n = tree[winner], u = clock - hunt, k = [0, 6, 3, 1, 5, 2, 4].filter(v => v < n.replies.length)[Math.floor(u / perLine) % n.replies.length];
    return { i: winner, k, s: u % perLine, found: true };
  }

  return {
    still: hunt + 3.6,
    layout(w, h) {
      wide = w > h; S = wide ? min(h - 36, w * .45) : min(w, h * .47); S = Math.floor(S / 8) * 8;
      // The refuted rays are short, so the centre sits off the middle and the tree can be larger
      const x = wide ? S + 14 : 0, y = wide ? 0 : S + 34, W = w - x, H = h - y, g = fig.g; g.font = font(12.5, 'serif', '700');
      const reach = tree.map(n => [cos(n.a), sin(n.a), n.far ? 1 : LOW, 12 + g.measureText(n.text + '!').width]), side = (r, k, s) => max(...reach.map(e => s * e[k] * (e[2] * r + e[3])));
      R = 40; while (side(R + 1, 0, 1) + side(R + 1, 0, -1) < W - 4 && side(R + 1, 1, 1) + side(R + 1, 1, -1) < H - 6) R++;
      cx = x + (W - side(R, 0, 1) + side(R, 0, -1)) / 2; cy = y + (H - side(R, 1, 1) + side(R, 1, -1)) / 2;
    },
    step(dt) { clock += dt; since += dt; if (clock > hunt + perLine * 7) clock = 0; },
    move(p) {
      const d = hypot(p.x - cx, p.y - cy); if (d > R + 34 || d < R * .16) { if (focus) { focus = null; clock = max(clock, hunt); } return; }
      const a = atan2(p.y - cy, p.x - cx), gap = b => { const v = Math.abs(a - b) % TAU; return min(v, TAU - v); };
      let i = 0; tree.forEach((n, j) => { const g = max(0, gap(n.a) - (n.a1 - n.a0) / 2), h = max(0, gap(tree[i].a) - (tree[i].a1 - tree[i].a0) / 2); if (g < h || (g === h && gap(n.a) < gap(tree[i].a))) i = j; });
      let k = null; if (d > R * .5) { k = 0; tree[i].replies.forEach((r, j) => { if (gap(r.a) < gap(tree[i].replies[k].a)) k = j; }); }
      if (!focus || focus.i !== i || focus.k !== k) { since = focus && focus.i === i ? .9 : 0; focus = { i, k }; }
    },
    leave() { focus = null; clock = max(clock, hunt); },
    draw(g) {
      const now = moment(), n = tree[now.i], r1 = R * .4, r2 = R * LOW, soft = mix(C.bg, C.ink3, .62);

      /* the tree */
      const grown = i => focus || clock >= hunt ? 1 : clamp((clock - order.indexOf(i) * each) / each);
      for (let i = 0; i < tree.length; i++) {
        const m = tree[i], u = grown(i); if (!u) continue;
        const on = i === now.i, color = on ? C.ink : m.works ? C.ink2 : soft, wide = on ? 1.25 : .8, a = easeOut(u * 2), b = easeOut(u * 2 - .7);
        g.beginPath(); branch(g, m.a, R * .05, m.a, lerp(R * .05, r1, a)); stroke(g, color, wide);
        if (b > 0) {
          g.beginPath(); m.replies.forEach((r, k) => { if (!(on && k === now.k)) branch(g, m.a, r1, lerp(m.a, r.a, b), lerp(r1, r2, b)); }); stroke(g, fade(on || m.works ? C.ink2 : C.ink3, on ? .75 : .55), on ? .9 : .6);
          g.beginPath(); m.replies.forEach((r, k) => { if (r.mate && !(on && k === now.k)) { const [x, y] = P(r.a, r2), [X, Y] = P(r.a, lerp(r2, R, b)); g.moveTo(x, y); g.lineTo(X, Y); } }); stroke(g, fade(m.works ? C.ink : C.ink3, m.works ? .8 : .45), m.works ? .9 : .6);
          m.replies.forEach(r => { if (r.mate) { const [x, y] = P(r.a, lerp(r2, R, b)); fill(disc(g, x, y, m.works ? 2.1 : 1.1), m.works ? C.ink : fade(C.ink3, .7)); } else { const [x, y] = P(r.a, r2), q = on ? 2.7 : 2; g.beginPath(); g.moveTo(x - q, y - q); g.lineTo(x + q, y + q); g.moveTo(x + q, y - q); g.lineTo(x - q, y + q); stroke(g, on ? C.ink : C.ink3, on ? 1.2 : .8); } });
        }
        const [x, y] = P(m.a, lerp(R * .05, r1, a)); fill(disc(g, x, y, on ? 3 : m.works ? 2.6 : 1.7), color);
        // the name of the move, set along its ray
        const flip = cos(m.a) < -.001, [lx, ly] = P(m.a, (m.far ? R : r2) + 9); g.save(); g.translate(lx, ly); g.rotate(flip ? m.a + Math.PI : m.a); text(g, m.text + (m.works ? '!' : ''), 0, 0, { size: on || m.works ? 13.5 : 12, align: flip ? 'right' : 'left', color: on || m.works ? C.ink : fade(C.ink3, .95 * u), style: m.works ? '700' : '' }); g.restore();
      }
      if (now.k >= 0) { const r = n.replies[now.k], u = ease((now.s - .9) / .7), v = ease((now.s - 2.1) / .7); if (r) { g.beginPath(); if (u > 0) branch(g, n.a, r1, lerp(n.a, r.a, u), lerp(r1, r2, u)); stroke(g, C.ink, 1.9); if (r.mate && v > 0) { line(g, [P(r.a, r2), P(r.a, lerp(r2, R, v))]); stroke(g, C.ink, 1.9); fill(disc(g, ...P(r.a, lerp(r2, R, v)), 3.4), C.ink); } if (u > .9) fill(disc(g, ...P(r.a, r2), r.mate ? 2.4 : 0), C.ink); } }
      fill(disc(g, cx, cy, 3.4), C.ink);

      /* the board and the line being played */
      const s = S / 8, at = q => [(q % 8 + .5) * s, ((q >> 3) + .5) * s]; g.save(); g.translate(.5, .5); board(g, 0, 0, S, C.edge, C.ink3);
      const reply = now.k >= 0 ? n.replies[now.k] : null, moves = [n.move]; if (reply && !now.hunting) { moves.push(reply.move); if (reply.mate) moves.push(reply.mate); }
      const times = now.hunting ? [.04] : [.15, 1.0, 2.2], slide = now.hunting ? .26 : .6; let b = start, moving = null;
      moves.forEach((m, j) => { const u = (now.s - times[j]) / slide; if (u >= 1) b = play(b, m); else if (u > 0 && !moving) moving = { m, u: ease(u) }; });
      const back = now.hunting ? ease((now.s - .38) / .12) : now.pinned ? 0 : ease((now.s - perLine + .5) / .45);
      const last = moves.filter((m, j) => now.s > times[j]).at(-1); if (last) for (const q of [last.from, last.to]) { const [x, y] = at(q); g.fillStyle = fade(C.ink3, .22 * (1 - back)); g.fillRect(x - s / 2, y - s / 2, s, s); }
      const show = (B, alpha) => { g.globalAlpha = alpha; for (let q = 0; q < 64; q++) if (B[q] && !(moving && (q === moving.m.from || q === moving.m.to))) piece(g, B[q], ...at(q), s); if (moving) { const [x0, y0] = at(moving.m.from), [x1, y1] = at(moving.m.to); if (B[moving.m.to]) { g.globalAlpha = alpha * (1 - moving.u); piece(g, B[moving.m.to], x1, y1, s); g.globalAlpha = alpha; } piece(g, B[moving.m.from], lerp(x0, x1, moving.u), lerp(y0, y1, moving.u), s); } g.globalAlpha = 1; };
      if (back > 0) { show(b, 1 - back); moving = null; show(start, back); } else show(b, 1);
      g.restore();

      /* the line in notation */
      const y = S + 21; let x = 0; const word = (t, style, color) => { text(g, t, x, y, { size: 16.5, align: 'left', style, color }); x += g.measureText(t).width; };
      word('1. ', '', C.ink3); word(n.text + (now.hunting ? '?' : n.works ? '!' : '?'), '700', C.ink);
      if (reply && now.s > times[1]) { word('  ' + reply.text, '', C.ink); if (!reply.mate) word('  and there is no mate', 'italic', C.ink3); }
      if (reply?.mate && now.s > times[2]) { word('  2. ', '', C.ink3); word(reply.end, '700', C.ink); }
    },
  };
};
