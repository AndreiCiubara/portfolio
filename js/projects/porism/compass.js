// Keeps a figure true while a point is dragged. Every hypothesis is an equation in the coordinates of its points;
// after a small pull, Newton's method moves the points as little as possible until all the equations hold again.

// One equation: a sum of directions, logarithms of lengths or lengths of segments, each with a coefficient
const equations = {
  coll: p => p.slice(2).map(q => ['dir', [1, p[0], p[1]], [-1, p[0], q]]),
  para: ([a, b, c, d]) => [['dir', [1, a, b], [-1, c, d]]],
  perp: ([a, b, c, d]) => [['dir', [1, a, b], [-1, c, d], [Math.PI / 2]]],
  cong: ([a, b, c, d]) => [['len', [1, a, b], [-1, c, d]]],
  eqangle: ([a, b, c, d, e, f, g, h]) => [['dir', [1, c, d], [-1, a, b], [-1, g, h], [1, e, f]]],
  eqratio: ([a, b, c, d, e, f, g, h]) => [['log', [1, a, b], [-1, c, d], [-1, e, f], [1, g, h]]],
  cyclic: p => p.slice(3).map(q => ['dir', [1, p[2], p[1]], [-1, p[2], p[0]], [-1, q, p[1]], [1, q, p[0]]]),
  midp: ([m, a, b]) => [['dir', [1, m, a], [-1, m, b]], ['len', [1, m, a], [-1, m, b]]],
  aconst: ([a, b, x], [degrees]) => [['dir', [1, b, x], [-1, b, a], [-degrees * Math.PI / 180]]],
  rconst: ([a, b, c, d], [m, n]) => [['log', [1, a, b], [-1, c, d], [-Math.log(m / n)]]],
};

// names: the points; facts: [predicate, points, numbers]; at: { name: [x, y] }
export function compass(names, facts, at) {
  const n = names.length, index = new Map(names.map((name, i) => [name, 2 * i])), x = new Float64Array(2 * n), kept = new Float64Array(2 * n), give = new Float64Array(2 * n);
  names.forEach((name, i) => { [x[2 * i], x[2 * i + 1]] = at[name]; }); give.fill(1);
  const rows = facts.flatMap(([predicate, points, numbers]) => equations[predicate](points.map(p => index.get(p)), numbers));
  const m = rows.length, J = new Float64Array(m * 2 * n), r = new Float64Array(m), A = new Float64Array(m * m);

  // The equations' values, and their gradients scaled to length one: a value is then a distance
  function measure() {
    let worst = 0; J.fill(0);
    rows.forEach(([kind, ...terms], k) => {
      let value = 0; const row = k * 2 * n;
      for (const [c, i, j] of terms) {
        if (i === undefined) { value += c; continue; }
        const u = x[j] - x[i], v = x[j + 1] - x[i + 1], s = u * u + v * v || 1e-30, l = Math.sqrt(s);
        const [gu, gv] = kind === 'dir' ? [-v / s, u / s] : kind === 'log' ? [u / s, v / s] : [u / l, v / l];
        value += c * (kind === 'dir' ? Math.atan2(v, u) : kind === 'log' ? Math.log(l) : l);
        J[row + j] += c * gu; J[row + j + 1] += c * gv; J[row + i] -= c * gu; J[row + i + 1] -= c * gv;
      }
      if (kind === 'dir') { const turn = Math.cos(value) < 0 ? -1 : 1; value = turn * Math.sin(value); }
      let size = 0; for (let q = 0; q < 2 * n; q++) size += J[row + q] ** 2;
      size = Math.sqrt(size) || 1; for (let q = 0; q < 2 * n; q++) J[row + q] /= size;
      r[k] = value / size; worst = Math.max(worst, Math.abs(r[k]));
    });
    return worst;
  }
  // The smallest step that satisfies the equations to first order: W Jᵀ (J W Jᵀ)⁻¹ r, by Cholesky's method
  function correct() {
    for (let a = 0; a < m; a++) for (let b = 0; b <= a; b++) { let s = a === b ? 1e-9 : 0; for (let q = 0; q < 2 * n; q++) s += J[a * 2 * n + q] * J[b * 2 * n + q] * give[q]; A[a * m + b] = s; }
    for (let a = 0; a < m; a++) for (let b = 0; b <= a; b++) { let s = A[a * m + b]; for (let q = 0; q < b; q++) s -= A[a * m + q] * A[b * m + q]; A[a * m + b] = a === b ? Math.sqrt(Math.max(s, 1e-12)) : s / A[b * m + b]; }
    for (let a = 0; a < m; a++) { let s = r[a]; for (let q = 0; q < a; q++) s -= A[a * m + q] * r[q]; r[a] = s / A[a * m + a]; }
    for (let a = m - 1; a >= 0; a--) { let s = r[a]; for (let q = a + 1; q < m; q++) s -= A[q * m + a] * r[q]; r[a] = s / A[a * m + a]; }
    let longest = 0; const step = new Float64Array(2 * n);
    for (let q = 0; q < 2 * n; q++) { for (let a = 0; a < m; a++) step[q] -= give[q] * J[a * 2 * n + q] * r[a]; longest = Math.max(longest, Math.abs(step[q])); }
    const k = Math.min(1, .15 / longest); for (let q = 0; q < 2 * n; q++) x[q] += k * step[q];
  }
  // Points that an equation joins must stay apart
  const joined = [...new Map(rows.flatMap(([, ...terms]) => terms.filter(t => t.length === 3).map(([, i, j]) => [`${Math.min(i, j)} ${Math.max(i, j)}`, [i, j]]))).values()];
  const collapsed = () => joined.some(([i, j]) => Math.hypot(x[i] - x[j], x[i + 1] - x[j + 1]) < .008);

  return {
    x, index,
    // Moves some points, then restores the figure. A move that would destroy it, or that `holds` turns down, is undone.
    move(change, holds = () => true) {
      kept.set(x); change(x);
      for (let i = 0; i < 12; i++) { const worst = measure(); if (!(worst < 1e6) || worst < 1e-13 || (i > 6 && worst < 1e-11)) break; correct(); }
      if (measure() < 1e-9 && !collapsed() && holds()) return true;
      x.set(kept); return false;
    },
    // How readily each point gives way when the figure is restored
    ease(how) { names.forEach((name, i) => { give[2 * i] = give[2 * i + 1] = how(name); }); },
  };
}
