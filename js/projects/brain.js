// Network Brain: who belongs together, who connects the others, who is slipping away. The project's graph engine, in plain JavaScript,
// runs on a synthetic network in this page. Every step it takes is played back in space, on the matrix of all ties and on the row of people.
import { mount, motion } from '../figure.js';
import { C, PI, TAU, abs, box, ceil, clamp, cos, disc, ease, easeOut, exp, fade, fill, floor, hypot, lerp, line, max, min, range, rng, round, seg, sin, smooth, sqrt, stroke, text } from '../draw.js';
import { betweenness, cadence, forces, introductions, louvain, modularity, near, network, points, reach, search, weakPoints, weight } from './brain/graph.js';

const drawing = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const modes = [
  { key: 'paths', name: 'Shortest paths', how: 'breadth-first search', ask: 'How far is everyone?', run: 6, rest: 10, pitch: .22, zoom: 1, row: 'everyone in the order the search reached them: arcs are ties, bars count the steps', d: 'M5 20.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4M19 7.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4M6.3 17l3.2-4.5 4 2.2 4.4-7.4' },
  { key: 'groups', name: 'Communities', how: 'the Louvain method', ask: 'Who belongs together?', run: 9, rest: 6, pitch: .28, zoom: 1.08, row: 'everyone by group: arcs are ties, bars add up how strong a person’s ties are', d: 'M8 12.500a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9M17.5 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6M14 20.500a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7' },
  { key: 'brokers', name: 'Brokers', how: 'Brandes’ algorithm', ask: 'Who connects the others?', run: 7, rest: 10, pitch: .5, zoom: 1, row: 'everyone by rank: arcs are ties, bars are the share of shortest paths through a person', d: 'M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4M10 12H4.500M14 12h5.500M10.5 10.6 5.5 6M10.5 13.4 5.5 18M13.5 10.600l5-4.600M13.5 13.400l5 4.6' },
  { key: 'weak', name: 'Weak points', how: 'Hopcroft and Tarjan', ask: 'Where would it break?', run: 11, rest: 13, pitch: .24, zoom: 1.08, row: 'everyone in the order of the walk: arcs are ties, bars show how long the thread had become', d: 'M10 14.5 7.5 17a3.2 3.2 0 0 1-4.5-4.500L6 9.500M14 9.5 16.5 7a3.2 3.2 0 0 1 4.5 4.500L18 14.500M9.5 5.5 9 3M5.5 6.500l-2-1.500M14.5 18.500l.5 2.500M18.5 17.500l2 1.5' },
  { key: 'intros', name: 'Introductions', how: 'friends in common', ask: 'Who should meet?', run: 4, rest: 15, pitch: .26, zoom: 1.08, row: 'everyone by group: dashed arcs are ties worth making, bars count friends of friends', d: 'M6 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M18 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5M2 17c.3-3 1.7-4.5 4-4.500s3.7 1.5 4 4.500M14 17c.3-3 1.7-4.5 4-4.500s3.7 1.5 4 4.500M10 7h1M13 7h1' },
  { key: 'health', name: 'Health', how: 'exponential decay', ask: 'Who is slipping away?', run: 0, rest: 26, pitch: .86, zoom: 1, row: 'everyone by ring: above, the points that are left; below, the days since the last contact', d: 'M3 4v16h18M5.5 7c.8 5 2.5 8 5 9V8.500c.8 4 2.3 6.5 4.5 7.500v-5.500c.8 2.5 2 4.5 4 5.5' },
];

export default async function (host) {
  // How long an algorithm takes in this browser: once the code is warm, it runs again and again for a few milliseconds
  const timed = f => { const lap = least => { let k = 0, t = 0; const from = performance.now(); do { f(); k++; t = performance.now() - from; } while (t < least && k < 2000); return t / k; }; lap(3); return lap(6); }, took = ms => ms < .1 ? `${max(1, round(ms * 1000))} µs` : `${Number(ms.toPrecision(2))} ms`, cost = [];
  const G = network(), n = G.n, m = G.m, people = range(n), ties = [], tieOf = new Map(), rand = rng(11); for (const i of people) for (let e = G.offsets[i]; e < G.offsets[i + 1]; e++) if (G.targets[e] > i) { tieOf.set(i * n + G.targets[e], ties.length); ties.push([i, G.targets[e], G.weights[e]]); }
  const tie = (i, j) => tieOf.get(i < j ? i * n + j : j * n + i) ?? -1, person = i => `person ${i + 1}`, tones = () => [C.c1, C.c2, C.c3, C.c4, C.c5, C.c6, C.c7, C.c8], count = v => v.toLocaleString('en-US'), few = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], word = k => few[k] ?? String(k), list = a => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`;

  const found = louvain(G), moves = []; louvain(G, moves); const size = range(found.count, () => 0); found.community.forEach(c => size[c]++); const rank = range(found.count).sort((a, b) => size[b] - size[a] || a - b), group = Int8Array.from(found.community, c => rank.indexOf(c)), sizes = rank.map(c => size[c]);
  const Q = [], label0 = Int32Array.from(people); { const l = label0.slice(); Q.push(modularity(G, l)); for (const s of moves) { for (const p of s.people) l[p] = s.to; Q.push(modularity(G, l)); } }
  const share = betweenness(G), sums = [new Float32Array(n)]; betweenness(G, (s, sum) => sums.push(Float32Array.from(sum))); const best = people.toSorted((a, b) => share[b] - share[a] || a - b), top = share[best[0]], crest = max(...sums[n]);
  const weak = weakPoints(G), walk = []; weakPoints(G, walk); const cuts = people.filter(i => weak.cut[i]), bridge = new Set(weak.bridges.map(([a, b]) => tie(a, b))), depth = new Int16Array(n); for (const i of people.toSorted((a, b) => weak.found[a] - weak.found[b])) if (weak.parent[i] >= 0) depth[i] = depth[weak.parent[i]] + 1; const thread = []; { let d = 0; for (const [what] of walk) { if (what === 'find') d++; if (what === 'leave') d--; thread.push(d); } }
  const lost = v => { const left = new Set(people); left.delete(v); let parts = []; while (left.size) { const part = search(G, left.values().next().value, v).order; part.forEach(p => left.delete(p)); parts.push(part); } parts.sort((a, b) => b.length - a.length); return parts.slice(1).flat(); }, fragile = cuts.map(v => [v, lost(v)]).sort((a, b) => b[1].length - a[1].length || share[b[0]] - share[a[0]]);
  const intro = introductions(G, group), beyond = people.map(i => search(G, i).dist.reduce((s, d) => s + (d === 2), 0)), common = range(8, () => 0); introductions(G, group, 1e9, 1e9).pairs.forEach(p => common[min(7, p.common)]++);
  let source = best[0], wave, when, shells; const from = s => { source = s; wave = search(G, s); const level = range(wave.hops + 1, () => 0); wave.order.forEach(i => level[wave.dist[i]]++); const seen = level.map(() => 0); when = new Float32Array(n); for (const i of wave.order) { const d = wave.dist[i]; when[i] = d + .75 * seen[d]++ / level[d]; } shells = { level }; }; from(source);
  const facts = [() => `${wave.hops} steps`, () => `${found.count} groups`, () => `${n} searches`, () => `${cuts.length} people`, () => `${count(intro.considered)} pairs`, () => 'four rings, 14 to 90 days'], fact = k => facts[k]() + (cost[k] ? `, ${took(cost[k])}` : ''), speed = k => cost[k] ? `${took(cost[k])} in this browser` : '';

  host.insertAdjacentHTML('beforeend', `<div class="stage"></div><div class="paper"><div><p class="name"><b></b><span></span></p><p class="aim"></p><div class="matrix"></div></div></div><div class="score"></div>
    <div class="strip ledger six" role="group" aria-label="Algorithms">${modes.map((m, k) => `<button type="button" aria-pressed="false">${drawing(m.d)}<b>${m.name}</b><span>${m.how}</span><span>${fact(k)}</span></button>`).join('')}</div>`);
  const $ = q => host.querySelector(q), title = $('.name b'), note = $('.name span'), aim = $('.aim'), buttons = [...host.querySelectorAll('.ledger button')], figures = [];

  /* ---- the state that the three pictures share: how every person and every tie looks, and where each stands in the row ---- */

  const now = { size: new Float32Array(n).fill(1), glow: new Float32Array(n), ring: new Float32Array(n), hue: new Int8Array(n), bar: new Float32Array(n), seat: Float32Array.from(people), tie: new Float32Array(m), flash: new Float32Array(n) }, goal = { size: new Float32Array(n).fill(1), glow: new Float32Array(n), ring: new Float32Array(n), hue: new Int8Array(n), bar: new Float32Array(n), seat: Float32Array.from(people), tie: new Float32Array(m), tint: new Int8Array(m).fill(-1) };
  let mode = 1, u = 0, held = false, over = -1, pin = -1, quiet = 0, lines = [], spark = {}, order = people.slice(), gone = -1, loose = new Set(), apart = 0, demo = -1, show = null, clusters = [], stack = [], at = -1;
  const by = f => people.toSorted((a, b) => f(a) - f(b)), byGroup = by(i => group[i] * 1e4 - G.strength[i]), seatAll = o => { order = o; o.forEach((i, s) => goal.seat[i] = s); }, set = (i, size, hue, glow, ring = 0) => { goal.size[i] = size; goal.hue[i] = hue; goal.glow[i] = glow; goal.ring[i] = ring; }, route = i => { const r = [i]; while (r[0] !== wave.from) r.unshift(wave.parent[r[0]]); return r; };
  const sorted = (done, rest) => { const has = new Set(done); seatAll([...done, ...rest.filter(i => !has.has(i))]); };
  const say = (a, b, c) => { if (title.textContent !== a) title.textContent = a; if (note.textContent !== b) note.textContent = b; if (aim.textContent !== c) aim.textContent = c; };

  /* The life of the network: people on four rings, contacts that add points, points that halve with the cadence of the ring */
  const ring = new Int8Array(n), life = { day: 0, score: new Float64Array(n), last: new Float64Array(n), slack: Float64Array.from(people, () => .5 + 2 * rand() ** 2), log: [], comets: [], week: [], late: [] };
  by(i => -G.strength[i] - 5 * rand()).forEach((i, k) => ring[i] = k < 10 ? 0 : k < 50 ? 1 : k < 172 ? 2 : 3); const byRing = by(i => ring[i] * 1e4 + group[i] * 300 + i), seatIn = range(4, r => byRing.filter(i => ring[i] === r)), angle = new Float32Array(n), overdue = i => (life.day - life.last[i]) / cadence[ring[i]], decayed = i => life.score[i] * .5 ** ((life.day - life.last[i]) / cadence[ring[i]]);
  seatIn.forEach((list, r) => list.forEach((i, k) => angle[i] = k / list.length * TAU + r * .37));
  const meet = (i, kind) => { life.score[i] = min(100, decayed(i) + points[kind]); life.last[i] = life.day; life.log.push([life.day, i, points[kind]]); now.flash[i] = 1; };
  function oneDay(quick) {
    life.day++; for (const i of people) if (rand() < 1 / (cadence[ring[i]] * life.slack[i])) { const kind = ring[i] < 2 ? rand.pick(['one to one', 'call', 'message', 'event']) : rand.pick(['message', 'message', 'group', 'event', 'call']); quick ? meet(i, kind) : life.comets.push({ i, kind, t: 0 }); }
    if (life.day % 7 === 0) { life.week = people.filter(i => overdue(i) > 1).sort((a, b) => overdue(b) * weight[ring[b]] - overdue(a) * weight[ring[a]]).slice(0, 3); for (const i of life.week) quick ? meet(i, 'call') : life.comets.push({ i, kind: 'call', t: -.25 * life.week.indexOf(i), ping: true }); }
    life.late.push(people.reduce((s, i) => s + (overdue(i) > 1), 0)); if (life.late.length > 126) life.late.shift(); life.log = life.log.filter(e => life.day - e[0] < 126);
  }
  for (const i of people) { life.last[i] = -rand() * cadence[ring[i]]; life.score[i] = 20 + 30 * rand(); } for (let d = 0; d < 200; d++) oneDay(true);

  /* What each algorithm shows `p` of the way through its run, and in the rest that follows */
  const play = {
    paths(p, rest) {
      const front = p * (wave.hops + 1), seen = wave.order.filter(i => when[i] <= front), edge = seen.at(-1), hop = wave.dist[edge]; if (at !== seen.length) { at = seen.length; sorted(seen, order); quiet = 0; }
      for (const i of people) { const on = when[i] <= front, d = wave.dist[i]; set(i, i === source ? 2.3 : on ? 1.15 : .8, 0, on ? 1 - .125 * d : 0, i === source ? 1 : 0); goal.bar[i] = on ? d / wave.hops : 0; }
      ties.forEach(([i, j], k) => { const tree = wave.parent[j] === i ? j : wave.parent[i] === j ? i : -1, on = tree >= 0 && when[tree] <= front; goal.tint[k] = on ? 0 : -1; goal.tie[k] = on ? .8 - .1 * wave.dist[tree] : .07; });
      const far = wave.order.filter(i => wave.dist[i] >= wave.hops - 1), k = floor(rest / 2.6); if (p < 1) show = null; else { const to = over >= 0 ? over : pin >= 0 ? pin : far[(k * 7) % far.length]; if (show?.to !== to) show = { to, path: route(to), t: 0 }; }
      lines = [['step', hop], ['reached', `${seen.length}`], ['waiting', `${p < 1 ? wave.order.filter(i => when[i] <= front && wave.dist[i] === hop).length : 0}`]]; spark = { bars: shells.level.map((c, d) => d < hop || p === 1 ? c : d === hop ? wave.order.filter(i => when[i] <= front && wave.dist[i] === d).length : 0), top: max(...shells.level), foot: 'people at each step' };
      const mid = wave.dist[wave.order[floor(n / 2)]]; say('Shortest paths', speed(0), p < 1 ? `A wave leaves ${person(source)}: ${seen.length} people reached after ${word(hop)} ${hop === 1 ? 'step' : 'steps'}.` : `Everyone is within ${word(wave.hops)} steps of ${person(source)}, half of them within ${word(mid)}. Click a person to start from them.`);
    },
    groups(p) {
      const e = round(p * moves.length); if (at !== e) {
        if (e < at || at < 0) { play.label = label0.slice(); at = 0; order = by(i => (i * 97) % n); } for (; at < e; at++) for (const i of moves[at].people) play.label[i] = moves[at].to; quiet = 0;
        const inside = new Map(); for (const i of order) { const c = play.label[i]; if (!inside.has(c)) inside.set(c, []); inside.get(c).push(i); }
        clusters = [...inside.values()].map(members => { const votes = Array(8).fill(0); members.forEach(i => votes[group[i]]++); return { members, hue: votes.indexOf(max(...votes)) }; }).sort((a, b) => b.members.length - a.members.length || a.hue - b.hue); seatAll(clusters.flatMap(c => c.members));
        for (const { members, hue } of clusters) for (const i of members) { set(i, .8 + .45 * sqrt(G.strength[i] / 20), hue, members.length > 2 ? 1 : members.length > 1 ? .55 : 0); goal.bar[i] = G.strength[i] / 40; }
        ties.forEach(([i, j], k) => { const same = play.label[i] === play.label[j]; goal.tint[k] = same ? goal.hue[i] : -1; goal.tie[k] = same ? .5 : .085; });
      }
      lines = [['moves', e], ['groups', clusters.length], ['modularity', Q[e].toFixed(3)]]; spark = { line: Q, upto: e / (Q.length - 1), top: .72, foot: 'move by move' };
      say('Communities', speed(1), p < 1 ? 'Everyone starts alone. Each move takes a person, and later a whole group, to where the modularity gains the most.' : `Eight groups, found from the ties alone. A modularity of ${found.q.toFixed(3)} is far above the 0.3 that counts as clear structure.`);
    },
    brokers(p) {
      const k = round(p * n), sum = sums[k]; if (at !== k) { at = k; quiet = 0; seatAll(people.toSorted((a, b) => sum[b] - sum[a] || goal.seat[a] - goal.seat[b])); for (const i of people) { const v = sum[i] / crest; set(i, .9 + 2.1 * sqrt(v), group[i], .25 + .75 * smooth(v * 5)); goal.bar[i] = v; } if (p < 1 && k) now.flash[k - 1] = 1; ties.forEach(([i, j], e) => { const v = min(sum[i], sum[j]) / crest; goal.tint[e] = group[i] === group[j] ? group[i] : -1; goal.tie[e] = .1 + .6 * smooth(v * 3); }); }
      const lead = order[0]; lines = [['searches', k], ['in the lead', lead + 1], ['its share', `${(100 * sum[lead] / max(1, k) / (n - 2)).toFixed(1)}%`]]; spark = { lines: best.slice(0, 4).map(i => [sums.map((s, q) => q ? s[i] / q / (n - 2) : 0), group[i]]), upto: p, top: top * 1.7, foot: 'search by search' };
      say('Brokers', speed(2), p < 1 ? 'One search from every person, and for each the shortest paths that run through the others.' : `${(100 * top).toFixed(1)}% of all shortest paths between other people run through ${person(best[0])}. Remove a peak and they grow longer.`);
    },
    weak(p, rest) {
      const e = round(p * walk.length); if (at !== e) {
        if (e < at || at < 0) { play.seen = []; play.cut = new Set(); play.bridge = new Set(); stack = []; at = 0; }
        for (; at < e; at++) { const [what, a, b] = walk[at]; if (what === 'find') { stack.push(a); play.seen.push(a); now.flash[a] = .6; } else if (what === 'leave') stack.pop(); else if (what === 'bridge') { play.bridge.add(tie(a, b)); now.flash[a] = now.flash[b] = 1; } else if (what === 'cut') { play.cut.add(a); now.flash[a] = 1; } } quiet = 0; sorted(play.seen, order);
        const seen = new Set(play.seen), on = new Set(stack); for (const i of people) { set(i, play.cut.has(i) ? 1.5 : 1, play.cut.has(i) ? 1 : 0, play.cut.has(i) ? 1 : on.has(i) ? .8 : 0, play.cut.has(i) ? 1 : 0); goal.bar[i] = seen.has(i) ? (depth[i] + 1) / (max(...depth) + 1) : 0; }
        ties.forEach(([i, j], k) => { const tree = weak.parent[i] === j || weak.parent[j] === i, held = on.has(i) && on.has(j) && tree; goal.tint[k] = play.bridge.has(k) ? 1 : held ? 0 : -1; goal.tie[k] = play.bridge.has(k) ? 1 : held ? .85 : tree && seen.has(i) && seen.has(j) ? .22 : .08; });
      }
      // Then one weak point after the other is taken out, and whoever hangs on it drifts away
      const each = 3.6, k = floor(rest / each), q = rest % each, next = p < 1 ? -1 : pin >= 0 ? pin : fragile[k % 5][0]; if (next !== gone) { gone = next; loose = new Set(gone < 0 ? [] : lost(gone)); apart = 0; demo = u; } const s = pin >= 0 ? u - demo : q; apart = gone < 0 ? 0 : pin >= 0 ? ease((s - .5) / 1.2) : ease((s - .6) / 1.1) * (1 - ease((s - 2.9) / .6));
      lines = [['visited', play.seen.length], ['thread', stack.length], ['cut vertices', play.cut.size], ['bridges', play.bridge.size]]; spark = { line: thread, upto: p, top: max(...thread) * 1.05, foot: 'length of the thread' };
      say('Weak points', speed(3), p < 1 ? 'One walk through the whole network, unwinding a thread and winding it up again, finds every weak point.' : loose.size ? `Without ${person(gone)}, ${loose.size === 1 ? `${person([...loose][0])} would be` : `${word(loose.size)} people would be`} out of reach. ${pin < 0 ? 'Click anyone to take them out.' : ''}` : `Without ${person(gone)}, everyone can still reach everyone.`);
    },
    intros(p, rest) {
      const shown = round(p * intro.pairs.length), k = p < 1 ? -1 : floor(rest / 3) % 8, pair = k < 0 ? null : intro.pairs[k], id = shown * 100 + k; if (at !== id) {
        at = id; quiet = 0; seatAll(byGroup); demo = u; const friends = pair ? [...near(G, pair.a)].filter(f => near(G, pair.b).includes(f)) : []; show = pair ? { ...pair, friends } : null; const lit = new Set(friends);
        for (const i of people) { const own = pair && (i === pair.a || i === pair.b); set(i, own ? 2 : lit.has(i) ? 1.5 : 1, group[i], !pair || own || lit.has(i) ? 1 : .22, own ? 1 : 0); goal.bar[i] = beyond[i] / max(...beyond); }
        ties.forEach(([i, j], e) => { const own = pair && [[i, j], [j, i]].some(([a, b]) => (a === pair.a || a === pair.b) && lit.has(b)); goal.tint[e] = group[i] === group[j] ? group[i] : -1; goal.tie[e] = own ? 1 : pair ? .07 : .22; });
      }
      lines = [['pairs', count(round(p * intro.considered))], ['suggested', shown], ['at the top', `${intro.pairs[0].common} friends`]]; spark = { bars: common.map(c => sqrt(c)), top: sqrt(max(...common)), foot: 'by friends shared' };
      say('Introductions', speed(4), pair ? `Persons ${pair.a + 1} and ${pair.b + 1} have never met, yet they share a group and ${word(pair.common)} friends: ${list(show.friends.slice(0, 6).map(f => f + 1))}.` : 'Every pair without a tie, ranked by the friends and the groups they have in common.');
    },
    health() {
      at = 0; quiet = 0; if (order !== byRing) seatAll(byRing); const lateNow = people.filter(i => overdue(i) > 1), risk = lateNow.filter(i => overdue(i) > 2).length;
      for (const i of people) { const s = decayed(i); set(i, .75 + 1.7 * sqrt(s / 100), group[i], overdue(i) > 1 ? 0 : .35 + .65 * s / 100, life.week.includes(i) ? 1 : 0); goal.bar[i] = s / 100; } goal.tie.fill(0); goal.tint.fill(-1);
      lines = [['week', floor(life.day / 7) - 27], ['in touch', n - lateNow.length], ['overdue', lateNow.length - risk], ['at risk', risk]]; spark = { line: life.late, upto: 1, top: max(...life.late) * 1.25, foot: 'late, 18 weeks' };
      say('Health', 'a simulation, five days a second', `A contact is worth 4 to 25 points, and they halve every 14, 30, 90 or 60 days, ring by ring. Three calls for this week: ${list(life.week.map(i => i + 1))}.`);
    },
  };
  const about = i => ({
    paths: () => { const r = route(i); return r.length < 2 ? 'The search starts here.' : `${word(r.length - 1)[0].toUpperCase()}${word(r.length - 1).slice(1)} ${r.length === 2 ? 'step' : 'steps'} from ${person(source)}${r.length > 2 ? `, by way of ${list(r.slice(1, -1).map(p => p + 1))}` : ''}.`; },
    groups: () => { const own = [...near(G, i)].filter(j => group[j] === group[i]).length; return `In group ${group[i] + 1} with ${sizes[group[i]] - 1} others; ${own} of ${near(G, i).length} ties stay inside it.`; },
    brokers: () => `${share[i] < .0005 ? 'Hardly any' : `${(100 * share[i]).toFixed(1)}% of all`} shortest paths run through this person: rank ${best.indexOf(i) + 1} of ${n}.`,
    weak: () => weak.cut[i] ? `A cut vertex: without them, ${lost(i).length === 1 ? 'one person' : `${word(lost(i).length)} people`} would be out of reach.` : 'No weak point: without them, everyone can still reach everyone.',
    intros: () => { const s = intro.pairs.find(q => q.a === i || q.b === i); return `${beyond[i]} friends of friends not met yet${s ? `; the first to meet is ${person(s.a === i ? s.b : s.a)}, with ${word(s.common)} friends in common` : ''}.`; },
    health: () => `To be seen every ${cadence[ring[i]]} days. Last contact ${round(life.day - life.last[i])} days ago, ${round(decayed(i))} points left.`,
  })[modes[mode].key]();
  function update() { const { key, run } = modes[mode]; play[key](run ? clamp(u / run) : 1, max(0, u - run)); const i = over >= 0 ? over : pin; if (i >= 0) say(`Person ${i + 1}`, `group ${group[i] + 1}, ${near(G, i).length} ${near(G, i).length === 1 ? 'tie' : 'ties'}`, about(i)); }
  function turnTo(k, own) { mode = k; u = 0; at = -1; pin = -1; gone = -1; loose.clear(); apart = 0; show = null; quiet = 0; if (own) held = true; if (k !== 1) clusters = []; buttons.forEach((b, j) => b.setAttribute('aria-pressed', j === k)); if (motion.still) { u = modes[k].run + (modes[k].run ? 1.4 : 0); update(); for (const a of ['size', 'glow', 'ring', 'bar', 'seat', 'tie', 'hue']) now[a].set(goal[a]); now.flash.fill(0); figures[0]?.api.settle(); } else update(); figures.forEach(f => f.redraw()); }
  $('.ledger').addEventListener('click', e => { const b = e.target.closest('button'); if (b) turnTo(buttons.indexOf(b), true); });
  const touchOver = i => { if (over === i) return; over = i; quiet = 0; update(); figures.forEach(f => f.redraw()); };
  function choose(i) { if (i < 0) return; if (modes[mode].key === 'paths') { from(i); buttons[0].lastChild.textContent = fact(0); place.shells(); turnTo(0, true); u = motion.still ? 99 : 0; } else { pin = pin === i ? -1 : i; demo = u; held = true; } quiet = 0; update(); figures.forEach(f => f.redraw()); }
  const dim = i => { const who = over >= 0 ? over : pin >= 0 && mode !== 3 ? pin : -1; return who < 0 || who === i || (show?.path && show.path.includes(i)) || tie(who, i) >= 0 ? 1 : .28; }, dimTie = k => { const who = over >= 0 ? over : pin >= 0 && mode !== 3 ? pin : -1; return who < 0 ? 0 : ties[k][0] === who || ties[k][1] === who ? 1 : -1; };

  /* ---- places in space, one arrangement for each question ---- */

  const ball = new Float32Array(3 * n), flat = new Float32Array(3 * n), balloon = new Float32Array(3 * n), disk = new Float32Array(3 * n), P = new Float32Array(3 * n), pace = Float32Array.from(people, () => 1.6 + 2.4 * rand());
  const grow = forces(G, { group, rounds: 420, seed: 7 }), spread = forces(G, { group, axes: 2, rounds: 360, seed: 5 }); let grown = 0, spreadOut = 0, lands = [];
  const place = {
    settle(gen, out, state) { const r = gen.next(); if (r.done) return false; const k = 1 / reach(r.value); for (let i = 0; i < 3 * n; i++) out[i] = r.value[i] * k; return true; },
    lands() { lands = range(sizes.length, c => hull(people.filter(i => group[i] === c).flatMap(i => range(8, a => [flat[3 * i] + .055 * cos(a * PI / 4), flat[3 * i + 1] + .055 * sin(a * PI / 4)])))); },
    // Around the source: the distance is the number of steps, and everyone stays near the person they were reached through
    shells() {
      const o = [0, 1, 2].map(a => ball[3 * source + a]), D = people.map(i => { const v = [0, 1, 2].map(a => ball[3 * i + a] - o[a] + .02 * (rand() - .5)), l = hypot(...v) || 1; return v.map(x => x / l); }), levels = shells.level.map((_, d) => people.filter(i => wave.dist[i] === d));
      for (let r = 0; r < 60; r++) levels.forEach((L, d) => { if (!d) return; const push = L.map(() => [0, 0, 0]); for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = D[L[a]], q = D[L[b]], x = p[0] - q[0], y = p[1] - q[1], z = p[2] - q[2], k = .9 / L.length / (x * x + y * y + z * z + .02); push[a][0] += x * k; push[a][1] += y * k; push[a][2] += z * k; push[b][0] -= x * k; push[b][1] -= y * k; push[b][2] -= z * k; } L.forEach((i, a) => { const up = d > 1 ? D[wave.parent[i]] : D[i], v = D[i].map((x, c) => x + .16 * push[a][c] + .1 * (up[c] - x)), l = hypot(...v) || 1; D[i] = v.map(x => x / l); }); });
      for (const i of people) for (let a = 0; a < 3; a++) balloon[3 * i + a] = D[i][a] * radius(wave.dist[i]);
    },
  }, radius = d => d ? .22 + .78 * (d - 1) / max(1, wave.hops - 1) : 0, orbit = [.27, .52, .76, 1], tallest = .95;
  function hull(p) { p = p.toSorted((a, b) => a[0] - b[0] || a[1] - b[1]); const half = q => { const out = []; for (const c of q) { while (out.length > 1 && (out.at(-1)[0] - out.at(-2)[0]) * (c[1] - out.at(-2)[1]) - (out.at(-1)[1] - out.at(-2)[1]) * (c[0] - out.at(-2)[0]) <= 0) out.pop(); out.push(c); } out.pop(); return out; }; return [...half(p), ...half(p.toReversed())]; }
  const spot = i => { const key = modes[mode].key, a = 3 * i; if (key === 'paths') return [balloon[a], balloon[a + 1], balloon[a + 2]]; if (key === 'brokers') return [flat[a], .02 + tallest * (sums[clamp(at, 0, n)][i] / crest) ** .8, flat[a + 1]]; if (key === 'health') { const r = ring[i], k = angle[i], d = orbit[r] - .02 + .06 * min(2.6, overdue(i)); return [d * cos(k), .16 * now.flash[i], d * sin(k)]; } if (loose.has(i) && apart) { const o = 3 * gone, v = [ball[a] - ball[o], ball[a + 1] - ball[o + 1], ball[a + 2] - ball[o + 2]], l = hypot(...v) || 1, k = .3 * apart; return [ball[a] + v[0] / l * k, ball[a + 1] + v[1] / l * k, ball[a + 2] + v[2] / l * k]; } return [ball[a], ball[a + 1], ball[a + 2]]; };

  figures.push(mount($('.stage'), fig => {
    let W, H, small, yaw = .4, pitch = .28, zoom = 1, lift = 0, cx, cy, f, grab = null, look = [0, 0, 0], close = 1, frame = null; const dist = 3.3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), packets = [], away = new Float32Array(3 * n); let c, s, e, h, names = {};
    const project = (x, y, z) => { x -= look[0]; y -= look[1]; z -= look[2]; const a = x * c - z * s, d = x * s + z * c, w = dist - (d * e + y * h); return [cx + f * a / w, cy - f * (y * e - d * h) / w, w]; }, R = i => (small ? 2.3 : 3.6) * now.size[i] * dist / Z[i] * (small && now.size[i] > 1.4 ? .85 : 1);
    const nearest = p => { let best = -1, least = p.type === 'mouse' ? 13 : 22; for (const i of people) { const d = hypot(X[i] - p.x, Y[i] - p.y); if (d < least) { least = d; best = i; } } return best; };
    // The camera comes closer to what the text is about, and fits rings and peaks into the picture
    function camera(dt) {
      const m = modes[mode], kk = 1 - exp(-dt * 1.8); pitch += (m.pitch + lift - pitch) * kk; zoom += (m.zoom - zoom) * kk;
      const fitted = m.key === 'brokers' || m.key === 'health'; { let want = [W / 2, H * (small ? .56 : .555), small ? W * .4 : min(W / 2 - 40, H * .43)]; if (fitted) { const old = [cx, cy, f, ...look]; c = cos(yaw); s = sin(yaw); e = cos(m.pitch + lift); h = sin(m.pitch + lift); cx = cy = 0; f = dist; look = [0, 0, 0]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const see = (x, y, z) => { const q = project(x, y, z); x0 = min(x0, q[0]); x1 = max(x1, q[0]); y0 = min(y0, q[1]); y1 = max(y1, q[1]); }; if (m.key === 'health') for (let a = 0; a < 24; a++) see(1.13 * cos(a * PI / 12), 0, 1.13 * sin(a * PI / 12)); else { lands.forEach(L => L.forEach(([x, z]) => see(x, 0, z))); best.slice(0, 30).forEach(i => see(flat[3 * i], tallest * (sums[n][i] / crest) ** .8, flat[3 * i + 1])); } const top = m.key === 'brokers' ? (small ? 84 : 104) : small ? 70 : 82, foot = small ? 30 : 38, side = small ? 14 : 30, k = min((W - 2 * side) / (x1 - x0), (H - top - foot) / (y1 - y0)); if (x1 > x0) want = [W / 2 - k * (x0 + x1) / 2, (top + H - foot) / 2 - k * (y0 + y1) / 2, k]; [cx, cy, f] = old; look = old.slice(3); } const q = 1 - exp(-dt * 2.4); frame = frame ? frame.map((v, k) => v + (want[k] - v) * q) : want; [cx, cy] = frame; }
      const spotlight = over >= 0 && !fig.pointer.inside ? null : m.key === 'intros' && show ? [show.a, show.b, ...show.friends] : m.key === 'weak' && gone >= 0 ? [gone, gone, ...loose] : null, to = [0, 0, 0]; if (spotlight) for (const i of spotlight) for (let a = 0; a < 3; a++) to[a] += P[3 * i + a] / spotlight.length; for (let a = 0; a < 3; a++) look[a] += (to[a] * (m.key === 'weak' ? .8 : 1) - look[a]) * kk; close += ((spotlight ? 1.65 : 1) - close) * kk;
    }
    return {
      still: 0, settle() { for (const i of people) P.set(spot(i), 3 * i); look = [0, 0, 0]; frame = null; camera(99); camera(99); },
      layout(w, h) { W = w; H = h; small = w < 520; frame = null; cx = w / 2; cy = h * (small ? .56 : .555); },
      step(dt) {
        const m = modes[mode]; if (!fig.pointer.down) u += dt; if (u > m.run + m.rest) { if (!held) turnTo((mode + 1) % modes.length); else if (m.key !== 'health') u = m.run + (u - m.run) % m.rest; }
        for (let k = 0; k < (grown < 60 ? 2 : 4) && grown < 420; k++) if (place.settle(grow, ball)) { grown++; if (grown === 420) place.shells(); } if (grown > 200) for (let k = 0; k < 3 && spreadOut < 360; k++) if (place.settle(spread, flat)) { spreadOut++; if (spreadOut % 30 === 0) place.lands(); }
        if (m.key === 'health') { const before = floor(life.day); life.part = (life.part ?? 0) + dt * 5; while (life.part > 1) { life.part--; oneDay(); } if (before !== life.day) quiet = 0; for (const q of life.comets) { q.t += dt * 1.8; if (q.t >= 1) meet(q.i, q.kind); } life.comets = life.comets.filter(q => q.t < 1); }
        update(); if (show) show.t = (show.t ?? 0) + dt;
        const k = 1 - exp(-dt * 7), fast = 1 - exp(-dt * 12); for (const i of people) { now.size[i] += (goal.size[i] - now.size[i]) * k; now.ring[i] += (goal.ring[i] - now.ring[i]) * k; now.bar[i] += (goal.bar[i] - now.bar[i]) * k; now.seat[i] += (goal.seat[i] - now.seat[i]) * (1 - exp(-dt * pace[i] * 1.7)); now.flash[i] *= exp(-dt * 3.2); if (now.hue[i] !== goal.hue[i]) { now.glow[i] -= now.glow[i] * fast; if (now.glow[i] < .08) now.hue[i] = goal.hue[i]; } else now.glow[i] += (goal.glow[i] - now.glow[i]) * k; const p = spot(i), q = 1 - exp(-dt * pace[i] * (grown < 420 ? 6 : loose.size || m.key === 'health' ? 3 : 1.25)); for (let a = 0; a < 3; a++) P[3 * i + a] += (p[a] - P[3 * i + a]) * q; }
        for (let t = 0; t < now.tie.length; t++) now.tie[t] += (goal.tie[t] - now.tie[t]) * k; quiet += dt;
        if (!grab?.turn) lift *= exp(-dt * .3); yaw += dt * (m.key === 'health' ? .05 : .11) * (over >= 0 ? .15 : 1); camera(dt);
        if (m.key === 'brokers' && u > 1 && spreadOut >= 200) { while (packets.length < 16) { const a = rand.int(n), b = rand.int(n), w = search(G, a), r = [b]; while (r[0] !== a) r.unshift(w.parent[r[0]]); if (r.length > 2) packets.push({ r, t: -rand() * 2 }); } } for (const q of packets) { const b = floor(q.t); q.t += dt * 2; if (floor(q.t) !== b && q.t > 0 && q.t < q.r.length - 1) now.flash[q.r[floor(q.t)]] = max(now.flash[q.r[floor(q.t)]], .55); } for (let q = packets.length; q--;) if (packets[q].t > packets[q].r.length - 1 || m.key !== 'brokers') packets.splice(q, 1);
        if (grab?.i >= 0 && !grab.turn) { } else for (let a = 0; a < away.length; a++) away[a] *= exp(-dt * 4);
      },
      move(p) {
        if (!p.down) { const i = nearest(p); touchOver(i); fig.canvas.style.cursor = i >= 0 ? 'pointer' : 'grab'; return; } if (!grab) return; const dx = p.x - grab.x, dy = p.y - grab.y; if (hypot(dx, dy) > 4) grab.moved = true;
        if (grab.i < 0 || p.type !== 'mouse') { grab.turn = true; yaw = grab.yaw - dx * .007; lift = clamp(grab.lift + dy * .005, -.9, .9); pitch = modes[mode].pitch + lift; return; }
        // A person pulled along takes friends along, and friends of friends a little less
        const w = Z[grab.i] / f, a = dx * w, b = -dy * w, v = [a * c - b * h * s, b * e, -a * s - b * h * c]; for (const i of people) { const q = .42 ** grab.near[i]; for (let d = 0; d < 3; d++) away[3 * i + d] = v[d] * q; }
      },
      down(p) { const i = nearest(p); grab = { x: p.x, y: p.y, yaw, lift, i, near: i >= 0 ? search(G, i).dist : null }; }, up() { if (grab && !grab.moved) { if (grab.i >= 0) choose(grab.i); else if (pin >= 0) choose(pin); } grab = null; }, leave() { touchOver(-1); },
      key(q) { const d = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[q.key]; if (!d) return false; yaw += d[0]; lift = clamp(lift + d[1], -.9, .9); if (motion.still) pitch = modes[mode].pitch + lift; },
      draw(g) {
        const { key, ask, run } = modes[mode], tone = tones(), ground = fig.ground, t = fig.t, p = run ? clamp(u / run) : 1; c = cos(yaw); s = sin(yaw); e = cos(pitch); h = sin(pitch); f = dist * zoom * close * (frame?.[2] ?? min(W / 2 - (small ? 18 : 40), H * .43));
        for (const i of people) { const q = project(P[3 * i] + away[3 * i], P[3 * i + 1] + away[3 * i + 1], P[3 * i + 2] + away[3 * i + 2]); X[i] = q[0]; Y[i] = q[1]; Z[i] = q[2]; } const veil = z => clamp((dist + 1.25 - z) / 2.1, .22, 1);

        // What lies under the network: shells, territories or rings
        if (key === 'paths') { const front = p * (wave.hops + 1), o = [X[source], Y[source]]; for (let d = 1; d <= wave.hops; d++) if (front > d - .3) { const r = f * radius(d) / dist, a = clamp(front - d + .3); disc(g, ...o, r); stroke(g, fade(C.ink, .16 * a), 1, d === wave.hops ? undefined : [2, 5]); if (!small || d % 2) text(g, String(d), o[0] + r * .7071, o[1] - r * .7071, { size: small ? 11 : 13, style: 'italic', color: fade(C.ink, .62 * a), halo: ground }); } if (p < 1) { const d = front - .2, r = d <= 1 ? radius(1) * max(0, d) : radius(d); disc(g, ...o, f * r / dist); stroke(g, fade(tone[0], .55), 1.6); } }
        if (key === 'groups') for (const { members, hue } of clusters) if (members.length > 3) { line(g, hull(members.flatMap(i => range(8, a => [X[i] + 13 * cos(a * PI / 4), Y[i] + 13 * sin(a * PI / 4)]))), true); fill(g, fade(tone[hue], (C.dark ? .085 : .075) * (members.length > 8 ? 1 : .6))); }
        if (key === 'brokers') { const a = clamp(u / 1.4); lands.forEach((L, k) => { const poly = L.map(([x, z]) => project(x, 0, z)); line(g, poly, true); fill(g, fade(tone[k], .09 * a)); stroke(g, fade(tone[k], .4 * a), .9); }); g.beginPath(); for (const i of people) { const q = project(P[3 * i], 0, P[3 * i + 2]); g.moveTo(q[0], q[1]); g.lineTo(X[i], Y[i]); } stroke(g, fade(C.ink, .16 * a)); }
        if (key === 'health') { orbit.forEach((r, k) => { const loop = range(73, q => project(r * cos(q / 72 * TAU), 0, r * sin(q / 72 * TAU))); line(g, loop); stroke(g, fade(C.ink, .2), 1); }); const o = project(0, 0, 0); disc(g, o[0], o[1], small ? 6 : 9); fill(g, C.ink); if (!small) text(g, 'you', o[0], o[1] + 21, { size: 13, style: 'italic', color: C.ink2, halo: ground }); }

        // Ties, gathered by colour and strength so that a frame takes few strokes
        const bins = new Map(); for (let k = 0; k < m; k++) { const [i, j, w] = ties[k], sel = dimTie(k); let a = now.tie[k]; if (gone === i || gone === j) a *= 1 - apart; if (sel > 0) a = max(a, .85); else if (sel < 0) a *= .3; if (a < .02) continue; const own = goal.tint[k], q = max(1, round(a * veil((Z[i] + Z[j]) / 2) * 16)), thick = a > .7 ? 2 : a > .3 ? 1 : 0, id = ((own + 1) * 32 + q) * 4 + thick; let b = bins.get(id); if (!b) bins.set(id, b = []); b.push(X[i], Y[i], X[j], Y[j]); }
        for (const [id, b] of [...bins].sort((a, b) => (a[0] >> 2 & 31) - (b[0] >> 2 & 31))) { g.beginPath(); for (let k = 0; k < b.length; k += 4) { g.moveTo(b[k], b[k + 1]); g.lineTo(b[k + 2], b[k + 3]); } const own = (id >> 7) - 1; stroke(g, fade(own < 0 ? C.ink : tone[own], (id >> 2 & 31) / 16), [.8, 1.1, 1.8][id & 3]); }

        // On top of the ties: the thread of the walk, the route of a search, a tie worth making
        if (key === 'weak') { if (p < 1 && stack.length > 1) { line(g, stack.map(i => [X[i], Y[i]])); stroke(g, tone[0], small ? 1.6 : 2.2); const i = stack.at(-1); disc(g, X[i], Y[i], R(i) + 7 + 2 * sin(t * 9)); stroke(g, C.ink, 1.6); } }
        if (key === 'paths' && show && show.path.length > 1) { const at = min(1, show.t / (.24 * show.path.length)), pts = show.path.map(i => [X[i], Y[i]]); line(g, pts); stroke(g, fade(C.ink, .9 * at), 2); const q = (show.t * 1.6) % (pts.length - 1), k = floor(q); disc(g, lerp(pts[k][0], pts[k + 1][0], q - k), lerp(pts[k][1], pts[k + 1][1], q - k), 4); fill(g, C.ink); }
        if (key === 'intros' && show) { const { a, b } = show, q = ease((show.t - .7) / .8), x = (X[a] + X[b]) / 2, y = (Y[a] + Y[b]) / 2; seg(g, lerp(x, X[a], q), lerp(y, Y[a], q), lerp(x, X[b], q), lerp(y, Y[b], q)); g.lineDashOffset = -t * 14; stroke(g, C.ink, 2.2, [6, 6]); g.lineDashOffset = 0; }
        for (const q of packets) if (q.t > 0) { const k = min(floor(q.t), q.r.length - 2), v = smooth(q.t - k), a = q.r[k], b = q.r[k + 1]; for (let j = 0; j < 5; j++) { const w = max(0, v - j * .05); disc(g, lerp(X[a], X[b], w), lerp(Y[a], Y[b], w), (small ? 1.8 : 2.5) * (1 - j * .16)); fill(g, fade(C.ink, .9 - j * .19)); } }
        if (key === 'health') { const o = project(0, 0, 0); for (const q of life.comets) if (q.t > 0) { const v = easeOut(q.t); for (let j = 0; j < 6; j++) { const w = max(0, v - j * .035); disc(g, lerp(o[0], X[q.i], w), lerp(o[1], Y[q.i], w), (q.ping ? 3.2 : 2) * (1 - j * .14)); fill(g, fade(q.ping ? C.ink : tone[group[q.i]], .95 - j * .16)); } } }

        for (const i of people.toSorted((a, b) => Z[b] - Z[a])) {
          const r = R(i) * (1 + .35 * now.flash[i]), v = veil(Z[i]) * dim(i), glow = now.glow[i], out = i === gone; disc(g, X[i], Y[i], r + 1.2); fill(g, ground); if (out && apart > .02) { stroke(g, C.ink, 1.4, [3, 3]); continue; }
          const hollow = key === 'health' && overdue(i) > 1; if (hollow) { disc(g, X[i], Y[i], max(1.6, r - .4)); stroke(g, fade(tone[group[i]], (overdue(i) > 2 ? .95 : .6) * v), 1.3); } else { disc(g, X[i], Y[i], r); const grey = 1 - min(1, glow * 3); if (grey > .01) fill(g, fade(C.ink3, .75 * v * grey)); if (glow > .01) fill(g, fade(tone[now.hue[i]], (.12 + .88 * glow) * (1 - grey) * (.45 + .55 * v))); }
          if (now.flash[i] > .06) { disc(g, X[i], Y[i], r + (key === 'health' ? 7 : 11) * (1 - now.flash[i])); stroke(g, fade(C.ink, .7 * now.flash[i] ** (key === 'health' ? 2 : 1)), 1.3); } if (i === over || i === pin) { disc(g, X[i], Y[i], r + 4); stroke(g, C.ink, 1.6); } else if (now.ring[i] > .05) { disc(g, X[i], Y[i], r + 3.4); stroke(g, fade(C.ink, .85 * now.ring[i] * (key === 'weak' ? .5 + .5 * v : 1)), 1.3); }
        }

        // Names: rings, groups, the highest peaks, the people that the text is about
        if (key === 'health') orbit.forEach((r, k) => { const a = -yaw + PI / 2 + .42, q = project(r * cos(a), 0, r * sin(a)); text(g, small ? String(cadence[k]) : `${cadence[k]} days`, q[0], q[1], { size: small ? 10.5 : 12.5, style: 'italic', color: C.ink2, halo: ground, width: 6 }); });
        if (key === 'groups' && p > .82) {
          const big = clusters.filter(c => c.members.length > 8).map(({ members, hue }) => ({ hue, count: members.length, x: members.reduce((s, i) => s + X[i], 0) / members.length, y: max(min(...members.map(i => Y[i])) - (small ? 12 : 27), small ? 74 : 92) })).sort((a, b) => a.y - b.y), wide = small ? 20 : 66, high = small ? 15 : 34, a = clamp((p - .82) / .1);
          for (let r = 0; r < 12; r++) for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) { const p = big[i], q = big[j], dx = wide - abs(p.x - q.x), dy = high - abs(p.y - q.y); if (dx > 0 && dy > 0) { if (dx < dy * 1.6) { const s = p.x < q.x ? 1 : -1; p.x -= s * dx / 2; q.x += s * dx / 2; } else { const s = p.y <= q.y ? 1 : -1; p.y -= s * dy / 2; q.y += s * dy / 2; } } }
          for (const c of big) { const seat = names[c.hue] ??= [c.x, c.y]; seat[0] += (c.x - seat[0]) * .12; seat[1] += (c.y - seat[1]) * .12; text(g, small ? String(c.hue + 1) : `group ${c.hue + 1}`, ...seat, { size: small ? 13 : 15, color: fade(C.ink, a), halo: ground }); if (!small) text(g, `${c.count} people`, seat[0], seat[1] + 15, { size: 11.5, style: 'italic', color: fade(C.ink2, a), halo: ground }); }
        } else names = {};
        if (key === 'brokers') order.slice(0, small ? 2 : 4).forEach(i => { if (now.bar[i] > .25) text(g, `${i + 1}`, X[i], Y[i] - R(i) - 10, { size: small ? 11.5 : 13.5, color: C.ink, halo: ground }); });
        const named = key === 'paths' && show && p === 1 ? [source, show.to] : key === 'paths' ? [source] : key === 'intros' && show ? [show.a, show.b] : key === 'weak' && gone >= 0 ? [gone] : key === 'health' ? life.week : []; for (const i of new Set(over >= 0 ? [...named, over] : pin >= 0 ? [...named, pin] : named)) text(g, i === over || i === pin ? person(i) : String(i + 1), clamp(X[i], 40, W - 40), Y[i] - R(i) - 12, { size: small ? 12 : 14, color: C.ink, halo: ground, width: 5 });
        if (key === 'weak' && gone >= 0) [...loose].sort((a, b) => X[a] - X[b]).forEach((i, k, a) => { const left = a.length > 1 ? k < a.length / 2 : X[i] < X[gone]; text(g, String(i + 1), X[i] + (left ? -1 : 1) * (R(i) + 6), Y[i], { size: small ? 12 : 13, align: left ? 'right' : 'left', color: fade(C.ink, apart), halo: ground }); });
        const veiled = g.createLinearGradient(0, 0, 0, small ? 66 : 82); veiled.addColorStop(0, fade(ground, .96)); veiled.addColorStop(.62, fade(ground, .8)); veiled.addColorStop(1, fade(ground, 0)); g.fillStyle = veiled; g.fillRect(0, 0, W, small ? 66 : 82);
        text(g, ask, 20, 28, { size: small ? 16 : 19, align: 'left', color: C.ink, halo: ground }); text(g, small ? `a synthetic network of ${n} people` : `A synthetic network of ${n} people and ${m} ties, examined in this page`, 20, small ? 47 : 50, { size: small ? 12.5 : 13.5, style: 'italic', align: 'left', color: C.ink3, halo: ground });
        const legend = { weak: 'ringed: cut vertices; orange ties: bridges', health: 'the farther out, the longer the silence; hollow: overdue', brokers: 'the height is the share of shortest paths', groups: '', paths: '', intros: '' }[key]; if (legend) { const y = H - (small ? 34 : 44), low = g.createLinearGradient(0, y, 0, H); low.addColorStop(0, fade(ground, 0)); low.addColorStop(.5, fade(ground, .85)); g.fillStyle = low; g.fillRect(0, y, W, H - y); } if (legend) text(g, legend, small ? W / 2 : 20, H - (small ? 13 : 18), { size: small ? 11.5 : 12.5, style: 'italic', align: small ? 'center' : 'left', color: C.ink3, halo: ground });
      },
      hover: true,
    };
  }, { focus: 'The network in three dimensions: the arrow keys turn it' }));

  /* ---- the matrix of all ties, in the order of the row; for health, everyone's contacts day by day ---- */

  const still = () => quiet > 1.6 && modes[mode].key !== 'health';
  figures.push(mount($('.matrix'), fig => {
    let small, x0, y0, side, right; const cell = (i, j) => [x0 + now.seat[j] * side / n, y0 + now.seat[i] * side / n], who = p => { const j = round((p.x - x0) / side * n - .5), i = round((p.y - y0) / side * n - .5); return i < 0 || j < 0 || i >= n || j >= n ? null : [order[i], order[j]]; }; let pair = null;
    return {
      still: 0, idle: still,
      layout(w, h) { small = w < 420; side = min(h - (small ? 20 : 34), w - (small ? 142 : 176)); x0 = small ? 20 : 28; y0 = (h - side) / 2; right = x0 + side + (small ? 14 : 22); },
      move(p) { pair = who(p); touchOver(pair ? pair[0] : -1); }, leave() { pair = null; touchOver(-1); }, down(p) { const q = who(p); if (q && p.type === 'mouse') choose(q[0]); return false; },
      draw(g) {
        const tone = tones(), key = modes[mode].key, z = side / n, d = max(1.15, z * (small ? 1.35 : 1.15)), week = key === 'health'; box(g, x0 - 4, y0 - 4, side + 8, side + 8, 3); fill(g, fade(C.ink, C.dark ? .035 : .028)); stroke(g, C.rule);
        if (week) { // a row for each person, a column for each of the last 126 days
          const X = d => x0 + side * (1 - (life.day + (life.part ?? 0) - d) / 126), bins = range(9, () => []); for (const [day, i, worth] of life.log) { const x = X(day); if (x > x0) bins[group[i]].push(x, y0 + (now.seat[i] + .5) * z, worth); }
          bins.forEach((b, k) => { g.beginPath(); for (let q = 0; q < b.length; q += 3) { const r = .55 + b[q + 2] / 25 * 1.5; g.moveTo(b[q] + r, b[q + 1]); g.arc(b[q], b[q + 1], r, 0, TAU); } fill(g, tone[k % 8]); }); let y = 0; seatIn.forEach((list, r) => { y += list.length; if (r < 3) { seg(g, x0 - 4, y0 + y * z, x0 + side + 4, y0 + y * z); stroke(g, fade(C.ink, .22)); } });
        } else {
          const bins = new Map(); for (let k = 0; k < m; k++) { const [i, j] = ties[k], sel = dimTie(k), a = clamp((now.tie[k] * 1.3 + .22) * (sel < 0 ? .3 : 1) + (sel > 0 ? .5 : 0)), own = goal.tint[k], id = (own + 1) * 16 + round(a * 10); let b = bins.get(id); if (!b) bins.set(id, b = []); b.push(...cell(i, j), ...cell(j, i)); }
          for (const [id, b] of [...bins].sort((p, q) => p[0] % 16 - q[0] % 16)) { g.beginPath(); for (let k = 0; k < b.length; k += 2) g.rect(b[k] + (z - d) / 2, b[k + 1] + (z - d) / 2, d, d); fill(g, fade(id < 16 ? C.ink2 : tone[(id >> 4) - 1], (id % 16) / 10)); }
          if (key === 'intros') for (const s of intro.pairs.slice(0, floor(at / 100) || intro.pairs.length)) for (const [i, j] of [[s.a, s.b], [s.b, s.a]]) { const [x, y] = cell(i, j), on = show && show.a === s.a && show.b === s.b; box(g, x - (on ? 4 : 1.6), y - (on ? 4 : 1.6), on ? 9 : 4.4, on ? 9 : 4.4, 1); stroke(g, C.ink, on ? 1.6 : .9); }
          if (key === 'groups' || key === 'intros') { let s = 0; (key === 'groups' ? clusters.map(c => c.members.length) : sizes).forEach((k, q) => { if (k > 5) { box(g, x0 + s * z - .5, y0 + s * z - .5, k * z + 1, k * z + 1); stroke(g, fade(tone[key === 'groups' ? clusters[q].hue : q], .75), 1); } s += k; }); }
          // The line that is being worked on
          const busy = u < modes[mode].run ? { paths: wave.order[at - 1], brokers: at - 1, weak: stack.at(-1), groups: moves[at - 1]?.people[0], intros: floor(u / modes[mode].run * n) }[key] : -1; if (busy >= 0) { const s = now.seat[busy] * z + z / 2; seg(g, x0 - 4, y0 + s, x0 + side + 4, y0 + s); g.moveTo(x0 + s, y0 - 4); g.lineTo(x0 + s, y0 + side + 4); stroke(g, fade(C.ink, .4), .9); }
        }
        const i = over >= 0 ? over : pin; if (i >= 0) { const s = now.seat[i] * z + z / 2; seg(g, x0 - 4, y0 + s, x0 + side + 4, y0 + s); if (!week) { g.moveTo(x0 + s, y0 - 4); g.lineTo(x0 + s, y0 + side + 4); } stroke(g, C.ink, 1); }
        // Counters of the running algorithm, with the course of one of them
        const top = y0 + (small ? 2 : 4), gap = small ? 36 : 46, width = fig.w - right - (small ? 16 : 24); lines.forEach(([name, value], k) => { text(g, name, right, top + k * gap + 6, { size: small ? 11.5 : 13, style: 'italic', align: 'left', color: C.ink3 }); text(g, String(value), right, top + k * gap + (small ? 21 : 26), { size: small ? 14.5 : 19, align: 'left', color: C.ink }); });
        const bottom = y0 + side - (small ? 14 : 18), tall = min(small ? 34 : width > 220 ? 150 : 84, side - lines.length * gap - (small ? 22 : 40)); if (tall > 18) {
          seg(g, right, bottom, right + width, bottom); stroke(g, C.edge); if (spark.bars) spark.bars.forEach((v, k, a) => { const w = width / a.length; box(g, right + k * w + 1, bottom - tall * v / spark.top, w - 2, tall * v / spark.top, 1.5); fill(g, fade(key === 'paths' ? tone[0] : C.ink2, key === 'paths' ? 1 - .12 * k : .75)); });
          const curve = (v, color, w = 1.6) => { const stop = max(1, floor((v.length - 1) * spark.upto)), pts = range(min(121, stop + 1), k => { const q = floor(k / min(120, stop) * stop); return [right + width * q / (v.length - 1), bottom - tall * clamp(v[q] / spark.top)]; }); line(g, pts); stroke(g, color, w); disc(g, ...pts.at(-1), 2.6); fill(g, color); }; if (spark.line) curve(spark.line, C.ink); spark.lines?.toReversed().forEach(([v, hue]) => curve(v, tone[hue], 1.4)); if (!small) text(g, spark.foot, right, bottom + 14, { size: 11.5, style: 'italic', align: 'left', color: C.ink3 });
        }
      },
      hover: true,
    };
  }));

  /* ---- the row: everyone once, in the order that the algorithm gives ---- */

  figures.push(mount($('.score'), fig => {
    let small, l, r, mid, base, step; const X = i => l + (now.seat[i] + .5) * step, who = p => { const s = floor((p.x - l) / step); return s < 0 || s >= n ? -1 : order[s]; };
    return {
      still: 0, idle: still,
      layout(w, h) { small = w < 620; l = small ? 14 : 28; r = w - l; step = (r - l) / n; mid = small ? h * .6 : h * .635; base = h - (small ? 16 : 22); },
      move(p) { touchOver(who(p)); }, leave() { touchOver(-1); }, down(p) { if (p.type === 'mouse') choose(who(p)); return false; },
      draw(g) {
        const tone = tones(), key = modes[mode].key, roof = small ? 30 : 34, tall = mid - roof, wide = max(1, step - (small ? .2 : 1.4)), who = over >= 0 ? over : pin;
        if (key === 'health') {
          for (const i of people) { const x = X(i), late = overdue(i), v = dim(i), H = (mid - roof) * now.bar[i], D = min(1, late / 2.6) * (base - mid - 6); box(g, x - wide / 2, mid - 3 - H, wide, H, min(2, wide / 2)); fill(g, fade(tone[group[i]], .95 * v)); box(g, x - wide / 2, mid + 3, wide, D, min(2, wide / 2)); if (late > 1) fill(g, fade(late > 2 ? C.ink : C.ink2, (late > 2 ? .85 : .6) * v)); else fill(g, fade(C.ink, .16 * v)); if (life.week.includes(i)) { disc(g, x, mid - 11 - H, 3); fill(g, C.ink); } }
          const target = mid + 3 + (base - mid - 6) / 2.6; seg(g, l, target, r, target); stroke(g, fade(C.ink, .5), 1, [3, 4]); let s = 0; seatIn.forEach((list, k) => { const a = l + s * step; s += list.length; const b = l + s * step; if (k) { seg(g, a, roof - 4, a, base); stroke(g, C.rule); } text(g, small ? `${cadence[k]}` : k ? `every ${cadence[k]} days` : '14 days', (a + b) / 2, base + (small ? 7 : 10), { size: small ? 10.5 : 12.5, color: C.ink3 }); });
        } else {
          const bins = new Map(); for (let k = 0; k < m; k++) { const [i, j] = ties[k], sel = dimTie(k), a = sel > 0 ? 1 : now.tie[k] * (sel < 0 ? .3 : .85); if (a < .02) continue; const id = (goal.tint[k] + 1) * 32 + max(1, round(a * 20)); let b = bins.get(id); if (!b) bins.set(id, b = []); b.push(X(i), X(j)); } const arc = (a, b) => { const w = abs(a - b) / 2, x = (a + b) / 2, y = tall * (2 * w / (r - l)) ** .62; g.moveTo(x - w, mid); g.ellipse(x, mid, w, y, 0, PI, TAU); };
          for (const [id, b] of [...bins].sort((p, q) => p[0] % 32 - q[0] % 32)) { g.beginPath(); for (let k = 0; k < b.length; k += 2) arc(b[k], b[k + 1]); const a = (id % 32) / 20; stroke(g, fade(id < 32 ? C.ink : tone[(id >> 5) - 1], a), a > .7 ? 1.6 : .9); }
          if (key === 'intros') for (const s of intro.pairs.slice(0, floor(at / 100) || intro.pairs.length)) { const on = show && show.a === s.a && show.b === s.b; g.beginPath(); arc(X(s.a), X(s.b)); stroke(g, fade(C.ink, on ? 1 : .55), on ? 2.2 : 1.1, [4, 4]); }
          for (const i of people) { const x = X(i), v = dim(i), H = (base - mid - 9) * now.bar[i], glow = now.glow[i], col = now.hue[i] >= 0 ? tone[now.hue[i]] : C.ink3; box(g, x - wide / 2, base - H, wide, H, min(2, wide / 2)); const grey = 1 - min(1, glow * 3); if (grey > .01) fill(g, fade(C.ink3, .5 * v * grey)); if (glow > .02) fill(g, fade(col, (.1 + .9 * glow) * (1 - grey) * v)); disc(g, x, mid, small ? 1 : 1.7); fill(g, fade(glow > .3 ? col : C.ink3, v)); if (now.ring[i] > .3 && key !== 'groups') { disc(g, x, mid, 4); stroke(g, fade(C.ink, now.ring[i]), 1.2); } }
          seg(g, l, base, r, base); stroke(g, C.edge); const mark = (a, b, s) => { if ((b - a) * step > (small ? 14 : s.length > 3 ? 56 : 24) || (key === 'paths' && (b - a) * step > 34)) text(g, s, l + (a + b) / 2 * step, base + (small ? 8 : 11), { size: small ? 10.5 : 12.5, color: C.ink3 }); if (a) { seg(g, l + a * step, base, l + a * step, base + 5); stroke(g, C.edge); } };
          let s = 0; if (key === 'paths') shells.level.forEach((c, d) => { mark(s, s += c, small || !d ? String(d) : `${d} ${d > 1 ? 'steps' : 'step'}`); }); else if (key === 'groups' || key === 'intros') (key === 'groups' ? clusters.filter(c => c.members.length > 4).map(c => [c.members.length, c.hue]) : sizes.map((k, q) => [k, q])).forEach(([k, q]) => { mark(s, s += k, small ? String(q + 1) : `group ${q + 1}`); }); else if (key === 'brokers') { const at = x => l + x * step; for (const k of [1, 50, 100, 150, 200, 250]) text(g, k === 1 ? '1st' : `${k}th`, at(k - .5), base + (small ? 8 : 11), { size: small ? 10.5 : 12.5, color: C.ink3 }); } else text(g, 'the walk begins here', l, base + (small ? 8 : 11), { size: small ? 10.5 : 12.5, align: 'left', color: C.ink3 });
        }
        if (who >= 0) { const x = X(who); seg(g, x, roof - 6, x, base); stroke(g, fade(C.ink, .8)); text(g, person(who), clamp(x, l + 40, r - 40), roof - 14, { size: 12.5, color: C.ink, halo: fig.ground }); } else text(g, small ? modes[mode].row.split(':')[0] : modes[mode].row, l, small ? 15 : 18, { size: small ? 12 : 13, style: 'italic', align: 'left', color: C.ink3, halo: fig.ground });
      },
      hover: true,
    };
  }));

  if (motion.still) { while (grown < 420 && place.settle(grow, ball)) grown++; while (spreadOut < 360 && place.settle(spread, flat)) spreadOut++; place.lands(); place.shells(); for (const i of people) P.set(spot(i), 3 * i); }
  turnTo(1);
  const trials = [() => search(G, source), () => louvain(G), () => betweenness(G), () => weakPoints(G), () => introductions(G, group)], clock = () => { const k = cost.length; if (k === trials.length) return; cost.push(timed(trials[k])); buttons[k].lastChild.textContent = fact(k); update(); setTimeout(clock, 160); }; setTimeout(clock, 1400);
}
