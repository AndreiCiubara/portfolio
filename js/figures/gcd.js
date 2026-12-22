// Skills: Euclid's algorithm. The code is shown in seven languages; the rectangle beside it runs the same steps on 84 × 52.
import { C, TAU, box, clamp, ease, easeOut, fade, fill, lerp, seg, stroke, tex, text } from '../draw.js';

const k = s => `<span class="k">${s}</span>`, c = s => `<span class="c">${s}</span>`;
// Lines marked with § are the loop; they light up at every step
const code = {
  python: `${k('def')} gcd(a, b):
§    ${k('while')} b:
§        a, b = b, a % b
    ${k('return')} a`,
  c: `${k('unsigned')} gcd(${k('unsigned')} a, ${k('unsigned')} b)
{
§    ${k('while')} (b) {
§        ${k('unsigned')} r = a % b;
§        a = b;
§        b = r;
    }
    ${k('return')} a;
}`,
  typescript: `${k('const')} gcd = (a: ${k('number')}, b: ${k('number')}): ${k('number')} =>
§    b === 0 ? a : gcd(b, a % b);`,
  javascript: `${k('function')} gcd(a, b) {
§    ${k('while')} (b) [a, b] = [b, a % b];
    ${k('return')} a;
}`,
  sql: `${k('WITH RECURSIVE')} euclid(a, b) ${k('AS')} (
    ${k('VALUES')} (84, 52)
    ${k('UNION ALL')}
§    ${k('SELECT')} b, a % b ${k('FROM')} euclid ${k('WHERE')} b > 0
)
${k('SELECT')} a ${k('FROM')} euclid ${k('WHERE')} b = 0;`,
  php: `${k('function')} gcd(${k('int')} $a, ${k('int')} $b): ${k('int')} {
§    ${k('while')} ($b) [$a, $b] = [$b, $a % $b];
    ${k('return')} $a;
}`,
  html: `${c('/* no loops in CSS, so the rounds are written out */')}
.gcd { --a: 84; --b: 52;
§    --c: mod(var(--a), var(--b));
§    --d: mod(var(--b), var(--c));
§    --e: mod(var(--c), var(--d));
§    --f: mod(var(--d), var(--e));
§    --g: mod(var(--e), var(--f));
    counter-reset: gcd var(--g); }
.gcd::after { content: counter(gcd); }`,
};
const lines = Object.fromEntries(Object.entries(code).map(([id, s]) => [id, s.split('\n').map(l => l[0] === '§' ? `<mark>${l.slice(1)}</mark>` : l).join('\n')]));

export default fig => {
  const pre = fig.host.querySelector('.code code'), tabs = [...fig.host.parentElement.querySelectorAll('[role=tab]')];
  let lang = 'python', wait = 0, touched = false;
  const show = (id, focus) => { lang = id; pre.innerHTML = lines[id]; tabs.forEach(t => { const on = t.dataset.lang === id; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); }); };
  tabs.forEach((t, i) => { t.addEventListener('click', () => { touched = true; show(t.dataset.lang); }); t.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { touched = true; show(tabs[(i + d + tabs.length) % tabs.length].dataset.lang, true); } }); });
  show(lang);
  // 84 = 1·52 + 32, 52 = 1·32 + 20, … every quotient cuts off that many squares, turning a quarter at each round
  const squares = [], rounds = []; { let x = 0, y = 0, w = 84, h = 52, a = 84, b = 52, side = 0; while (b) { const q = Math.floor(a / b); rounds.push([a, b, q, a % b]); for (let i = 0; i < q; i++) { const s = b; if (side % 4 === 0) { squares.push({ x, y, s, side: 0, r: rounds.length }); x += s; w -= s; } else if (side % 4 === 1) { squares.push({ x, y, s, side: 1, r: rounds.length }); y += s; h -= s; } else if (side % 4 === 2) { squares.push({ x: x + w - s, y, s, side: 2, r: rounds.length }); w -= s; } else { squares.push({ x, y: y + h - s, s, side: 3, r: rounds.length }); h -= s; } side++; } [a, b] = [b, a % b]; } }
  const beat = 1.05, loop = squares.length * beat + 4.6; let lit = -1;
  return {
    still: squares.length * beat + 1.5,
    step(dt, t) {
      const s = t % loop, i = Math.floor(s / beat), on = i < squares.length && s / beat - i < .55; if (on !== lit) { lit = on; pre.querySelectorAll('mark').forEach(m => { m.style.backgroundSize = on ? '100% 100%' : '0% 100%'; m.style.transition = on ? 'background-size .12s' : 'background-size .5s'; }); }
      if (!touched) { wait += dt; if (wait > loop) { wait = 0; const ids = Object.keys(lines); show(ids[(ids.indexOf(lang) + 1) % ids.length]); } }
    },
    draw(g, t) {
      const s = t % loop, wide = fig.w > 460, W = wide ? fig.w * .66 : fig.w - 34, u = Math.min(W / 84, (fig.h - 34) / 52), X = 6, Y = 8, out = clamp((s - loop + .6) / .5); g.globalAlpha = 1 - out;
      box(g, X, Y, 84 * u, 52 * u); stroke(g, C.ink, 1.4);
      squares.forEach((q, i) => {
        const v = ease((s - i * beat) / .7); if (v <= 0) return; const x = X + q.x * u, y = Y + q.y * u, S = q.s * u, tone = fade(C.ink3, [.3, .22, .15, .1, .07, .04, .04][i]);
        g.save(); box(g, x, y, S, S); g.clip(); const d = [[1, 0], [0, 1], [-1, 0], [0, -1]][q.side]; g.fillStyle = tone; g.fillRect(x + (d[0] < 0 ? S * (1 - v) : 0), y + (d[1] < 0 ? S * (1 - v) : 0), d[0] ? S * v : S, d[1] ? S * v : S); g.restore();
        const a = d[0] ? [x + (d[0] > 0 ? S : 0), y, x + (d[0] > 0 ? S : 0), y + S * v] : [x, y + (d[1] > 0 ? S : 0), x + S * v, y + (d[1] > 0 ? S : 0)]; seg(g, ...a); stroke(g, C.ink, i < 3 ? 1.3 : 1);
        if (S > 26) { g.globalAlpha = v * (1 - out); text(g, String(q.s), x + S / 2, y + S / 2, { size: clamp(S * .2, 13, 24), color: C.ink }); g.globalAlpha = 1 - out; }
      });
      // quarter circles through the squares: 84/52 = 21/13, two Fibonacci numbers, so they follow the golden spiral
      const e = squares.length * beat, corner = [[1, 1], [0, 1], [0, 0], [1, 0]]; g.beginPath(); let left = clamp((s - e + .2) / 1.8) * squares.length;
      squares.forEach((q, i) => { const v = clamp(left - i); if (v <= 0) return; const S = q.s * u, [cx, cy] = corner[q.side], a0 = [Math.PI, -TAU / 4, 0, TAU / 4][q.side]; g.moveTo(X + (q.x + cx * q.s) * u + S * Math.cos(a0), Y + (q.y + cy * q.s) * u + S * Math.sin(a0)); g.arc(X + (q.x + cx * q.s) * u, Y + (q.y + cy * q.s) * u, S, a0, a0 + TAU / 4 * v); }); stroke(g, C.ink, 1.9);
      text(g, '84', X + 42 * u, Y + 52 * u + 14, { size: 15, color: C.ink2 }); text(g, '52', X + 84 * u + (wide ? 16 : 13), Y + 26 * u, { size: 15, color: C.ink2 });
      if (wide) { const x = X + 84 * u + 46, gap = Math.min(30, (52 * u - 34) / rounds.length); rounds.forEach(([a, b, q, r], i) => { const first = squares.findIndex(z => z.r === i + 1), v = easeOut((s - first * beat - .15) / .5); if (v <= 0) return; g.globalAlpha = v * (1 - out); const last = r === 0; tex(g, `${a} = ${q} · ${b} + ${r}`, x, Y + 10 + i * gap, { size: 16, align: 'left', color: last ? C.ink : C.ink2 }); }); const v = easeOut((s - e + .3) / .6); if (v > 0) { g.globalAlpha = v * (1 - out); tex(g, '"gcd"(84, 52) = 4', x, Y + 52 * u - 8, { size: 18, align: 'left', color: C.ink }); } }
      g.globalAlpha = 1;
    },
  };
};
