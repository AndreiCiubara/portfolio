// portfolio-lab: five strategies on twelve US industries, out of sample from 1959 to 2017. In front the efficient frontier of the month,
// behind it all the months before; beside it the correlations and the weights; below the growth of one dollar. One clock moves everything.
import { mount, motion } from '../figure.js';
import { table } from '../data.js';
import { C, TAU, abs, acos, box, clamp, cos, disc, exp, fade, fill, floor, hypot, lerp, line, log, max, min, range, rng, round, seg, sign, sin, sqrt, stroke, text } from '../draw.js';

const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const money = v => v >= 9.95 ? `$${round(v)}` : `$${v.toFixed(2)}`, percent = (v, d = 0) => `${v < 0 ? '−' : ''}${abs(100 * v).toFixed(d)}%`;

export default async function (host) {
  const D = await table(new URL('../../assets/data/portfolio.bin.gz', import.meta.url)), { months, every, strategies, stats } = D;
  const industries = D.industries.map(n => { const s = n.replace('Consumer ', '').replace('Business e', 'E'); return s[0].toUpperCase() + s.slice(1); }), N = industries.length, S = 5, [, K, Q] = D.frontier.shape, first = +D.start.slice(0, 4);
  // The value of a series at a time between two entries
  const at = (a, i, t) => { const n = a.shape.at(-1), k = clamp(floor(t), 0, n - 1), u = i * n + k; return k + 1 < n ? lerp(a[u], a[u + 1], t - k) : a[u]; };
  const pairOf = (i, j) => i < j ? i * (2 * N - i - 1) / 2 + j - i - 1 : j * (2 * N - j - 1) / 2 + i - j - 1, rho = (i, j, t) => i === j ? 1 : at(D.corr, pairOf(i, j), t);
  const covariance = t => { const sd = range(N, i => at(D.vol, i, t)); return range(N, i => range(N, j => sd[i] * sd[j] * rho(i, j, t))); };
  // Risk and return that each strategy's weights had on the estimates of the month
  const place = range(S, () => [new Float32Array(months), new Float32Array(months)]);
  for (let t = 0; t < months; t++) { const V = covariance(t); for (let s = 0; s < S; s++) { let v = 0, r = 0; for (let i = 0; i < N; i++) { const w = D.weights[(s * N + i) * months + t]; r += w * D.mean[i * months + t]; for (let j = 0; j < N; j++) v += w * D.weights[(s * N + j) * months + t] * V[i][j]; } place[s][0][t] = sqrt(v); place[s][1][t] = r; } }
  // Industries that move together stand together: the order of the second eigenvector of the average correlations
  const average = range(N, i => range(N, j => { let sum = 0; for (let t = 0; t < months; t += 12) sum += rho(i, j, t); return sum; })), degree = average.map(r => r.reduce((a, b) => a + b));
  let v = range(N, i => sqrt(i + 1) - 2.5); for (let k = 0; k < 400; k++) { const m = v.reduce((a, x, i) => a + x * degree[i], 0) / degree.reduce((a, b) => a + b); v = v.map(x => x - m); v = v.map((x, i) => .5 * x + .5 * average[i].reduce((a, c, j) => a + c * v[j], 0) / degree[i]); const n = hypot(...v); v = v.map(x => x / n); }
  const order = range(N).sort((a, b) => v[a] - v[b]);

  host.insertAdjacentHTML('beforeend', `<div class="stage"></div><div class="paper"><div><p class="name"><b></b><span>estimated on the ten years before</span></p><div class="matrix"></div></div></div><div class="score"></div>
    <div class="strip ledger" role="group" aria-label="Strategies">${strategies.map((n, s) => `<button type="button" aria-pressed="false" style="--c:var(${s < S ? `--c${s + 1}` : '--ink-3'})"${s < S ? '' : ' disabled'}><b>${n}</b><span>$1 became ${money(stats[s][4])}</span><span>Sharpe ratio ${stats[s][2].toFixed(2)}</span><span>worst fall ${percent(stats[s][3])}</span></button>`).join('')}</div>`);
  const $ = q => host.querySelector(q), title = $('.name b'), buttons = [...host.querySelectorAll('.ledger button')];

  /* What is on show: the time in months, the strategy, and whatever the pointer rests on */
  let T = motion.still ? months - 1 : 0, rest = 0, back = false, intro = true, chosen = 1, held = false, scrub = null, pair = null, probe = null, shown = '';
  const now = () => scrub ?? T, colour = s => [C.c1, C.c2, C.c3, C.c4, C.c5, C.ink3][s], blend = Float32Array.from({ length: N * months }, (_, k) => D.weights[chosen * N * months + k]);
  const choose = s => { chosen = s; buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === s)); figures.forEach(f => f.redraw()); };
  const refresh = () => { const t = round(now()), m = t + (+D.start.slice(5) - 1), label = `${names[m % 12]} ${first + floor(m / 12)}`; if (label !== shown) title.textContent = shown = label; };
  $('.ledger').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { held = true; choose(buttons.indexOf(b)); } });
  const figures = [];

  /* ---- the frontier of the month, and those before it receding into the distance ---- */

  const v0 = .06, v1 = .335, wide = 30, calm = a => a.map((_, t) => { let sum = 0, n = 0; for (let k = max(0, t - wide); k <= min(months - 1, t + wide); k++) { sum += a[k]; n++; } return sum / n; });
  const edge = (pick, first) => calm(range(months, t => { let m = first; for (let k = max(0, t - wide); k <= min(months - 1, t + wide); k += 3) for (let i = 0; i < N; i++) m = pick(m, D.mean[i * months + k]); return m; })), low = Float32Array.from(edge(min, 0), v => v - .012), high = Float32Array.from(edge(max, .1), v => v + .012);
  // Random long-only portfolios fill the region under the frontier; half of them hold only a few industries
  const cloud = 1300, mixes = new Float32Array(cloud * N), draw = rng(12); for (let c = 0; c < cloud; c++) { let sum = 0; const sharp = 1.2 + 5 * draw(); for (let i = 0; i < N; i++) sum += mixes[c * N + i] = (-log(1 - draw())) ** sharp; for (let i = 0; i < N; i++) mixes[c * N + i] /= sum; }
  figures.push(mount($('.stage'), fig => {
    let l, r, t, b, small, eye = [0, 0], labels;
    let r0, r1, cast; const X = v => lerp(l, r, (v - v0) / (v1 - v0)), Y = v => lerp(b, t, (v - r0) / (r1 - r0)), far = lag => 1 / (1 + lag / 210);
    const recede = (x, y, s) => [eye[0] + (x - eye[0]) * s, eye[1] + (y - eye[1]) * s];
    const curve = q => range(K, k => [X(at(D.frontier, k, q)), Y(at(D.frontier, K + k, q))]);
    // Every label takes the clearest place around its point, and leaves it only for one that is much better
    const ways = [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [-1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => (b ? [1, 1.7, 2.5] : [1]).map(k => [a, b * k]));
    function settle(g, dots, big, front) {
      const first = !labels; labels ??= dots.map((_, i) => { g.font = `${small ? 11 : 12}px "CMU Serif"`; return { w: g.measureText(industries[i]).width, x: 0, y: -13, a: 1, way: -1 }; });
      const offset = (i, [a, b]) => [a * (labels[i].w / 2 + (b ? 4 : 9)), b * (a ? 11 : 14)], hits = (x, y, w, h, px, py, r) => max(0, w / 2 + r - abs(px - x)) * max(0, h / 2 + r - abs(py - y));
      const cost = (i, way, k) => {
        const q = labels[i], [ox, oy] = offset(i, way), x = dots[i][0] + ox, y = dots[i][1] + oy; let c = 26 * hypot(way[0], way[1] * 1.3) + (way[0] < 0 ? 8 : 0) + (x - q.w / 2 < l + 2 || x + q.w / 2 > r + 12 || y > b - 8 ? 900 : 0);
        labels.forEach((o, j) => { if (j === i || o.way < 0) return; const [u, v] = offset(j, ways[o.way]); c += 3 * max(0, (q.w + o.w) / 2 + 4 - abs(dots[j][0] + u - x)) * max(0, 14 - abs(dots[j][1] + v - y)); });
        dots.forEach(([px, py], j) => { if (j !== i) c += 2.5 * hits(x, y, q.w, 11, px, py, 4); }); for (const [px, py] of big) c += 2.5 * hits(x, y, q.w, 11, px, py, 7); for (const [px, py] of front) c += .35 * hits(x, y, q.w, 11, px, py, 2);
        return k === q.way ? c * .7 - 12 : c;
      };
      for (let round = first || motion.still ? 4 : 1; round--;) labels.forEach((q, i) => { let best = Infinity; ways.forEach((way, k) => { const c = cost(i, way, k); if (c < best) { best = c; q.next = k; } }); q.way = q.next; });
      labels.forEach((q, i) => { const [x, y] = offset(i, ways[q.way]), k = first || motion.still ? 1 : .16; q.x += (x - q.x) * k; q.y += (y - q.y) * k; });
      labels.forEach((q, i) => { // a name that is in the way of another waits until there is room
        const x = dots[i][0] + q.x, y = dots[i][1] + q.y, shut = labels.some((o, j) => j < i && o.a > .2 && abs(dots[j][0] + o.x - x) < (q.w + o.w) / 2 + 4 && abs(dots[j][1] + o.y - y) < 12) || big.some(([u, v]) => abs(u - x) < q.w / 2 + 7 && abs(v - y) < 11);
        q.a = first || motion.still ? 1 : clamp(q.a + (shut ? -.2 : .07));
      });
    }
    return {
      still: 1,
      layout(w, h) { small = w < 520; l = small ? 38 : 58; r = w - (small ? 14 : 24); b = h - (small ? 34 : 40); t = h * (small ? .42 : .4); eye = [r - w * .07, h * .1]; labels = null; cast = Float32Array.from({ length: 2 * N }); },
      step(dt) {
        if (scrub === null && pair === null && probe === null) { if (back) { T = max(0, T - dt * (60 + 3 * min(T, months - T))); if (!T) back = false; } else if (T < months - 1) T = min(months - 1, T + dt * (intro ? 105 : 17)); else if ((rest += dt) > 6) { rest = 0; back = true; intro = false; if (!held) choose((chosen + 1) % S); } }
        const inside = fig.pointer.inside, ex = r - fig.w * (.07 + (inside ? .1 * (.5 - fig.pointer.x / fig.w) : .04 * sin(fig.t * .23))), ey = fig.h * (.1 + (inside ? .08 * (fig.pointer.y / fig.h - .5) : .02 * cos(fig.t * .31))), k = 1 - exp(-dt * 2.2); eye = [lerp(eye[0], ex, k), lerp(eye[1], ey, k)];
        const goal = chosen * N * months, m = 1 - exp(-dt * 7); if (abs(blend[0] - D.weights[goal]) + abs(blend[months * 7 - 1] - D.weights[goal + months * 7 - 1]) + abs(blend[months * 11 + 300] - D.weights[goal + months * 11 + 300]) > 1e-4 || fig.morphing !== chosen) { let change = 0; for (let i = 0; i < blend.length; i++) { const d = D.weights[goal + i] - blend[i]; change = max(change, abs(d)); blend[i] += d * m; } if (change < .002) { blend.set(D.weights.subarray(goal, goal + blend.length)); fig.morphing = chosen; } figures[2].dirty = figures[1].dirty = true; }
        refresh();
      },
      move(p) {
        const c = curve(now() / every); let best = null, least = 46; for (let k = 0; k < K - 1; k++) for (let u = 0; u < 1; u += .125) { const x = lerp(c[k][0], c[k + 1][0], u), y = lerp(c[k][1], c[k + 1][1], u), d = hypot(x - p.x, y - p.y); if (d < least) [least, best] = [d, k + u]; }
        if (best !== probe) { probe = best; figures[1].redraw(); } fig.canvas.style.cursor = best === null ? '' : 'crosshair';
      },
      leave() { probe = null; figures[1].redraw(); },
      draw(g) {
        const T = now(), q = T / every, ground = fig.ground; r0 = at2(low, T); r1 = at2(high, T);
        const decades = [];
        // The past, farthest first; the ground under each curve hides a little of what is behind it
        for (let i = 0; i <= floor(q); i++) {
          const lag = T - i * every, s = far(lag), c = curve(i).map(p => recede(...p, s)), year = (i * every) % 12 === 0, base = min(recede(0, b, s)[1], max(...c.map(p => p[1])) + 80 * s), a = clamp(lag / 9) * (.35 + .65 * s);
          line(g, c); g.lineTo(c.at(-1)[0], base); g.lineTo(c[0][0], base); g.closePath(); fill(g, fade(ground, .42)); line(g, c); stroke(g, fade(C.ink, a * (year ? .95 : .42)), year ? 1.15 : .8);
          if ((first + i * every / 12) % 10 === 0) decades.push([String(first + i * every / 12), c[0], s, clamp(lag / 30 - .5)]);
        }
        // Where the strategies stood on each of them
        for (let i = 0; i <= floor(q); i++) { const lag = T - i * every, s = far(lag), m = min(months - 1, i * every); for (let k = 0; k < S; k++) { const [x, y] = recede(X(place[k][0][m]), Y(place[k][1][m]), s), on = k === chosen; disc(g, x, y, (on ? 2.5 : 1.5) * s + .35); fill(g, fade(colour(k), clamp(lag / 9) * (on ? .95 : .5) * (.4 + .6 * s))); } }

        // The years among them give way to the title and to the names in front
        const dots = range(N, i => [X(at(D.vol, i, T)), Y(at(D.mean, i, T))]), title = small ? 226 : 292, apart = (x, y, w, u, v, W, H) => clamp(max(abs(u - x) - (w + W) / 2, abs(v - y) - (10 + H) / 2) / 8);
        for (const [label, [x, y], s, a] of decades) {
          const size = (small ? 7 : 8.5) + 6 * s, w = 2 * size, u = x - 7 - w / 2; let k = a * apart(u, y - 3, w, 20 + title / 2, 37, title, 46);
          if (!small) labels?.forEach((o, i) => { k *= 1 - o.a * (1 - apart(u, y - 3, w, dots[i][0] + o.x, dots[i][1] + o.y, o.w, 10)); });
          if (k > .02) text(g, label, x - 7, y - 3, { size, align: 'right', color: fade(C.ink, k * (.4 + .5 * s)), halo: fade(ground, k), width: 4 });
        }

        // The month itself: an ordinary chart
        const c = curve(q); line(g, c); g.lineTo(c.at(-1)[0], b); g.lineTo(c[0][0], b); g.closePath(); fill(g, fade(ground, .8));
        for (const v of small ? [.1, .2] : [.1, .15, .2, .25, .3]) { seg(g, X(v), b, X(v), b + 5); stroke(g, C.edge); text(g, percent(v), X(v), b + 16, { size: 12, color: C.ink3 }); }
        for (const v of [-.1, -.05, 0, .05, .1, .15, .2, .25]) { const a = clamp((v - r0) / .01) * clamp((r1 - v) / .01); if (a <= 0) continue; seg(g, l, Y(v), r, Y(v)); stroke(g, fade(C.ink, a * (v ? .07 : .2))); text(g, percent(v), l - 8, Y(v), { size: 12, align: 'right', color: fade(C.ink3, a) }); }
        seg(g, l, b, r, b); stroke(g, C.edge); text(g, 'risk in a year', small ? r : 10, b + 16, { size: 12.5, style: 'italic', align: small ? 'right' : 'left', color: C.ink3 }); if (!small) text(g, 'return over cash in a year', l + 2, t - 13, { size: 12.5, style: 'italic', align: 'left', color: C.ink3, halo: ground });
        // The feasible region: random mixes of the twelve
        const V = covariance(T); g.beginPath(); for (let c = 0; c < cloud; c += small ? 2 : 1) { let v = 0, m = 0; for (let i = 0; i < N; i++) { const w = mixes[c * N + i]; if (w < 1e-3) continue; const row = V[i]; let sum = .5 * w * row[i]; for (let j = 0; j < i; j++) sum += mixes[c * N + j] * row[j]; v += 2 * w * sum; m += w * at(D.mean, i, T); } const x = X(sqrt(v)), y = Y(m); g.rect(x - .6, y - .6, 1.2, 1.2); } fill(g, fade(C.ink, .3));
        settle(g, dots, range(S, s => [X(at2(place[s][0], T)), Y(at2(place[s][1], T))]), c);
        // The line from cash through the portfolio with the highest Sharpe ratio
        const [sx, sy] = [at2(place[3][0], T), at2(place[3][1], T)]; if (sy > 0) { const m = sy / sx, u = min(v1, r1 / m); seg(g, X(v0), Y(m * v0), X(u), Y(m * u)); stroke(g, fade(C.c4, .8), 1, [2, 5]); }
        if (pair) { // two industries: every mix of them, short positions dotted
          const [i, j] = pair, two = w => { const a = at(D.vol, i, T), z = at(D.vol, j, T); return [X(sqrt(max(0, w * w * a * a + (1 - w) * (1 - w) * z * z + 2 * w * (1 - w) * a * z * rho(i, j, T)))), Y(w * at(D.mean, i, T) + (1 - w) * at(D.mean, j, T))]; };
          if (i !== j) { line(g, range(61, k => two(-1 + k / 20))); stroke(g, fade(C.ink, .5), 1, [1, 4]); line(g, range(41, k => two(k / 40))); stroke(g, C.ink, 2.2); }
        }
        line(g, c); stroke(g, C.ink, 2);
        dots.forEach(([x, y], i) => { const on = pair?.includes(i); disc(g, x, y, on ? 4.6 : 3); fill(g, on ? C.ink : fade(C.ink, .6)); if (!small || on) { const q = labels[i]; g.globalAlpha = on ? 1 : q.a; if (abs(q.y) > 17) { seg(g, x + q.x * .12, y + sign(q.y) * 5, x + q.x * .4, y + q.y - sign(q.y) * 6); stroke(g, fade(C.ink, .4), .8); } text(g, industries[i], x + q.x, y + q.y, { size: small ? 11 : 12, color: on ? C.ink : C.ink2, halo: fade(ground, .8), width: 3 }); g.globalAlpha = 1; } });
        for (const s of [...range(S).filter(s => s !== chosen), chosen]) { const [x, y] = [X(at2(place[s][0], T)), Y(at2(place[s][1], T))]; disc(g, x, y, s === chosen ? 6.5 : 5); fill(g, colour(s)); stroke(g, ground, 2); }
        if (probe !== null) { const [x, y] = [X(at3(probe, 0, q)), Y(at3(probe, 1, q))]; disc(g, x, y, 6); fill(g, ground); stroke(g, C.ink, 2); text(g, `risk ${percent(at3(probe, 0, q), 1)}, return ${percent(at3(probe, 1, q), 1)}`, x + 12, y - 14, { size: 13, align: x > r - 190 ? 'right' : 'left', color: C.ink, halo: ground }); }
        text(g, small ? 'Efficient frontiers' : 'Efficient frontiers of twelve US industries', 20, 28, { size: small ? 16 : 19, align: 'left', color: C.ink, halo: ground }); text(g, small ? 'the past recedes behind the present' : 'The past recedes behind the present, back to 1959', 20, 50, { size: 13.5, style: 'italic', align: 'left', color: C.ink3, halo: ground });
      },
      hover: true,
    };
  }));
  const at2 = (a, t) => { const k = clamp(floor(t), 0, a.length - 1); return k + 1 < a.length ? lerp(a[k], a[k + 1], t - k) : a[k]; };
  const at3 = (k, side, q) => { const i = min(K - 2, floor(k)); return lerp(at(D.frontier, side * K + i, q), at(D.frontier, side * K + i + 1, q), k - i); };

  /* ---- correlations: today's as ellipses, their history above the diagonal; beside them the weights ---- */

  figures.push(mount($('.matrix'), fig => {
    let x0, y0, d, small, spark; const cell = p => { const c = floor((p.x - x0) / d), r = floor((p.y - y0) / d); return r >= 0 && r < N ? c >= 0 && c < N ? [order[r], order[c]] : [order[r], order[r]] : null; };
    return {
      layout(w, h) {
        small = w < 420; const left = small ? 90 : 102, right = small ? 70 : 128; d = min((w - left - right) / N, (h - 40) / N); x0 = left + max(0, (w - left - right - d * N) / 2); y0 = max(2, (h - 40 - d * N) / 2);
        spark = new Path2D(); order.forEach((i, r) => order.forEach((j, c) => { if (c <= r) return; for (let k = 0; k <= 24; k++) { const x = x0 + d * (c + .12 + .76 * k / 24), y = y0 + d * (r + .88 - .76 * clamp(at(D.corr, pairOf(i, j), k * (months - 1) / 24))); k ? spark.lineTo(x, y) : spark.moveTo(x, y); } }));
      },
      step() {}, move(p) { const c = cell(p); if (String(c) !== String(pair)) { pair = c; figures[0].redraw(); } }, leave() { pair = null; figures[0].redraw(); },
      draw(g) {
        const T = now(), V = covariance(T), w = range(N, i => probe === null ? at2(blend.subarray(i * months, (i + 1) * months), T) : (k => lerp(at(D.mix, i * K + k, T / every), at(D.mix, i * K + k + 1, T / every), probe - k))(min(K - 2, floor(probe))));
        const total = w.reduce((a, x, i) => a + x * w.reduce((s, z, j) => s + z * V[i][j], 0), 0), share = w.map((x, i) => x * w.reduce((s, z, j) => s + z * V[i][j], 0) / total);
        const bar = min(fig.w - (x0 + d * N) - (small ? 44 : 56), 120), from = x0 + d * N + 10, scale = bar / max(.34, ...w, ...share), tone = probe === null ? colour(chosen) : C.ink;
        order.forEach((i, r) => {
          const y = y0 + d * (r + .5), on = pair?.includes(i); if (on) { box(g, 8, y - d / 2, fig.w - 16, d, 4); fill(g, fade(C.ink, .06)); }
          text(g, industries[i], x0 - 9, y, { size: small ? 11.5 : 13, align: 'right', color: on ? C.ink : C.ink2 });
          order.forEach((j, c) => {
            const x = x0 + d * (c + .5), p = rho(i, j, T), hit = pair && ((pair[0] === i && pair[1] === j) || (pair[0] === j && pair[1] === i));
            if (c < r) { const a = acos(clamp(p, -1, 1)) / 2, m = d * .42; g.beginPath(); for (let k = 0; k <= 26; k++) g.lineTo(x + m * cos(k * TAU / 26 + a), y - m * cos(k * TAU / 26 - a)); g.closePath(); fill(g, fade(C.ink, .06 + .5 * clamp((p - .2) / .75) ** 1.5)); stroke(g, fade(C.ink, hit ? 1 : .35 + .4 * p), hit ? 1.8 : .9); }
            else if (c === r) { disc(g, x, y, d * .42 * sqrt(clamp((at(D.vol, i, T) - .08) / .24))); fill(g, on ? C.ink : fade(C.ink, .62)); }
            else { disc(g, x0 + d * (c + .12 + .76 * T / (months - 1)), y0 + d * (r + .88 - .76 * clamp(p)), hit ? 2.4 : 1.5); fill(g, C.ink); if (hit) { box(g, x - d / 2 + 1, y - d / 2 + 1, d - 2, d - 2, 3); stroke(g, C.ink); } }
          });
          box(g, from, y - d * .24, max(1, w[i] * scale), d * .48, 2); fill(g, tone); seg(g, from + share[i] * scale, y - d * .38, from + share[i] * scale, y + d * .38); stroke(g, C.ink, 1.5);
          text(g, percent(w[i]), max(from + max(w[i], share[i]) * scale + 6, from + 6), y, { size: small ? 11 : 12, align: 'left', color: on ? C.ink : C.ink3 });
        });
        g.strokeStyle = fade(C.ink, .38); g.lineWidth = .9; g.stroke(spark);
        const y = y0 + d * N + 19; text(g, pair && pair[0] !== pair[1] ? `correlation ${rho(...pair, T).toFixed(2)}` : small ? 'correlation now, and since 1959' : 'correlations: now below, since 1959 above the diagonal', x0 + (pair ? d * N / 2 : small ? d * N / 2 - 14 : d * N / 2 - 26), y, { size: small ? 11.5 : 12.5, style: 'italic', color: pair ? C.ink : C.ink3 });
        text(g, 'capital', from + 13, y, { size: small ? 11.5 : 12.5, style: 'italic', align: 'left', color: C.ink3 }); box(g, from, y - 4, 9, 8, 2); fill(g, tone); if (!small) { seg(g, from + 62, y - 6, from + 62, y + 6); stroke(g, C.ink, 1.5); text(g, 'risk', from + 68, y, { size: 12.5, style: 'italic', align: 'left', color: C.ink3 }); }
      },
      hover: true,
    };
  }));

  /* ---- growth of one dollar on a logarithmic scale, and the weights below on the same axis ---- */

  figures.push(mount($('.score'), fig => {
    const ranking = range(S + 1).sort((p, q) => stats[q][4] - stats[p][4]); // the names at the right keep the order of the end
    let l, r, a, b, c, e, small, gap; const X = t => lerp(l, r, t / (months - 1)), Y = v => lerp(b, a, (v + .12) / 3.12), when = p => clamp((p.x - l) / (r - l)) * (months - 1);
    const path = (s, from, to) => { const p = []; for (let t = from; t < to; t += small ? 3 : 1) p.push([X(t), Y(at(D.wealth, s, t))]); p.push([X(to), Y(at(D.wealth, s, to))]); return p; };
    return {
      layout(w, h) {
        small = w < 620; l = small ? 40 : 62; r = w - (small ? 84 : 168); a = 14; b = h * .57; c = b + 14; e = h - 24; gap = small ? 14 : 17;
      },
      move(p) { if (p.x > l - 20 && p.x < r + 20) { scrub = when(p); if (p.down) T = scrub; } else scrub = null; refresh(); figures.forEach(f => f.redraw()); },
      down(p) { T = scrub = when(p); rest = 0; back = intro = false; refresh(); figures.forEach(f => f.redraw()); }, up(p) { T = when(p); if (p.type !== 'mouse') scrub = null; }, leave() { scrub = null; refresh(); figures.forEach(f => f.redraw()); },
      key(ev) { const d = { ArrowRight: 12, ArrowLeft: -12 }[ev.key]; if (!d) return false; T = clamp(now() + d, 0, months - 1); rest = 0; refresh(); figures.forEach(f => f.redraw()); },
      draw(g) {
        const T = now(), size = small ? 11 : 12.5;
        for (const v of [0, 1, 2, 3]) { if (v < 3) { seg(g, l, Y(v), r, Y(v)); stroke(g, C.rule); } if (v < 3) text(g, `$${10 ** v}`, l - 8, Y(v), { size, align: 'right', color: C.ink3 }); }
        for (let y = 1960; y <= 2015; y += small ? 20 : 5) { const x = X((y - first) * 12), big = y % 10 === 0; seg(g, x, e, x, e + (big ? 5 : 3)); stroke(g, C.edge); if (big) text(g, String(y), x, e + 14, { size, color: C.ink3 }); }
        for (const s of [5, ...range(S).filter(k => k !== chosen), chosen]) { const on = s === chosen; line(g, path(s, floor(T), months - 1)); stroke(g, fade(colour(s), .2), 1); line(g, path(s, 0, T)); stroke(g, s === 5 ? C.ink3 : colour(s), on ? 2.6 : 1.5); }
        // The weights, stacked: a band for every industry
        const past = new Float32Array(months), step = small ? 3 : 1;
        order.forEach((i, k) => {
          g.beginPath(); for (let t = 0; t < months; t += step) g.lineTo(X(t), lerp(c, e, past[t])); for (let t = months - 1; t >= 0; t -= step) g.lineTo(X(t), lerp(c, e, past[t] + blend[i * months + t])); g.closePath();
          const on = pair?.includes(i); fill(g, on ? colour(chosen) : fade(C.ink, .07 + .5 * k / 11)); stroke(g, fade(fig.ground, .55), .6); for (let t = 0; t < months; t++) past[t] += blend[i * months + t];
        });
        box(g, X(T), c, r - X(T), e - c); fill(g, fade(fig.ground, .62));
        text(g, small ? 'weights' : `weights of ${strategies[chosen]}`, r + 10, (c + e) / 2, { size, style: 'italic', align: 'left', color: C.ink3 });
        const x = X(T); seg(g, x, a - 6, x, e); stroke(g, C.ink, 1); for (const s of [5, ...range(S).filter(k => k !== chosen), chosen]) { const v = at(D.wealth, s, T), y = a + 4 + gap * ranking.indexOf(s), v1 = T >= months - 1 ? stats[s][4] : 10 ** v; disc(g, x, Y(v), s === chosen ? 4.5 : 3.2); fill(g, s === 5 ? C.ink3 : colour(s)); stroke(g, fig.ground, 1.5); disc(g, r + 15, y, 3.2); fill(g, s === 5 ? C.ink3 : colour(s)); text(g, money(v1), r + 25, y, { size, align: 'left', color: s === chosen ? C.ink : C.ink2 }); if (!small) text(g, strategies[s], r + 68, y, { size, align: 'left', color: s === chosen ? C.ink : C.ink3 }); }
      },
      hover: true,
    };
  }, { focus: 'Growth of one dollar from 1959 to 2017: the arrow keys move the date by a year' }));
  choose(chosen); refresh();
}
