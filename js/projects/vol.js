// vol-lab: seven models forecast the S&P 500's volatility every day from 2004 to 2018. The forecasts of a month make one ridge of a
// landscape, with the returns that followed on the ground in front of it; beside it the day under the cursor and the models in order of loss.
import { mount, motion } from '../figure.js';
import { table } from '../data.js';
import { C, PI, abs, box, clamp, cos, disc, exp, fade, fill, floor, head, lerp, line, log, max, min, range, round, seg, sign, sin, sqrt, stroke, text } from '../draw.js';

const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default async function (host) {
  const D = await table(new URL('../../assets/data/vol.bin.gz', import.meta.url)), { models, every, loss, hits, mcs, ret } = D, n = ret.length, M = models.length, start = Date.parse(D.from);
  const dates = Array.from(D.day, d => new Date(start + 864e5 * d)), month = Int16Array.from(dates, d => (d.getUTCFullYear() - 2004) * 12 + d.getUTCMonth()), months = month[n - 1] + 1, opens = range(months + 1, m => { const k = month.findIndex(x => x >= m); return k < 0 ? n : k; });
  const spell = d => `${d.getUTCDate()} ${names[d.getUTCMonth()]} ${d.getUTCFullYear()}`, sigma = (m, t) => exp(D.logvar[m * n + t] / 2), refit = t => min(floor(t / every), D.nu.shape[1] - 1), nu = (m, t) => D.nu[m * D.nu.shape[1] + refit(t)], risk = (m, t) => -sigma(m, t) * D.quantile[m * D.quantile.shape[1] + refit(t)];

  /* The forecast density: Student's t scaled to the variance, or the normal where the model assumes it */
  const gamma = x => { let s = 1.000000000190015; [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .001208650973866179, -5.395239384953e-6].forEach((c, k) => s += c / (x + k + 1)); return (x + .5) * log(x + 5.5) - x - 5.5 + log(2.5066282746310005 * s / x); };
  const known = new Map(), scale = v => { if (!known.has(v)) known.set(v, exp(gamma((v + 1) / 2) - gamma(v / 2)) / sqrt(PI * (v - 2))); return known.get(v); };
  const density = (x, s, v) => v ? scale(v) / s * (1 + (x / s) ** 2 / (v - 2)) ** (-(v + 1) / 2) : exp(-.5 * (x / s) ** 2) / (s * sqrt(2 * PI));
  const tail = (x, s, v) => { let sum = 0; const a = abs(x); for (let k = 0; k < 400; k++) { const u = (k + .5) / 400, y = a + s * u / (1 - u); sum += density(y, s, v) * s / (1 - u) ** 2 / 400; } return sum; }; // the chance of a move at least this far to this side

  // Loss and breaches of every model, session by session
  const total = range(M, m => { const a = new Float64Array(n + 1); for (let t = 0; t < n; t++) a[t + 1] = a[t] + ret[t] ** 2 / exp(D.logvar[m * n + t]) + D.logvar[m * n + t]; return a; }), breaches = range(M, m => range(n).filter(t => ret[t] < -risk(m, t)));
  const bench = 5, gain = (m, t) => total[bench][t] - total[m][t];
  // The days the calmest forecasts were caught out: the figure stops there
  const surprise = range(n).filter(t => ret[t] < 0).map(t => [ret[t] ** 2 / exp(D.logvar[t]), t]).sort((a, b) => b[0] - a[0]), stops = []; for (const t of [range(n).reduce((a, t) => ret[t] < ret[a] ? t : a, 0), ...surprise.map(s => s[1])]) if (stops.length < 6 && stops.every(s => abs(s - t) > 130)) stops.push(t); stops.sort((a, b) => a - b);

  host.insertAdjacentHTML('beforeend', `<div class="stage"></div><div class="paper"><div><p class="name"><b></b><span></span></p><p class="aim"></p><div class="matrix"></div></div></div><div class="score"></div>
    <div class="strip ledger seven" role="group" aria-label="Models">${models.map((name, m) => `<button type="button" aria-pressed="false" style="--c:var(${m < 5 ? `--c${m + 1}` : m === 5 ? '--ink-2' : '--border-hover'})"><b>${name}</b><span>loss ${loss[m].toFixed(3)}</span><span>${hits[m]} breaches, ${(100 * hits[m] / n).toFixed(1)}%</span><span>${mcs[m] >= .1 ? '90% confidence set' : `rejected, <i>p</i> = ${mcs[m].toFixed(3)}`}</span></button>`).join('')}</div>`);
  const $ = q => host.querySelector(q), title = $('.name b'), note = $('.name span'), aim = $('.aim'), buttons = [...host.querySelectorAll('.ledger button')], figures = [];

  let T = motion.still ? n - 1 : 0, chosen = 0, scrub = null, stopped = 0, rest = 0, held = false, back = false, first = true, told = -1, day = -1;
  const narrow = matchMedia('(max-width: 620px)'), now = () => scrub ?? T, colour = m => [C.c1, C.c2, C.c3, C.c4, C.c5, C.ink2, C.edge][m];
  const redraw = () => { refresh(); figures.forEach(f => f.redraw()); };
  function words(m, t) {
    if (t === undefined) return `Every evening ${models[m]} states how likely each return of the next day is. The white line is the return that came.`;
    const p = tail(ret[t], sigma(m, t), nu(m, t)), odds = 1 / p, near = odds < 20 ? round(odds) : odds < 1e3 ? Number(odds.toPrecision(2)) : Number(odds.toPrecision(1)), way = ret[t] < 0 ? ['fell', 'fall'] : ['rose', 'rise'];
    return `On ${spell(dates[t])} the index ${way[0]} ${abs(ret[t]).toFixed(1)}%. The evening before, ${models[m]} gave a ${way[1]} that large ${near > 1e6 ? 'less than one chance in a million' : `1 chance in ${near.toLocaleString('en-US')}`}${ret[t] < -risk(m, t) ? ': a breach of its 1% value-at-risk' : ''}.`;
  }
  function tell(t) { const key = t === undefined ? -2 - chosen : t * 10 + chosen; if (key === told) return; told = key; aim.textContent = words(chosen, t); }
  function reserve() { const shown = aim.textContent; let most = 0; aim.style.minHeight = ''; for (let m = 0; m < M; m++) for (const t of stops) { aim.textContent = words(m, t); most = max(most, aim.offsetHeight); } aim.textContent = shown; aim.style.minHeight = `${most}px`; } // room for the longest of these sentences, so that the chart below stays where it is
  function refresh() { const t = floor(now()), d = dates[t], label = scrub !== null || stopped > 0 || motion.still ? narrow.matches ? spell(d).replace(/(?<=\p{L}{3})\p{L}+/u, '') : spell(d) : `${names[d.getUTCMonth()]} ${d.getUTCFullYear()}`; if (title.textContent !== label) title.textContent = label; if (t !== day) { day = t; if (scrub !== null || motion.still) tell(t); } note.textContent = `volatility ${round(sigma(chosen, t) * sqrt(252))}% a year`; }
  const choose = m => { chosen = m; terrain(); fading = 1; told = -1; tell(scrub !== null || stopped > 0 ? floor(now()) : stops.filter(s => s <= T).at(-1)); buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === m)); redraw(); };
  $('.ledger').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { held = true; choose(buttons.indexOf(b)); } });

  /* ---- the landscape ---- */

  const wide = 9, points = 84, xs = range(points, k => { const u = k / (points - 1) * 2 - 1; return sign(u) * abs(u) ** 1.7 * wide; }), height = new Float32Array(months * points), next = new Float32Array(months * points), shore = new Float32Array(months);
  function terrain() { next.fill(0); for (let m = 0; m < months; m++) { const a = opens[m], b = opens[m + 1]; let q = 0; for (let t = a; t < b; t++) { const s = sigma(chosen, t), v = nu(chosen, t); q += risk(chosen, t); for (let k = 0; k < points; k++) next[m * points + k] += density(xs[k], s, v) / (b - a); } shore[m] = q / (b - a); } }
  const cliff = new Float32Array(months); let fading = 0;
  figures.push(mount($('.stage'), fig => {
    let small, yaw = -.62, pitch = .62, turned = 0, lift = 0, cx, cy, f, grab = null; const P = new Float32Array(points * 2);
    const project = (x, y, z) => { const c = cos(yaw), s = sin(yaw), a = x * c - z * s, d = x * s + z * c, e = cos(pitch), h = sin(pitch), v = y * e + d * h, w = 3.6 + d * e - y * h; return [cx + f * a / w, cy - f * v / w, w]; };
    const X = r => r / wide * 1.02, Z = m => 1.25 - 2.5 * m / (months - 1), tall = .62;
    return {
      still: 1,
      layout(w, h) { small = w < 520; },
      step(dt) {
        const moving = scrub === null && !fig.pointer.down;
        if (moving) {
          if (stopped > 0) stopped -= dt; else if (back) { T = max(0, T - dt * (300 + 3 * min(T, n - T))); if (!T) { back = false; tell(); } }
          else if (T < n - 1) { const goal = min(n - 1, T + dt * (first ? 560 : 92)), stop = first ? undefined : stops.find(s => s > T && s <= goal); T = stop ?? goal; if (stop) { stopped = 3.6; tell(stop); } else if (T === n - 1) tell(stops.at(-1)); }
          else if ((rest += dt) > 7) { rest = 0; back = true; first = false; if (!held) choose((chosen + 1) % 5); }
        }
        const k = 1 - exp(-dt * 5); for (let i = 0; i < height.length; i++) height[i] += (next[i] - height[i]) * k; for (let m = 0; m < months; m++) cliff[m] += (shore[m] - cliff[m]) * k; fading *= 1 - k;
        if (!grab) { turned *= exp(-dt * .25); lift *= exp(-dt * .25); } const goalYaw = -.38 + .13 * sin(fig.t * .13) + turned, goalPitch = .6 + .05 * sin(fig.t * .17) + lift, j = 1 - exp(-dt * 6); yaw += (goalYaw - yaw) * j; pitch += (goalPitch - pitch) * j; refresh();
      },
      down(p) { grab = { x: p.x, y: p.y, turned, lift }; }, up() { grab = null; }, move(p) { if (grab && p.down) { turned = clamp(grab.turned + (p.x - grab.x) * .006, -.8, 1.55); lift = clamp(grab.lift + (p.y - grab.y) * .004, -.42, .6); } },
      draw(g) {
        cx = cy = 0; f = 1; let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const z of [Z(0), Z(months - 1)]) for (const [x, y] of [[X(-wide), 0], [X(wide), 0], [0, .52]]) { const q = project(x, y, z); x0 = min(x0, q[0]); x1 = max(x1, q[0]); y0 = min(y0, q[1]); y1 = max(y1, q[1]); } for (const r of [-8, 8]) y1 = max(y1, project(X(r), 0, Z(months - 1) - .1)[1]);
        const left = small ? 14 : 30, right = small ? 34 : 52, over = small ? 58 : 50, under = small ? 12 : 18; f = min((fig.w - left - right) / (x1 - x0), (fig.h - over - under) / (y1 - y0)); cx = left + (fig.w - left - right) / 2 - f * (x0 + x1) / 2; cy = fig.h - under - f * y1 - max(0, (fig.h - over - under - f * (y1 - y0)) / 2);
        const T = now(), here = month[floor(T)], ground = fig.ground, tint = colour(chosen), reach = here + (floor(T) - opens[here]) / max(1, opens[here + 1] - opens[here]);
        // The ground: lines of equal return, a line for every year
        for (const r of [-8, -4, 0, 4, 8]) { const a = project(X(r), 0, Z(0)), b = project(X(r), 0, Z(months - 1)); seg(g, a[0], a[1], b[0], b[1]); stroke(g, fade(C.ink, r ? .1 : .2)); const e = project(X(r), 0, Z(months - 1) - .1); text(g, `${r > 0 ? '+' : r < 0 ? '−' : ''}${abs(r)}%`, e[0], e[1] + 4, { size: small ? 10 : 12, color: C.ink3 }); }
        for (let y = 2004; y <= 2018; y++) { const z = Z((y - 2004) * 12), a = project(X(-wide), 0, z), b = project(X(wide), 0, z); seg(g, a[0], a[1], b[0], b[1]); stroke(g, fade(C.ink, .07)); if (y % (small ? 4 : 2) === 0) text(g, String(y), b[0] + 7, b[1], { size: clamp((small ? 34 : 44) / b[2], 8.5, 15), align: 'left', color: C.ink3 }); }
        const event = stops.filter(s => s <= T).map(s => month[s]);
        for (let m = 0; m < months; m++) {
          const z = Z(m), grown = clamp((reach - m) * .5 + (m === here ? .5 : 0)), on = m === here; let w = 0;
          for (let k = 0; k < points; k++) { const q = project(X(xs[k]), height[m * points + k] * tall * grown, z); P[2 * k] = q[0]; P[2 * k + 1] = q[1]; w += q[2]; } w /= points;
          const near = clamp((5.05 - w) / 2.7), path = () => { g.beginPath(); for (let k = 0; k < points; k++) g.lineTo(P[2 * k], P[2 * k + 1]); };
          if (m > here) { if (m % 3) continue; path(); stroke(g, fade(C.ink, .1)); continue; }
          let k0 = 0, k1 = points - 1; while (k0 < k1 && height[m * points + k0] < .006) k0++; while (k1 > k0 && height[m * points + k1] < .006) k1--; k0 = max(0, k0 - 1); k1 = min(points - 1, k1 + 1);
          const crest = () => { g.beginPath(); for (let k = k0; k <= k1; k++) g.lineTo(P[2 * k], P[2 * k + 1]); };
          crest(); g.closePath(); fill(g, fade(ground, .86));
          crest(); stroke(g, on ? tint : fade(C.ink, (.16 + .5 * near) * (m % 12 ? .8 : 1.25)), on ? 2.4 : m % 12 ? .85 : 1.15);
          // The returns that came, on the ground before the ridge; those beyond the value-at-risk stand up
          const last = min(opens[m + 1], floor(T) + 1); g.beginPath(); for (let t = opens[m]; t < last; t++) { const q = project(X(clamp(ret[t], -wide, wide)), 0, Z(m + (t - opens[m]) / 21)); g.rect(q[0] - .7, q[1] - .7, 1.4, 1.4); } fill(g, fade(C.ink, .25 + .5 * near));
          g.beginPath(); for (let t = max(0, opens[m] - 1); t < last; t += 1) { const q = project(X(-min(wide, lerp(risk(chosen, t), cliff[m], fading))), 0, Z(m + (t - opens[m]) / 21)); g.lineTo(q[0], q[1]); } stroke(g, fade(tint, .55 + .4 * near), .9 + near);
          for (let t = opens[m]; t < last; t++) if (ret[t] < -risk(chosen, t)) { const z = Z(m + (t - opens[m]) / 21), a = project(X(max(ret[t], -wide)), 0, z), b = project(X(max(ret[t], -wide)), .1, z), big = stops.includes(t); seg(g, a[0], a[1], b[0], b[1]); stroke(g, tint, 1.1); disc(g, b[0], b[1], big ? 3.8 : 2.4); fill(g, tint); if (big) { disc(g, b[0], b[1], 6.5); stroke(g, fade(tint, .6)); if (!small) text(g, `${dates[t].getUTCDate()} ${names[dates[t].getUTCMonth()].slice(0, 3)} ${dates[t].getUTCFullYear()}`, b[0] - 11, b[1] - 2, { size: 12, align: 'right', color: C.ink2, halo: ground }); } }
        }
        text(g, small ? 'Forecasts of the daily return' : 'Forecasts of the S&P 500’s daily return', 20, 28, { size: small ? 16 : 19, align: 'left', color: C.ink, halo: ground }); text(g, small ? 'one ridge a month, 2004 to 2018' : 'One ridge a month; the coloured line on the ground is the 1% value-at-risk', 20, 50, { size: 13.5, style: 'italic', align: 'left', color: C.ink3, halo: ground });
      },
      hover: true,
    };
  }));

  /* ---- the day under the cursor: seven forecasts, the return that came, and the models in order of loss ---- */

  figures.push(mount($('.matrix'), fig => {
    let small, l, r, top, base, rows, gap, seat = null, width = 0, day = 0, calm = 0;
    return {
      layout(w, h) { if (w !== width) { width = w; reserve(); } small = w < 420; l = small ? 16 : 28; r = w - l; top = 6; base = h * .43; rows = base + (small ? 49 : 50); gap = (h - rows - 14) / (M - 1); seat = null; },
      step(dt) { // the rows change places, the best model on top; while the years pass only twice a year, so that they can be read
        const t = floor(now()) + 1; calm = t === day ? calm + dt : 0; day = t;
        const u = scrub === null && calm < .2 && dt < 1 ? max(1, t - t % 126) : t, order = range(M).sort((a, b) => total[a][u] - total[b][u]), k = 1 - exp(-dt * 12); seat ??= range(M, m => order.indexOf(m)); order.forEach((m, i) => { seat[m] += (i - seat[m]) * k; });
      },
      draw(g) {
        const t = floor(now()), X = x => lerp(l, r, (x + 11) / 22), size = small ? 11.5 : 13; let peak = 0; for (let m = 0; m < M; m++) peak = max(peak, density(0, sigma(m, t), nu(m, t))); const Y = d => base - (base - top) * .94 * d / max(peak, .12);
        for (const x of [-10, -5, 0, 5, 10]) { seg(g, X(x), base, X(x), base + 4); stroke(g, C.edge); text(g, `${x > 0 ? '+' : x < 0 ? '−' : ''}${abs(x)}%`, X(x), base + 14, { size: 11.5, color: C.ink3 }); } seg(g, l, base, r, base); stroke(g, C.edge);
        const curve = (m, from = -11, to = 11) => range(121, k => { const x = lerp(from, to, k / 120); return [X(x), Y(density(x, sigma(m, t), nu(m, t)))]; });
        const q = -risk(chosen, t); line(g, curve(chosen)); g.lineTo(X(11), base); g.lineTo(X(-11), base); g.closePath(); fill(g, fade(C.ink, .05)); line(g, curve(chosen, -11, max(-11, q))); g.lineTo(X(max(-11, q)), base); g.lineTo(X(-11), base); g.closePath(); fill(g, fade(colour(chosen), .45));
        for (let m = M - 1; m >= 0; m--) if (m !== chosen) { line(g, curve(m)); stroke(g, fade(colour(m), .55), 1); } line(g, curve(chosen)); stroke(g, colour(chosen), 2.2);
        // The last month of returns, the newest one tallest
        for (let k = 20; k >= 0; k--) if (t - k >= 0) { const x = X(clamp(ret[t - k], -11, 11)), a = k ? .16 + .3 * (1 - k / 21) : 1; seg(g, x, base, x, base - (k ? 8 : (base - top) * .5)); stroke(g, fade(C.ink, a), k ? 1.2 : 1.6); if (!k) { disc(g, x, base - (base - top) * .5, 3.4); fill(g, C.ink); } }
        const x = X(clamp(ret[t], -11, 11)), left = x > r - 60 || (ret[t] < 0 && x > l + 60); text(g, `${ret[t] < 0 ? '−' : '+'}${abs(ret[t]).toFixed(1)}%`, x + (left ? -9 : 9), base - (base - top) * .5, { size: 13.5, align: left ? 'right' : 'left', color: C.ink, halo: fig.ground });
        // The race: average loss up to the day, less is better
        const from = l + (small ? 96 : 118), to = r - (small ? 82 : 96), mean = m => total[m][t + 1] / (t + 1), values = range(M, mean), lo = min(...values), hi = max(lo + .15, ...values), L = v => lerp(from, to, (v - lo) / (hi - lo)); text(g, small ? 'average loss to date' : 'average loss up to this day, lowest first', from, rows - 17, { size: 12.5, style: 'italic', align: 'left', color: C.ink3 }); text(g, 'forecast', r, rows - 17, { size: 12.5, style: 'italic', align: 'right', color: C.ink3 });
        if (motion.still) this.step(Infinity); for (let m = 0; m < M; m++) { const y = rows + (seat?.[m] ?? m) * gap, on = m === chosen; text(g, models[m], l, y, { size, align: 'left', color: on ? C.ink : C.ink2 }); seg(g, from, y, to, y); stroke(g, C.rule); seg(g, from, y, L(values[m]), y); stroke(g, fade(colour(m), .6), 1.6); disc(g, L(values[m]), y, on ? 5 : 4); fill(g, colour(m)); stroke(g, fig.ground, 1.5); text(g, `${round(sigma(m, t) * sqrt(252))}%`, r, y, { size, align: 'right', color: on ? C.ink : C.ink3 }); text(g, values[m].toFixed(2), r - (small ? 38 : 46), y, { size, align: 'right', color: on ? C.ink : C.ink3 }); }
      },
    };
  }));

  /* ---- every return with the value-at-risk below it, and what each model gained over RiskMetrics ---- */

  figures.push(mount($('.score'), fig => {
    let l, r, a, b, c, e, small, cap; const X = t => lerp(l, r, t / (n - 1)), when = p => clamp((p.x - l) / (r - l)) * (n - 1), Y = v => lerp(b, a, (v + 13.5) / 25.5), G = v => lerp(e, c, (v + 105) / (cap + 105));
    cap = max(...range(5, m => gain(m, n))) + 25;
    return {
      layout(w, h) { small = w < 620; l = small ? 40 : 62; r = w - (small ? 14 : 158); a = 12; b = h * .52; c = b + 12; e = h - 24; },
      move(p) { if (p.x > l - 20 && p.x < r + 20) { scrub = when(p); if (p.down) T = scrub; } else scrub = null; redraw(); }, down(p) { T = scrub = when(p); rest = 0; stopped = 0; back = first = false; redraw(); }, up(p) { T = when(p); if (p.type !== 'mouse') scrub = null; }, leave() { scrub = null; redraw(); },
      key(ev) { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (!d) return false; T = clamp(floor(now()) + d * (ev.shiftKey ? 21 : 1), 0, n - 1); rest = 0; stopped = 6; tell(T); redraw(); },
      draw(g) {
        const T = now(), size = small ? 11 : 12.5, px = max(1, floor(n / (r - l) / (small ? 1 : 1.5))), tint = colour(chosen);
        for (const v of [-10, 0, 10]) { seg(g, l, Y(v), r, Y(v)); stroke(g, C.rule); text(g, `${v > 0 ? '+' : v < 0 ? '−' : ''}${abs(v)}%`, l - 8, Y(v), { size, align: 'right', color: C.ink3 }); }
        for (let y = 2004; y <= 2018; y++) { const t = opens[(y - 2004) * 12], x = X(t); seg(g, x, e, x, e + 4); stroke(g, C.edge); if (y % (small ? 4 : 2) === 0) text(g, String(y), x, e + 14, { size, color: C.ink3 }); }
        for (const [from, to, alpha] of [[0, floor(T), .62], [floor(T) + 1, n, .16]]) { g.beginPath(); for (let t = from; t < to; t += px) { let lo = 0, hi = 0; for (let k = t; k < min(to, t + px); k++) { lo = min(lo, ret[k]); hi = max(hi, ret[k]); } g.moveTo(X(t), Y(lo)); g.lineTo(X(t), Y(hi)); } stroke(g, fade(C.ink, alpha), .9); }
        g.beginPath(); for (let t = 0; t <= T; t += px) g.lineTo(X(t), Y(-risk(chosen, t))); stroke(g, tint, 1.6); for (const t of breaches[chosen]) if (t <= T) { disc(g, X(t), Y(ret[t]), 2.3); fill(g, tint); }
        // Gains, in units of loss added up
        seg(g, l, G(0), r, G(0)); stroke(g, C.edge); text(g, '0', l - 8, G(0), { size, align: 'right', color: C.ink3 }); text(g, '200', l - 8, G(200), { size, align: 'right', color: C.ink3 }); seg(g, l, G(200), r, G(200)); stroke(g, C.rule);
        const list = [6, 4, 3, 2, 1, 0].filter(m => m !== chosen); if (chosen !== bench) list.push(chosen); for (const m of list) { let t = 0, y = 0; g.beginPath(); for (; t <= T; t += px) { y = G(gain(m, t + 1)); if (y > e - 4) break; g.lineTo(X(t), y); } stroke(g, fade(colour(m), m === chosen ? 1 : .8), m === chosen ? 2.4 : 1.3); if (t <= T) head(g, X(t), e, PI / 2, 8, colour(m)); }
        const x = X(T); seg(g, x, a - 6, x, e); stroke(g, C.ink, 1); if (!small) { text(g, 'daily return, and the', r + 14, Y(0) - 9, { size, style: 'italic', align: 'left', color: C.ink3 }); text(g, '1% value-at-risk', r + 14, Y(0) + 9, { size, style: 'italic', align: 'left', color: C.ink3 }); text(g, 'loss saved so far', r + 14, G(130) - 9, { size, style: 'italic', align: 'left', color: C.ink3 }); text(g, 'against RiskMetrics', r + 14, G(130) + 9, { size, style: 'italic', align: 'left', color: C.ink3 }); }
      },
      hover: true,
    };
  }, { focus: 'Fifteen years of returns: the arrow keys move the date by a session, with Shift by a month' }));
  terrain(); height.set(next); cliff.set(shore); choose(0); if (!motion.still) tell(range(n).reduce((a, t) => ret[t] < ret[a] ? t : a, 0)); if (motion.still) tell(n - 1);
}
