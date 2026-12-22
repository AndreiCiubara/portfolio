// porism: the prover itself runs in this page. Its figure stays true while the points are dragged; beside it the proof in words,
// below it the same proof as a score (a row for every theorem, a thread from each fact to its uses) and the thirty problems.
import { mount, motion } from '../figure.js';
import { C, PI, TAU, abs, atan2, ceil, clamp, cos, disc, ease, easeOut, exp, fade, fill, floor, font, head, hypot, lerp, max, min, partial, seg, sin, span, sqrt, stroke, tex, text } from '../draw.js';
import { compass } from './porism/compass.js';
import { claim, defect, label, look, parse, sentence, shapesOfCall, shapesOfFact, shapesOfStep, statement, theorems } from './porism/language.js';

const asset = name => new URL(`../../assets/porism/${name}`, import.meta.url);
const title = name => { const [year, p] = name.split('_p'), [, n, part] = /(\d+)(\w?)/.exec(p); return `IMO ${year}, problem ${n}${part ? ` (${part})` : ''}`; };
const seconds = ms => ms < 995 ? `${(ms / 1000).toFixed(2)} s` : `${(ms / 1000).toFixed(1)} s`;

/* ---- a proof, ready to be shown: its nodes are the clauses of the problem, the deductions and the goal ---- */

function prepare({ proof, auxiliary }, definitions) {
  const problem = parse(proof.problem, definitions), added = new Set(auxiliary.flatMap(a => a.split('=')[0].trim().split(/\s+/)));
  const made = new Map(problem.clauses.flatMap((c, k) => c.made.map(p => [p, k])));
  const nodes = problem.clauses.map(clause => ({ kind: clause.made.some(p => added.has(p)) ? 'added' : 'given', row: 'given', html: sentence(clause), shapes: clause.calls.flatMap(c => shapesOfCall(c).map(s => [...s, look(c)])), from: [], points: clause.made }));
  const place = [], origin = list => [...new Set(list.map(([i]) => place[i]))], claims = [];
  for (const step of proof.steps) {
    if (step.rule === 'given') { place.push(max(...step.points.filter(p => made.has(p)).map(p => made.get(p)))); continue; }
    const [html, marks] = claim(step.claim); claims.push(step.claim);
    place.push(nodes.push({ kind: 'step', row: step.rule, html, why: theorems[step.rule] ?? step.rule, marks, shapes: shapesOfStep(step), from: origin(step.premises.flatMap(p => p.from)) }) - 1);
  }
  nodes.push({ kind: 'goal', row: 'goal', html: statement(problem.goal), marks: claim(proof.goal[0].claim)[1], shapes: shapesOfFact(problem.goal), from: origin(proof.goal.flatMap(g => g.from)) });
  // When things happen: the hypotheses one by one, then the points the search added, then the deductions
  const own = nodes.filter(n => n.kind === 'given').length, extra = problem.clauses.length - own, steps = nodes.length - own - extra - 1, each = min(.42, 3.6 / own), pace = clamp(17 / steps, .5, 1.15);
  let t = .3; nodes.forEach((n, k) => { if (n.kind === 'added' && nodes[k - 1].kind === 'given') t += .8; if (n.kind === 'step' && nodes[k - 1].kind !== 'step') t += .9; if (n.kind === 'goal') t += .3; n.t = t; t += n.kind === 'given' ? each : n.kind === 'added' ? .7 : pace; });

  // Turned so that the second and third points lie on a level with the first above, and scaled to size one
  const names = problem.points, [a, b, c] = names.map(p => proof.points[p]); let turn = -atan2(c[1] - b[1], c[0] - b[0]);
  if (sin(turn) * (a[0] - b[0]) + cos(turn) * (a[1] - b[1]) < 0) turn += PI;
  const at = Object.fromEntries(names.map(p => { const [x, y] = proof.points[p]; return [p, [cos(turn) * x - sin(turn) * y, sin(turn) * x + cos(turn) * y]]; })), xs = names.map(p => at[p][0]), ys = names.map(p => at[p][1]), size = max(max(...xs) - min(...xs), max(...ys) - min(...ys));
  for (const p of names) at[p] = at[p].map(v => v / size);
  const free = new Set(problem.clauses.filter(k => k.calls.every(q => q.fresh.length === q.params.length)).flatMap(k => k.made));
  const loose = [...free].map(p => at[p]), room = min(.6, ...loose.flatMap((p, i) => loose.slice(0, i).map(q => hypot(p[0] - q[0], p[1] - q[1]))));
  return { nodes, names, added, at, free, room, claims, facts: problem.clauses.flatMap(k => k.calls.flatMap(q => q.facts)), rows: ['given', ...new Set(nodes.filter(n => n.kind === 'step').map(n => n.row))], own, extra, steps, pace, end: t + 5 };
}

/* ---- geometry of the shapes ---- */

function circle([kind, names], P) {
  const a = P(names[0]), b = P(names[1]); if (kind === 'about') return [a[0], a[1], hypot(b[0] - a[0], b[1] - a[1]), atan2(b[1] - a[1], b[0] - a[0])];
  const c = P(names[2]), bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1], d = 2 * (bx * cy - by * cx), u = (cy * (bx * bx + by * by) - by * (cx * cx + cy * cy)) / d, v = (bx * (cx * cx + cy * cy) - cx * (bx * bx + by * by)) / d;
  return [a[0] + u, a[1] + v, hypot(u, v), atan2(-v, -u)];
}
const distance = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
function ends(names, P) { const p = names.map(P); let best = [p[0], p[1]]; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) if (distance(p[i], p[j]) > distance(...best)) best = [p[j], p[i]]; return best; }
// Scale and shift that fit the points, and the circles unless they would make the rest small, into a box
function fit(names, shapes, P, w, h, pad) {
  const inside = names.map(P); let view;
  const frame = points => { const xs = points.map(p => p[0]), ys = points.map(p => p[1]), l = min(...xs), r = max(...xs), b = min(...ys), t = max(...ys), k = min((w - 2 * pad) / (r - l), (h - 2 * pad) / (t - b)); return [k, w / 2 - k * (l + r) / 2, h / 2 + k * (b + t) / 2]; };
  view = frame(inside);
  for (const s of shapes) if (s[0] === 'about' || s[0] === 'through') { const [x, y, r] = circle(s, P), corners = [[x - r, y - r], [x + r, y + r]], next = frame([...inside, ...corners]); if (next[0] > .62 * view[0]) { inside.push(...corners); view = next; } }
  return view;
}

/* ---- the page ---- */

export default async function (host) {
  const { problems, definitions } = await fetch(asset('problems.json')).then(r => r.json());
  host.insertAdjacentHTML('beforeend', `<div class="stage"></div>
    <div class="paper"><div><p class="name"></p><p class="aim"></p><ol tabindex="0" aria-label="The proof, step by step"></ol></div></div>
    <div class="score"></div>
    <div class="strip"><p></p><div role="group" aria-label="The 30 problems of IMO-AG-30">${problems.map(([name]) => `<button type="button" aria-pressed="false" title="${title(name)}" disabled><svg viewBox="0 0 40 40" aria-hidden="true"></svg><span><i>20</i>${name.slice(2).replace('_p', '/')}</span><b class="visually-hidden">, ${title(name)}</b></button>`).join('')}</div></div>`);
  const $ = q => host.querySelector(q), [name, goal, list, count] = ['.name', '.aim', 'ol', '.strip p'].map($), buttons = [...host.querySelectorAll('.strip button')];

  /* The worker proves the problems one after another while the figure is on the screen */
  const worker = new Worker(new URL('./porism/worker.js', import.meta.url), { type: 'module' }), first = problems.findIndex(p => p[0] === '2011_p6'), slow = problems.findIndex(p => p[0] === '2021_p3');
  const queue = [first, ...problems.keys()].filter((k, i, all) => all.indexOf(k) === i && k !== slow).concat(slow), proofs = []; let busy = false, watched = false, total = 0;
  const more = () => { if (busy || !watched || !queue.length) return; busy = true; const id = queue.shift(); buttons[id].classList.add('working'); worker.postMessage({ id, name: problems[id][0], text: problems[id][1] }); };
  let begin, fail; const begun = new Promise((yes, no) => { begin = yes; fail = no; });
  worker.onerror = fail;
  worker.onmessage = ({ data }) => {
    busy = false; if (data.status !== 'proved') return fail(new Error(data.message ?? data.status));
    const { id, time } = data, p = proofs[id] = prepare(data, definitions), button = buttons[id]; p.time = time; total += time; p.id = id;
    button.classList.remove('working'); button.disabled = false; button.title = `${title(problems[id][0])}: proved in ${seconds(time)}`; button.lastChild.textContent = `, ${button.title}`;
    const P = q => p.at[q], shapes = p.nodes.filter(n => n.kind === 'given' || n.kind === 'added').flatMap(n => n.shapes), [k, x, y] = fit(p.names, shapes, P, 40, 40, 3), Q = q => { const [u, v] = P(q); return [x + k * u, y - k * v]; }, f = v => v.toFixed(1);
    button.firstChild.innerHTML = `<path pathLength="1" d="${shapes.map(s => { if (s[0] === 'line') { const [a, b] = ends(s[1], Q); return `M${a.map(f)}L${b.map(f)}`; } const [cx, cy, r] = circle(s, Q); return `M${f(cx - r)},${f(cy)}a${f(r)},${f(r)} 0 1 1 ${f(2 * r)},0a${f(r)},${f(r)} 0 1 1 ${f(-2 * r)},0`; }).join('')}"/>`;
    const done = proofs.filter(Boolean).length; count.textContent = done < 30 ? `Olympiad problems proved in this page: ${done} of 30, in ${seconds(total)}` : `All 30 olympiad problems proved in this page, in ${seconds(total)}`;
    if (now === undefined) show(id); begin(); more();
  };

  /* What is on show: a proof, its time, and the step under the pointer, if any */
  let now, proof, T = 0, focus = null, figure, at, home, views, labels, trail, picked = null, calmness = 1;
  const X = p => { const i = figure.index.get(p); return [figure.x[i], figure.x[i + 1]]; }, W = p => { const [x, y] = X(p); return [views[1] + views[0] * x, views[2] - views[0] * y]; };
  const reached = () => { let k = -1; while (k + 1 < proof.nodes.length && proof.nodes[k + 1].t <= T) k++; return k; };
  const live = () => focus ?? reached();
  // The free points lead and the others follow, unless a constructed point is dragged that they alone determine
  const firm = p => proof.free.has(p) ? 1e-4 : 1, loose = p => 1;
  const pull = (i, dx, dy) => figure.move(x => { x[i] += dx; x[i + 1] += dy; }, holds);
  const holds = () => proof.claims.every(c => defect(c, X) < .02);

  function show(id) {
    now = id; proof = proofs[id]; T = motion.still ? proof.end - 4.9 : 0; focus = picked = null; labels = new Map(); trail = []; line = -1;
    figure = compass(proof.names, proof.facts, proof.at); figure.ease(firm); home = Float64Array.from(figure.x); views = stage.w ? fit(proof.names, shapes(), X, stage.w, stage.h - 16, pad()) : [1, 0, 0];
    name.innerHTML = `<b>${title(problems[id][0])}</b><span>proved here in ${seconds(proof.time)}${proof.extra ? `, with ${proof.extra === 1 ? 'one point' : `${['two', 'three', 'four'][proof.extra - 2]} points`} added` : ''}</span>`; goal.innerHTML = `Show: ${proof.nodes.at(-1).html}.`;
    list.innerHTML = proof.nodes.map((n, k) => `<li class="${n.kind}" data-k="${k}"><span class="n">${n.kind === 'goal' ? '∎' : k + 1}</span><span class="c">${n.html}</span><span class="w">${n.kind === 'step' ? n.why : n.kind === 'added' ? 'added by the search' : n.kind === 'goal' ? 'as required' : ''}</span></li>`).join(''); list.scrollTop = 0;
    buttons.forEach((b, k) => { b.setAttribute('aria-pressed', k === id); b.tabIndex = k === id ? 0 : -1; }); stage.redraw(); score.redraw();
  }
  const shapes = () => proof.nodes.filter(n => n.kind === 'given' || n.kind === 'added').flatMap(n => n.shapes);
  const pad = () => stage.w < 480 ? 30 : 46;

  /* The list follows the proof, unless someone is reading it */
  let line = -1, reading = false;
  function follow(dt) {
    const k = live(); if (k !== line) { line = k; [...list.children].forEach((li, i) => { li.classList.toggle('now', i === k); li.classList.toggle('past', i < k); }); }
    if (reading || k < 0) return; const li = list.children[k], aim = clamp(li.offsetTop + li.offsetHeight / 2 - list.clientHeight * .55, 0, list.scrollHeight - list.clientHeight); if (abs(aim - list.scrollTop) > .5) list.scrollTop += (aim - list.scrollTop) * (dt ? 1 - exp(-dt * 7) : 1) + .5 * Math.sign(aim - list.scrollTop);
  }
  const pick = k => { focus = k; stage.redraw(); score.redraw(); follow(0); };
  list.addEventListener('pointerover', e => { const li = e.target.closest('li'); if (li && e.pointerType === 'mouse') { reading = true; pick(+li.dataset.k); } });
  list.addEventListener('pointerleave', () => { reading = false; pick(null); });
  list.addEventListener('click', e => { const li = e.target.closest('li'); if (li) { T = proof.nodes[+li.dataset.k].t + .3; pick(null); } });
  list.addEventListener('keydown', e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); pick(clamp(live() + d, 0, proof.nodes.length - 1)); } }); list.addEventListener('blur', () => focus !== null && pick(null));
  $('.strip div').addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(buttons.indexOf(b)); });
  $('.strip div').addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); let k = buttons.indexOf(document.activeElement); do k = (k + d + 30) % 30; while (buttons[k].disabled); show(k); buttons[k].focus(); });

  /* ---- the figure ---- */

  const stage = mount($('.stage'), fig => {
    const near = p => { let best = null, least = p.type === 'touch' ? 30 : 20; for (const q of proof?.names ?? []) { const d = distance(W(q), [p.x, p.y]); if (d < least && proof.nodes.some(n => n.points?.includes(q) && n.t < T)) [least, best] = [d, q]; } return best; };
    const draw = (g, s, color, width, t = 1, dash) => {
      if (s[0] === 'area') { const p = s[1].map(W); g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.closePath(); g.globalAlpha *= t; const a = g.globalAlpha; g.globalAlpha = a * .13; fill(g, color); g.globalAlpha = a; stroke(g, color, width); return; }
      if (s[0] === 'line') { const [a, b] = ends(s[1], W); partial(g, [a, b], t); } else { const [x, y, r, from] = circle(s, W); if (!(r < 6000)) return; g.beginPath(); g.arc(x, y, r, from, from + TAU * clamp(t, .0001)); }
      stroke(g, color, width, dash);
    };
    // Where two lines meet, if that is on the figure
    const meet = ([a, b], [c, d]) => { const [p, q, r, s] = [a, b, c, d].map(W), u = [q[0] - p[0], q[1] - p[1]], v = [s[0] - r[0], s[1] - r[1]], z = u[0] * v[1] - u[1] * v[0]; if (abs(z) < 1e-6) return null; const k = ((r[0] - p[0]) * v[1] - (r[1] - p[1]) * v[0]) / z, x = p[0] + k * u[0], y = p[1] + k * u[1]; return x > 4 && y > 4 && x < fig.w - 4 && y < fig.h - 4 ? [x, y] : null; };
    // The notation of a geometer: equal angles, equal lengths, right angles, parallels
    function mark(g, marks, color, t) {
      const middle = ([a, b]) => { const p = W(a), q = W(b); return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, atan2(q[1] - p[1], q[0] - p[0])]; }, lines = [];
      if (marks.line) lines.push(marks.line); if (marks.segments) lines.push(...marks.segments.flat()); if (marks.equal) lines.push(...marks.equal); if (marks.parallel) lines.push(...marks.parallel); if (marks.right) lines.push(...marks.right);
      lines.forEach(l => draw(g, ['line', l], color, 2.2, t));
      marks.equal?.forEach(s => { const [x, y, a] = middle(s); for (const d of [-2.5, 2.5]) { seg(g, x + d * cos(a) - 6 * sin(a), y + d * sin(a) + 6 * cos(a), x + d * cos(a) + 6 * sin(a), y + d * sin(a) - 6 * cos(a)); stroke(g, color, 1.5); } });
      marks.parallel?.forEach((s, i) => { let [x, y, a] = middle(s); const other = middle(marks.parallel[0])[2]; if (i && cos(a - other) < 0) a += PI; head(g, x + 5 * cos(a), y + 5 * sin(a), a, 11, color); });
      if (marks.right) { const v = meet(...marks.right); if (v) { const [u, w] = marks.right.map(s => { const [x, y, a] = middle(s); return distance([x, y], v) > 2 ? atan2(y - v[1], x - v[0]) : a; }), r = 11; g.beginPath(); g.moveTo(v[0] + r * cos(u), v[1] + r * sin(u)); g.lineTo(v[0] + r * (cos(u) + cos(w)), v[1] + r * (sin(u) + sin(w))); g.lineTo(v[0] + r * cos(w), v[1] + r * sin(w)); stroke(g, color, 1.5); } }
      marks.angles?.forEach(([m, p]) => {
        const v = meet(m, p); [m, p].forEach(s => draw(g, ['line', s], fade(color, .55 * t), 1.4)); if (!v) return;
        const arm = s => { const [a, b] = s.map(W), far = distance(a, v) > distance(b, v) ? a : b; return [atan2(far[1] - v[1], far[0] - v[0]), distance(far, v)]; }, [from, l] = arm(m), [to, k] = arm(p), r = clamp(min(l, k) * .45, 14, 34);
        const sweep = ((from - to) % PI + PI) % PI; g.beginPath(); g.moveTo(...v); g.arc(v[0], v[1], r * easeOut(t), from, from - sweep, true); g.closePath(); g.save(); g.globalAlpha *= .28; fill(g, color); g.restore(); g.beginPath(); g.arc(v[0], v[1], r * easeOut(t), from, from - sweep, true); stroke(g, color, 1.6);
        const a = from - sweep / 2, d = r + 18; busy.push([v[0] + d * cos(a), v[1] + d * sin(a)]); text(g, `${(sweep * 180 / PI).toFixed(1)}°`, v[0] + d * cos(a), v[1] + d * sin(a), { size: 12.5, color: C.ink, halo: fig.ground });
      });
    }
    // One label at a time looks for a freer place; each of them turns about its point to get there
    let turnOf = 0, busy = [], chosen = null;
    function place(all) {
      const ink = q => { const c = W(q), out = []; for (const s of all) { if (s[0] === 'line') { const [a, b] = ends(s[1], W), n = ceil(distance(a, b) / 6); for (let i = 0; i <= n; i++) { const p = [lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]; if (distance(p, c) < 36) out.push(p); } } else { const [x, y, r] = circle(s, W), n = min(400, ceil(TAU * r / 6)); if (abs(distance([x, y], c) - r) < 36) for (let i = 0; i < n; i++) { const p = [x + r * cos(TAU * i / n), y + r * sin(TAU * i / n)]; if (distance(p, c) < 36) out.push(p); } } } return out; };
      const find = q => {
        const c = W(q), near = ink(q), others = proof.names.filter(p => p !== q); let best = null, most = -100; const old = labels.get(q);
        for (const reach of [15, 19]) for (let i = 0; i < 24; i++) {
          const a = i * PI / 12, p = [c[0] + reach * cos(a), c[1] + reach * sin(a)]; let clear = 30; for (const s of near) clear = min(clear, distance(s, p)); for (const o of others) { clear = min(clear, 1.1 * distance(W(o), p)); const l = labels.get(o); if (l) clear = min(clear, .62 * distance([W(o)[0] + l.reach * cos(l.to), W(o)[1] + l.reach * sin(l.to)], p)); }
          for (const b of busy) clear = min(clear, hypot((b[0] - p[0]) * .62, b[1] - p[1]) - 7);
          if (p[0] < 10 || p[1] < 10 || p[0] > fig.w - 10 || p[1] > fig.h - 10) clear -= 20; if (old && old.reach === reach && old.to === a) clear += 2.5; if (clear > most + .5) [most, best] = [clear, [a, reach]];
        }
        if (old) [old.to, old.reach] = best; else labels.set(q, { angle: best[0], far: best[1], to: best[0], reach: best[1] });
      };
      if (labels.size < proof.names.length) proof.names.forEach(find); else for (let i = 0; i < 3; i++) find(proof.names[turnOf++ % proof.names.length]);
    }
    fig.canvas.addEventListener('touchstart', e => { const r = fig.canvas.getBoundingClientRect(), p = e.touches[0]; if (near({ x: p.clientX - r.left, y: p.clientY - r.top, type: 'touch' })) e.preventDefault(); }, { passive: false });

    return {
      visible(on) { watched = on; more(); },
      layout(w, h) { if (proof) { views = fit(proof.names, shapes(), X, w, h - 16, pad()); labels.clear(); } },
      step(dt, t) {
        if (!proof) return;
        if (focus === null && !picked) { T += dt; if (T > proof.end) { let k = now; do k = (k + 1) % 30; while (!proofs[k]); show(k); return; } }
        calmness = clamp(calmness + (fig.pointer.inside || focus !== null ? dt * 3 : -dt * .8), 0, 1);
        // The figure drifts through its possible shapes: what was free wanders, what was constructed follows
        if (!picked && calmness < 1 && T > proof.nodes[proof.own - 1].t) {
          proof.phase = (proof.phase ?? 0) + dt * (1 - calmness); const s = proof.phase, k = .11 * proof.room * min(1, s / 3);
          figure.move(x => proof.names.forEach((p, i) => { const free = proof.free.has(p), u = home[2 * i] + (free ? k * sin(s * .53 + i * 2.1) : 0), v = home[2 * i + 1] + (free ? k * sin(s * .41 + i * 1.3) : 0), q = free ? 1 : .02; x[2 * i] += clamp((u - x[2 * i]) * q, -.004, .004); x[2 * i + 1] += clamp((v - x[2 * i + 1]) * q, -.004, .004); }), holds);
        }
        if (!picked) { const aim = fit(proof.names, shapes(), X, fig.w, fig.h - 16, pad()), q = 1 - exp(-dt * (aim[0] < views[0] ? 5 : 1.4)); views = views.map((v, i) => lerp(v, aim[i], q)); }
        trail.push(Float32Array.from(figure.x)); if (trail.length > 70) trail.shift(); follow(dt);
      },
      down(p) {
        picked = proof && near(p); if (!picked) return false; figure.ease(firm); if (proof.free.has(picked)) return true;
        const i = figure.index.get(picked), [x, y] = [figure.x[i], figure.x[i + 1]], moves = [[.004, 0], [0, .004]].some(([dx, dy]) => { pull(i, dx, dy); const far = hypot(figure.x[i] - x, figure.x[i + 1] - y); pull(i, x - figure.x[i], y - figure.x[i + 1]); return far > .0008; }); if (!moves) figure.ease(loose);
      },
      move(p) {
        fig.canvas.style.cursor = picked ? 'grabbing' : near(p) ? 'grab' : ''; if (!picked) return;
        const i = figure.index.get(picked), u = (p.x - views[1]) / views[0], v = (views[2] - p.y) / views[0];
        for (let k = 0; k < 4; k++) { const dx = u - figure.x[i], dy = v - figure.x[i + 1], d = hypot(dx, dy); if (d < 1e-4) break; const s = min(.6, .05 / d); if (!pull(i, dx * s, dy * s) && !pull(i, dx * s / 4, dy * s / 4)) break; }
        home = Float64Array.from(figure.x); proof.phase = 0;
      },
      up() { picked = null; figure.ease(firm); },
      key(e) { // the same with the keyboard: the space bar chooses a free point, the arrows move it
        if (!proof) return false; const free = proof.names.filter(q => proof.free.has(q)), way = { ArrowLeft: [-9, 0], ArrowRight: [9, 0], ArrowUp: [0, -9], ArrowDown: [0, 9] }[e.key];
        if (e.key === ' ') { e.preventDefault(); chosen = free[(free.indexOf(chosen) + 1) % free.length]; return; } if (!way || !free.length) return false; if (!free.includes(chosen)) chosen = free[0];
        const [x, y] = W(chosen); picked = chosen; figure.ease(firm); this.move({ x: x + way[0], y: y + way[1] }); this.up();
      },
      draw(g) {
        if (!proof) { text(g, 'Loading the prover', fig.w / 2, fig.h / 2, { size: 15, style: 'italic', color: C.ink3 }); return; }
        const k = live(), { nodes } = proof, all = shapes().filter((s, i, a) => a.findIndex(q => q[0] === s[0] && q[1].join() === s[1].join()) === i); place(all); busy = [];
        if (trail.length > 2) for (const q of proof.names) { const i = figure.index.get(q); for (let part = 0; part < 3; part++) { g.beginPath(); for (let j = floor(trail.length * part / 3); j <= min(trail.length - 1, floor(trail.length * (part + 1) / 3)); j++) { const x = views[1] + views[0] * trail[j][i], y = views[2] - views[0] * trail[j][i + 1]; j === floor(trail.length * part / 3) ? g.moveTo(x, y) : g.lineTo(x, y); } stroke(g, fade(C.ink, .06 + .08 * part), 2.5); } }
        // The hypotheses, drawn in their order
        const done = focus !== null ? Infinity : T, seen = new Set();
        for (const order of ['weak', 'dashed', 'strong']) for (const n of nodes) if (n.kind === 'given' || n.kind === 'added') for (const s of n.shapes) { const key = s[0] + s[1].join(); if (s[2] !== order || seen.has(key)) continue; seen.add(key); const t = span(done, n.t, n.t + .8); if (t) draw(g, s, n.kind === 'added' ? C.c2 : order === 'strong' ? C.ink : fade(C.ink, C.dark ? .42 : .46), order === 'strong' ? 1.7 : n.kind === 'added' ? 1.4 : 1, t, order === 'dashed' ? [3, 4] : undefined); }
        // The step at hand, and the one before it on its way out
        for (const [i, alpha] of focus !== null ? [[k, 1]] : [[k - 1, 1 - span(T - nodes[k]?.t, 0, .3)], [k, 1]]) {
          const n = nodes[i]; if (!n || alpha <= 0 || (n.kind !== 'step' && n.kind !== 'goal' && focus === null)) continue;
          const t = focus !== null ? 1 : clamp((T - n.t) / .35), color = n.kind === 'goal' ? C.c3 : n.kind === 'added' ? C.c2 : n.kind === 'given' ? C.ink : C.c1;
          g.save(); g.globalAlpha = alpha; for (const s of n.shapes) draw(g, s, color, n.kind === 'goal' ? 2.6 : 1.8, s[0] === 'area' ? t : ease(t)); if (n.marks) mark(g, n.marks, color, ease(t)); g.restore();
        }
        for (const q of proof.names) {
          const n = nodes.find(m => m.points?.includes(q)), t = span(done, n.t, n.t + .4); if (!t) continue; const [x, y] = W(q), l = labels.get(q), color = n.kind === 'added' ? C.c2 : C.ink, on = picked === q || (!picked && fig.pointer.inside && near(fig.pointer) === q) || (chosen === q && document.activeElement === fig.canvas);
          const glide = motion.still ? 1 : .12; l.angle += atan2(sin(l.to - l.angle), cos(l.to - l.angle)) * glide; l.far += (l.reach - l.far) * glide; if (on) { disc(g, x, y, 11); fill(g, fade(color, .14)); } disc(g, x, y, (on ? 4.6 : 3.6) * t); fill(g, fig.ground); stroke(g, color, 1.6); g.globalAlpha = t; tex(g, label(q), x + l.far * cos(l.angle), y + l.far * sin(l.angle), { size: fig.w < 480 ? 14 : 16.5, color, halo: fade(fig.ground, .85), width: 3 }); g.globalAlpha = 1;
        }
        text(g, fig.w < 480 ? 'Drag any point' : 'Drag any point: the hypotheses stay true, and the proof with them.', 20, fig.h - 18, { size: 13.5, style: 'italic', align: 'left', color: C.ink3, halo: fig.ground });
      },
      hover: true,
    };
  }, { focus: 'The figure of the theorem. The space bar chooses a point, the arrow keys move it, and the hypotheses stay true.' });

  /* ---- the score ---- */

  const score = mount($('.score'), fig => {
    let left = 0, right = 0, top = 0, row = 0; const names = { given: 'hypotheses' };
    const spot = k => { const n = proof.nodes[k]; return [lerp(left, right, (k + .5) / proof.nodes.length), top + row * (n.kind === 'goal' ? proof.rows.length - 1 : proof.rows.indexOf(n.row))]; };
    const measure = g => { const small = fig.w < 620; g.font = font(small ? 11 : 13); left = small ? max(...proof.rows.map(r => g.measureText(names[r] ?? theorems[r]).width)) + 26 : 178; right = fig.w - (small ? 8 : 24); top = small ? 14 : 22; row = min(small ? 13 : 18, (fig.h - 2 * top) / max(1, proof.rows.length - 1)); top = (fig.h - row * (proof.rows.length - 1)) / 2; };
    const thread = (g, a, b) => { const [x, y] = spot(a), [u, v] = spot(b), m = (u - x) * .5; g.moveTo(x, y); g.bezierCurveTo(x + m, y, u - m, v, u, v); };
    const hit = p => { if (!proof || p.x < left - 8) return null; const k = clamp(floor((p.x - left) / (right - left) * proof.nodes.length), 0, proof.nodes.length - 1); return k; };
    return {
      move(p) { const k = hit(p); if (k === null) return pick(null); if (p.down || p.type === 'mouse') pick(k); if (p.down) T = proof.nodes[k].t + .3; },
      down(p) { const k = hit(p); if (k !== null) { T = proof.nodes[k].t + .3; pick(k); } }, up(p) { if (p.type !== 'mouse') pick(null); }, leave() { pick(null); },
      draw(g) {
        if (!proof) return; measure(g); const { nodes, rows } = proof, k = live(), size = fig.w < 620 ? 11 : 13;
        rows.forEach((r, i) => { const y = top + i * row, on = nodes[k]?.row === r; seg(g, left, y, right, y); stroke(g, C.rule, 1); text(g, names[r] ?? theorems[r], left - (size < 12 ? 10 : 14), y, { size, align: 'right', color: on ? C.ink : C.ink3 }); });
        // Everything the step at hand rests on
        const need = new Set(), visit = i => { if (!need.has(i)) { need.add(i); nodes[i].from.forEach(visit); } }; if (k >= 0) visit(k);
        g.beginPath(); nodes.forEach((n, i) => { if (i <= k || focus !== null) n.from.forEach(j => thread(g, j, i)); }); stroke(g, fade(C.ink, focus !== null ? .06 : .13), 1);
        if (k >= 0) {
          g.beginPath(); need.forEach(i => i !== k && nodes[i].from.forEach(j => thread(g, j, i))); stroke(g, fade(C.ink, .26), 1);
          const n = nodes[k], color = n.kind === 'goal' ? C.c3 : C.c1, t = focus !== null ? 1 : clamp((T - n.t) / .4);
          for (const j of n.from) { const [x, y] = spot(j), [u, v] = spot(k), m = (u - x) * .5, path = []; for (let i = 0; i <= 24; i++) { const s = i / 24, r = 1 - s; path.push([r * r * r * x + 3 * r * r * s * (x + m) + 3 * r * s * s * (u - m) + s * s * s * u, r * r * r * y + 3 * r * r * s * y + 3 * r * s * s * v + s * s * s * v]); } partial(g, path, ease(t)); stroke(g, color, 1.4); }
        }
        nodes.forEach((n, i) => {
          const [x, y] = spot(i), here = i === k, past = i <= k, color = n.kind === 'added' ? C.c2 : n.kind === 'goal' ? C.c3 : here && n.kind === 'step' ? C.c1 : C.ink;
          if (here) { disc(g, x, y, 9); fill(g, fade(color, .18)); }
          disc(g, x, y, here ? 4.6 : past ? 3.2 : 2.6); if (past || (focus !== null && need.has(i))) fill(g, here || need.has(i) || n.kind !== 'step' ? color : fade(C.ink, .55)); else { fill(g, fig.ground); stroke(g, C.edge, 1); }
        });
      },
    };
  });
  return begun;
}
