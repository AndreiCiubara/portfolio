// The graph engine of Network Brain (src/core/graph, in TypeScript) in plain JavaScript. The functions return the same numbers as the
// originals; given a `trace` they also write down every step they take, and that is what the figure plays back.

const { abs, floor, log2, max, min } = Math;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// An undirected graph in compressed sparse rows: the neighbours of i are targets[offsets[i] .. offsets[i + 1]], in ascending order
function rows(n, edges) {
  const near = Array.from({ length: n }, () => []); for (const [a, b, w] of edges) { near[a].push([b, w]); near[b].push([a, w]); }
  const offsets = new Int32Array(n + 1), targets = new Int32Array(2 * edges.length), weights = new Float64Array(2 * edges.length), strength = new Float64Array(n); let k = 0, total = 0;
  near.forEach((row, i) => { row.sort((x, y) => x[0] - y[0]); for (const [j, w] of row) { targets[k] = j; weights[k++] = w; strength[i] += w; } offsets[i + 1] = k; total += strength[i]; });
  return { n, m: k / 2, offsets, targets, weights, strength, total };
}
export const near = (g, i) => g.targets.subarray(g.offsets[i], g.offsets[i + 1]);

// A synthetic network: a stochastic block model of eight groups and a few people known through one contact only; its largest component
export function network(seed = 7, blocks = [46, 40, 36, 32, 28, 24, 20, 16]) {
  let rand = mulberry32(seed); const block = blocks.flatMap((size, b) => Array(size).fill(b)), known = block.length, edges = []; let next = known;
  for (let i = 0; i < known; i++) for (let j = i + 1; j < known; j++) if (rand() < (block[i] === block[j] ? .19 : .0042)) edges.push([i, j, 1 + floor(rand() * 3)]);
  rand = mulberry32(seed * 101); const pick = () => floor(rand() * known);
  for (let k = 0; k < 12; k++) edges.push([pick(), next++, 1]);
  for (let k = 0; k < 3; k++) { const a = next++, b = next++; edges.push([pick(), a, 2], [a, b, 1]); }
  const all = rows(next, edges), part = new Int32Array(next).fill(-1), sizes = [];
  for (let root = 0; root < next; root++) if (part[root] < 0) { const stack = [root]; part[root] = sizes.length; let size = 0; while (stack.length) { const v = stack.pop(); size++; for (const w of near(all, v)) if (part[w] < 0) { part[w] = sizes.length; stack.push(w); } } sizes.push(size); }
  const giant = sizes.indexOf(max(...sizes)), index = new Map(); for (let i = 0; i < next; i++) if (part[i] === giant) index.set(i, index.size);
  return rows(index.size, edges.filter(([a]) => index.has(a)).map(([a, b, w]) => [index.get(a), index.get(b), w]));
}

/* ---- breadth-first search ---- */

export function search(g, from, without = -1) {
  const dist = new Int32Array(g.n).fill(-1), parent = new Int32Array(g.n).fill(-1), order = [from]; dist[from] = 0;
  for (let head = 0; head < order.length; head++) { const v = order[head]; for (let e = g.offsets[v]; e < g.offsets[v + 1]; e++) { const w = g.targets[e]; if (dist[w] >= 0 || w === without) continue; dist[w] = dist[v] + 1; parent[w] = v; order.push(w); } }
  return { from, order, dist, parent, hops: dist[order.at(-1)] };
}

/* ---- communities: Louvain (Blondel et al., 2008) with multi-level refinement (Rotta and Noack, 2011) ---- */

export function modularity(g, label) {
  const inside = new Map(), total = new Map();
  for (let i = 0; i < g.n; i++) { const c = label[i]; total.set(c, (total.get(c) ?? 0) + g.strength[i]); for (let e = g.offsets[i]; e < g.offsets[i + 1]; e++) if (label[g.targets[e]] === c) inside.set(c, (inside.get(c) ?? 0) + g.weights[e]); }
  let q = 0; for (const [c, t] of total) q += (inside.get(c) ?? 0) / g.total - (t / g.total) ** 2; return q;
}
// Each node moves to the neighbouring community that gains the most, until no move helps
function settle(g, total, start, moved) {
  const { n, offsets, targets, weights, strength } = g, label = start ?? Int32Array.from({ length: n }, (_, i) => i), sum = new Float64Array(n), link = new Float64Array(n), touched = new Int32Array(n);
  for (let i = 0; i < n; i++) sum[label[i]] += strength[i];
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < n; i++) {
      const own = label[i], k = strength[i]; let count = 0; link[own] = 0; touched[count++] = own;
      for (let e = offsets[i]; e < offsets[i + 1]; e++) { const j = targets[e]; if (j === i) continue; const c = label[j]; if (link[c] === 0 && c !== own) touched[count++] = c; link[c] += weights[e]; }
      sum[own] -= k; let best = own, gain = link[own] - sum[own] * k / total;
      for (let t = 0; t < count; t++) { const c = touched[t], q = link[c] - sum[c] * k / total; if (q > gain + 1e-12) { best = c; gain = q; } }
      sum[best] += k; if (best !== own) { label[i] = best; again = true; moved?.(i, best); }
      for (let t = 0; t < count; t++) link[touched[t]] = 0;
    }
  }
  return label;
}
function renumber(label) { const map = new Map(), out = Int32Array.from(label, c => { if (!map.has(c)) map.set(c, map.size); return map.get(c); }); return { count: map.size, out, first: [...map.keys()] }; }
function collapse(g, label, count) {
  const link = Array.from({ length: count }, () => new Map()), strength = new Float64Array(count), offsets = new Int32Array(count + 1), targets = [], weights = [];
  for (let i = 0; i < g.n; i++) { const c = label[i]; strength[c] += g.strength[i]; for (let e = g.offsets[i]; e < g.offsets[i + 1]; e++) { const d = label[g.targets[e]]; if (d !== c) link[c].set(d, (link[c].get(d) ?? 0) + g.weights[e]); } }
  link.forEach((row, c) => { for (const [d, w] of [...row].sort((x, y) => x[0] - y[0])) { targets.push(d); weights.push(w); } offsets[c + 1] = targets.length; });
  return { n: count, offsets, targets: Int32Array.from(targets), weights: Float64Array.from(weights), strength };
}
export function louvain(g, trace) {
  const levels = [], graphs = [g], maps = []; let level = g;
  // For the trace: the people inside each node of a level, and one lasting name for every community
  let people = [Array.from({ length: g.n }, (_, i) => [i])], names = people[0].map((_, i) => i);
  const note = (depth, names, pass) => trace && ((i, c) => trace.push({ people: people[depth][i], to: names[c], pass }));
  for (;;) {
    const { count, out, first } = renumber(settle(level, g.total, undefined, note(maps.length, names, maps.length))); if (count === level.n) break;
    levels.push(count); maps.push(out); level = collapse(level, out, count); graphs.push(level);
    if (trace) { const inside = Array.from({ length: count }, () => []); people.at(-1).forEach((p, i) => inside[out[i]].push(...p)); people.push(inside); names = first.map(c => names[c]); }
  }
  let label = Int32Array.from({ length: level.n }, (_, i) => i);
  for (let l = maps.length - 1; l >= 0; l--) label = settle(graphs[l], g.total, maps[l].map(c => label[c]), note(l, names, maps.length));
  const { count, out } = renumber(label); return { community: out, count, levels, q: modularity(g, out) };
}

/* ---- betweenness: Brandes (2001) ---- */

export function betweenness(g, each) {
  const { n, offsets, targets } = g, sum = new Float64Array(n), paths = new Float64Array(n), delta = new Float64Array(n), dist = new Int32Array(n), order = new Int32Array(n);
  for (let s = 0; s < n; s++) {
    dist.fill(-1); paths.fill(0); delta.fill(0); dist[s] = 0; paths[s] = 1; order[0] = s; let head = 0, tail = 1;
    while (head < tail) { const v = order[head++]; for (let e = offsets[v]; e < offsets[v + 1]; e++) { const w = targets[e]; if (dist[w] < 0) { dist[w] = dist[v] + 1; order[tail++] = w; } if (dist[w] === dist[v] + 1) paths[w] += paths[v]; } }
    for (let k = tail - 1; k > 0; k--) { const w = order[k], c = (1 + delta[w]) / paths[w]; for (let e = offsets[w]; e < offsets[w + 1]; e++) { const v = targets[e]; if (dist[v] === dist[w] - 1) delta[v] += paths[v] * c; } sum[w] += delta[w]; }
    each?.(s, sum);
  }
  const scale = n > 2 ? 1 / ((n - 1) * (n - 2)) : 0; return sum.map(v => v * scale);
}

/* ---- cut vertices and bridges: Hopcroft and Tarjan (1973), without recursion ---- */

export function weakPoints(g, trace) {
  const { n, offsets, targets } = g, found = new Int32Array(n).fill(-1), low = new Int32Array(n), parent = new Int32Array(n).fill(-1), cursor = new Int32Array(n), children = new Int32Array(n), cut = new Uint8Array(n), bridges = [], stack = []; let time = 0;
  for (let root = 0; root < n; root++) {
    if (found[root] >= 0) continue; stack.push(root); found[root] = low[root] = time++; cursor[root] = offsets[root]; trace?.push(['find', root, -1]);
    while (stack.length) {
      const u = stack.at(-1);
      if (cursor[u] < offsets[u + 1]) {
        const v = targets[cursor[u]++];
        if (found[v] < 0) { parent[v] = u; children[u]++; found[v] = low[v] = time++; cursor[v] = offsets[v]; stack.push(v); trace?.push(['find', v, u]); }
        else if (v !== parent[u]) { if (found[v] < found[u]) trace?.push(['back', u, v]); low[u] = min(low[u], found[v]); }
        continue;
      }
      stack.pop(); const p = parent[u]; trace?.push(['leave', u, p]); if (p < 0) continue;
      low[p] = min(low[p], low[u]);
      if (low[u] > found[p]) { bridges.push(p < u ? [p, u] : [u, p]); trace?.push(['bridge', p, u]); }
      if (parent[p] >= 0 && low[u] >= found[p]) { if (!cut[p]) trace?.push(['cut', p, u]); cut[p] = 1; }
    }
    if (children[root] > 1) { cut[root] = 1; trace?.push(['cut', root, -1]); }
  }
  return { cut, bridges: bridges.sort((x, y) => x[0] - y[0] || x[1] - y[1]), found, low, parent };
}

/* ---- introductions: people without a tie, by friends in common and a shared group; at most three for one person ---- */

export function introductions(g, group, limit = 20, each = 3) {
  const size = new Map(); for (const c of group) size.set(c, (size.get(c) ?? 0) + 1);
  const mark = new Int32Array(g.n), all = [];
  for (let a = 0; a < g.n; a++) {
    mark.fill(0); for (const f of near(g, a)) for (const b of near(g, f)) mark[b]++; mark[a] = 0; for (const f of near(g, a)) mark[f] = 0;
    for (let b = a + 1; b < g.n; b++) if (group[a] === group[b] && !near(g, a).includes(b)) all.push({ a, b, common: mark[b], score: mark[b] + 2 / log2(size.get(group[a]) + 1) });
  }
  all.sort((x, y) => y.score - x.score || x.a - y.a || x.b - y.b); const used = new Map(), out = [];
  for (const s of all) { if ((used.get(s.a) ?? 0) >= each || (used.get(s.b) ?? 0) >= each) continue; for (const p of [s.a, s.b]) used.set(p, (used.get(p) ?? 0) + 1); out.push(s); if (out.length >= limit) break; }
  return { pairs: out, considered: all.length };
}

/* ---- health: the points of every interaction halve with the cadence of the person's ring ---- */

export const cadence = [14, 30, 90, 60], weight = [4, 3, 1, 2], points = { 'one to one': 25, call: 15, event: 12, group: 10, message: 4 };
export const health = (history, ring, day) => { let sum = 0; for (const [when, kind] of history) sum += points[kind] * .5 ** (max(0, day - when) / cadence[ring]); return min(100, sum); };

/* ---- layout: ForceAtlas2-style forces in two or three dimensions, a few rounds at a time ---- */

export function* forces(g, { axes = 3, group, rounds = 400, seed = 7, apart = .2, push = .012, pull = .08 } = {}) {
  const { n, offsets, targets, weights } = g, rand = mulberry32(seed), at = new Float64Array(3 * n), f = new Float64Array(3 * n), mass = Float64Array.from({ length: n }, (_, i) => 1 + offsets[i + 1] - offsets[i]);
  for (let i = 0; i < 3 * n; i++) at[i] = i % 3 < axes ? (rand() + rand() + rand() - 1.5) * 1.1 : 0;
  for (let round = 0; round < rounds; round++) {
    f.fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1, a = 3 * i, b = 3 * j; j < n; j++, b += 3) { const x = at[a] - at[b], y = at[a + 1] - at[b + 1], z = at[a + 2] - at[b + 2], k = push * mass[i] * mass[j] / (x * x + y * y + z * z + 1e-3); f[a] += x * k; f[a + 1] += y * k; f[a + 2] += z * k; f[b] -= x * k; f[b + 1] -= y * k; f[b + 2] -= z * k; }
    for (let i = 0; i < n; i++) {
      for (let e = offsets[i]; e < offsets[i + 1]; e++) { const j = targets[e]; if (j <= i) continue; const k = weights[e] * (group && group[i] !== group[j] ? apart : 1); for (let d = 0; d < axes; d++) { const v = (at[3 * i + d] - at[3 * j + d]) * k; f[3 * i + d] -= v; f[3 * j + d] += v; } }
      for (let d = 0; d < axes; d++) f[3 * i + d] -= at[3 * i + d] * pull * mass[i];
    }
    const limit = .1 * (1 - round / rounds) + .002;
    for (let i = 0; i < n; i++) { const x = f[3 * i] / mass[i], y = f[3 * i + 1] / mass[i], z = f[3 * i + 2] / mass[i], long = Math.hypot(x, y, z), k = long > limit ? limit / long : 1; at[3 * i] += x * k; at[3 * i + 1] += y * k; at[3 * i + 2] += z * k; }
    yield at;
  }
  return at;
}
export const reach = at => { let r = 0; for (let i = 0; i < at.length; i += 3) r = max(r, Math.hypot(at[i], at[i + 1], at[i + 2])); return r; };
