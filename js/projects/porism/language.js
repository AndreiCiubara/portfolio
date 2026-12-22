// Problems and proofs in words, and what to draw for them.
// A claim is a linear equation in one of four languages: directions of lines, logarithms of lengths, lengths, squared lengths.

export const theorems = {
  line: 'parallels', circle: 'inscribed angles', isosceles: 'base angles', 'base-angles': 'base angles, converse', centre: 'angle at the centre', 'on-circle': 'centre, converse',
  'perpendicular-bisector': 'perpendicular bisector', median: 'median to the hypotenuse', AA: 'similar, AA', SAS: 'similar, SAS', SSS: 'similar, SSS', bisector: 'bisector theorem', 'bisector-converse': 'bisector, converse',
  split: 'ratios on a line', thales: 'Thales', 'thales-converse': 'Thales, converse', between: 'between', straight: 'triangle inequality', scale: 'rational ratio', pythagoras: 'Pythagoras', 'pythagoras-converse': 'Pythagoras, converse',
  stewart: 'Stewart', 'stewart-converse': 'Stewart, converse', power: 'power of a point', 'power-converse': 'power, converse', sines: 'law of sines', arcsine: 'equal sines', 'same-point': 'curves cross once', ceva: 'Ceva',
};

/* ---- names ---- */

const capital = name => name[0].toUpperCase() + name.slice(1);
export const label = name => name.length > 1 ? `${name[0].toUpperCase()}_{${name.slice(1)}}` : name.toUpperCase(); // for tex()
const letter = name => name.length > 1 ? `<i>${name[0].toUpperCase()}</i><sub>${name.slice(1).replace(/[a-z]+/, '<i>$&</i>')}</sub>` : `<i>${name.toUpperCase()}</i>`;
const join = names => names.map(letter).join('').replaceAll('</i><i>', '');
const ordered = names => [...names].sort((a, b) => capital(a) < capital(b) ? -1 : 1);
const segment = pair => join(ordered(pair));
const mod = (x, m) => ((x % m) + m) % m;

/* ---- claims ---- */

const common = (a, b) => a.filter(p => b.includes(p));
// The directed angle from line m to line p
function angle(m, p) {
  const shared = common(m, p);
  if (shared.length === 1) { const [v] = shared; return `∠${join([m[0] === v ? m[1] : m[0], v, p[0] === v ? p[1] : p[0]])}`; }
  return `∠(${segment(m)}, ${segment(p)})`;
}
function directions(plus, minus, degrees) {
  if (plus.length === 1 && minus.length === 1) {
    const [p] = plus, [m] = minus, turn = mod(degrees, 180);
    if (turn === 0) return common(p, m).length ? [`${ordered(new Set([...p, ...m])).map(letter).join(', ')} on a line`, { line: [...new Set([...p, ...m])] }] : [`${segment(p)} ∥ ${segment(m)}`, { parallel: [p, m] }];
    if (turn === 90) return [`${segment(p)} ⟂ ${segment(m)}`, { right: [p, m] }];
    return [`${angle(m, p)} = ${mod(-degrees, 180)}°`, { angles: [[m, p]] }];
  }
  if (plus.length === 2 && minus.length === 2) {
    // An angle between two lines that share a point has three letters: prefer that pairing
    let best, most = -1;
    for (const [i, k] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const left = [minus[i], plus[k]], right = [plus[1 - k], minus[1 - i]], score = Math.min(common(...left).length, 1) + Math.min(common(...right).length, 1);
      if (score > most) [most, best] = [score, [left, right]];
    }
    const extra = mod(-degrees, 180); // ∠(m₁, p₁) = ∠(p₂, m₂) + extra
    return [`${angle(...best[0])} = ${angle(...best[1])}${extra ? ` + ${extra}°` : ''}`, { angles: extra ? [best[0]] : best }];
  }
  const sum = list => list.map(p => `dir ${segment(p)}`).join(' + ') || '0', extra = mod(-degrees, 180);
  return [`${sum(plus)} = ${sum(minus)}${extra ? ` + ${extra}°` : ''}`, { segments: [plus, minus] }];
}
function products(terms, constants) {
  let left = terms.filter(t => t[0] > 0).map(([c, ...p]) => [c, p]), right = terms.filter(t => t[0] < 0).map(([c, ...p]) => [-c, p]), up = 1, down = 1, root = 1;
  for (const [c, prime] of constants) c > 0 ? up *= prime ** c : down *= prime ** -c; // up/down · left = right
  if ([...left, ...right].every(([c]) => c === 2)) { [left, right] = [left, right].map(side => side.map(([, p]) => [1, p])); root = 2; }
  const side = (items, factor) => {
    const text = items.map(([c, p]) => segment(p) + (c > 1 ? `<sup>${c}</sup>` : '')).join(' · '); if (factor === 1) return text || '1';
    const exact = Math.round(Math.sqrt(factor)), number = root === 1 ? factor : exact ** 2 === factor ? exact : `√${factor}`; return [number, text].filter(Boolean).join(' · ');
  };
  const equal = up === 1 && down === 1 && left.length === 1 && right.length === 1 && left[0][0] === right[0][0];
  return [`${side(left, up)} = ${side(right, down)}`, equal ? { equal: [left[0][1], right[0][1]] } : { segments: [left.map(t => t[1]), right.map(t => t[1])] }];
}
function sums(terms, square) {
  const mark = square ? '<sup>2</sup>' : '', plus = terms.filter(t => t[0] > 0).map(([c, ...p]) => [c, p]), minus = terms.filter(t => t[0] < 0).map(([c, ...p]) => [-c, p]), segments = { segments: [plus.map(t => t[1]), minus.map(t => t[1])] };
  if (square && plus.length === 2 && minus.length === 2 && [...plus, ...minus].every(([c]) => c === 1)) {
    const i = common(plus[0][1], minus[0][1]).length >= common(plus[0][1], minus[1][1]).length ? 0 : 1;
    return [`${segment(plus[0][1])}² − ${segment(minus[i][1])}² = ${segment(minus[1 - i][1])}² − ${segment(plus[1][1])}²`.replaceAll('²', mark), segments];
  }
  const text = [plus, minus].map(side => side.map(([c, p]) => `${c === 1 ? '' : `${c} `}${segment(p)}${mark}`).join(' + ') || '0');
  if (plus.length > 1 && (minus.length === 1 || minus[0]?.[0] > plus[0][0])) text.reverse();
  return [text.join(' = '), segments];
}
// The sentence of a claim, and the marks a geometer would put on the figure for it
export function claim({ sys, terms }) {
  const constants = terms.filter(t => t.length === 2), pairs = terms.filter(t => t.length === 3);
  if (sys === 'log') return products(pairs, constants);
  if (sys !== 'dir') return sums(pairs, sys === 'sqr');
  const spread = keep => pairs.filter(t => keep(t[0])).flatMap(([c, ...p]) => Array(Math.abs(c)).fill(p));
  return directions(spread(c => c > 0), spread(c => c < 0), constants.reduce((s, [c]) => s + c, 0));
}
// How far the claim is from true on a figure: in degrees for directions, relative for lengths
export function defect({ sys, terms }, at) {
  let sum = 0, size = 0;
  for (const [c, p, q] of terms) {
    if (q === undefined) { sum += sys === 'dir' ? c : c * Math.log(p); continue; }
    const [a, b] = [at(p), at(q)], u = b[0] - a[0], v = b[1] - a[1], l = Math.hypot(u, v);
    const value = sys === 'dir' ? Math.atan2(v, u) * 180 / Math.PI : sys === 'log' ? Math.log(l) : sys === 'len' ? l : l * l; sum += c * value; size += Math.abs(c * value);
  }
  return sys === 'dir' ? Math.abs(sum - 180 * Math.round(sum / 180)) : sys === 'log' ? Math.abs(sum) : Math.abs(sum) / (size || 1);
}

/* ---- problems ---- */

export function parse(text, definitions) {
  const [body, question] = text.split('?').map(s => s.trim()), points = [], clauses = [];
  for (const chunk of body.split(';')) {
    const [left, right] = chunk.split('='), made = left.trim().split(/\s+/).map(p => p.split('@')[0]);
    points.push(...made);
    clauses.push({ made, calls: right.split(',').map(c => {
      const [name, ...words] = c.trim().split(/\s+/), [params, fresh, facts] = definitions[name]; let args = words;
      if (words.length === params.length - fresh.length) { const a = [...made], b = [...words]; args = params.map(p => fresh.includes(p) ? a.shift() : b.shift()); }
      const value = Object.fromEntries(params.map((p, i) => [p, args[i]]));
      return { name, args, value, params, fresh, facts: facts.map(([predicate, ...names]) => [predicate, names.filter(n => n in value && n !== n.toUpperCase()).map(n => value[n]), names.filter(n => n === n.toUpperCase()).map(n => +(value[n] ?? n))]) };
    }) });
  }
  const [predicate, ...args] = question.split(/\s+/);
  return { points, clauses, goal: [predicate, args] };
}

const line = p => segment(p), list = names => names.map(letter).join(', ').replace(/, ([^,]*)$/, ' and $1');
const sentences = {
  free: a => `${list(a)} anywhere`, segment: a => `two points, ${list(a)}`, triangle: a => `a triangle, ${join(a)}`, quadrangle: a => `a quadrilateral, ${join(a)}`, pentagon: a => `a pentagon, ${join(a)}`,
  iso_triangle: ([a, b, c]) => `a triangle ${join([a, b, c])} with ${line([a, b])} = ${line([a, c])}`, r_triangle: ([a, b, c]) => `a triangle ${join([a, b, c])} with a right angle at ${letter(a)}`,
  parallelogram: a => `${join(a)}, a parallelogram`, on_line: ([x, a, b]) => `${letter(x)} on line ${line([a, b])}`, on_pline: ([x, a, b, c]) => `${line([x, a])} ∥ ${line([b, c])}`, on_tline: ([x, a, b, c]) => `${line([x, a])} ⟂ ${line([b, c])}`,
  on_bline: ([x, a, b]) => `${line([x, a])} = ${line([x, b])}`, on_circle: ([x, o, a]) => `${letter(x)} on the circle about ${letter(o)} through ${letter(a)}`, on_circum: ([x, a, b, c]) => `${letter(x)} on circle ${join([a, b, c])}`,
  on_dia: ([x, a, b]) => `${line([x, a])} ⟂ ${line([x, b])}`, on_aline: ([x, a, b, c, d, e]) => `∠${join([x, a, b])} = ∠${join([c, d, e])}`, angle_bisector: ([x, a, b, c]) => `${line([b, x])} bisects ∠${join([a, b, c])}`,
  angle_mirror: ([x, a, b, c]) => `∠${join([a, b, c])} = ∠${join([c, b, x])}`, eqdistance: ([x, a, b, c]) => `${line([x, a])} = ${line([b, c])}`, eqangle2: ([x, a, b, c]) => `∠${join([b, a, x])} = ∠${join([x, c, b])}`, eqangle3: ([x, a, b, d, e, f]) => `∠${join([a, x, b])} = ∠${join([e, d, f])}`,
  midpoint: ([x, a, b]) => `${letter(x)}, the midpoint of ${line([a, b])}`, mirror: ([x, a, b]) => `${letter(x)}, the reflection of ${letter(a)} in ${letter(b)}`, reflect: ([x, a, b, c]) => `${letter(x)}, the reflection of ${letter(a)} in ${line([b, c])}`,
  foot: ([x, a, b, c]) => `${letter(x)}, the foot of the perpendicular from ${letter(a)} to ${line([b, c])}`, circle: ([x, a, b, c]) => `${letter(x)}, the centre of circle ${join([a, b, c])}`, circumcenter: ([x, a, b, c]) => `${letter(x)}, the centre of circle ${join([a, b, c])}`,
  orthocenter: ([x, a, b, c]) => `${letter(x)}, the orthocentre of ${join([a, b, c])}`, incenter: ([x, a, b, c]) => `${letter(x)}, the incentre of ${join([a, b, c])}`, incenter2: ([x, y, z, i, a, b, c]) => `${letter(i)}, the incentre of ${join([a, b, c])}; its circle touches the sides at ${list([x, y, z])}`,
  excenter2: ([x, y, z, i, a, b, c]) => `${letter(i)}, an excentre of ${join([a, b, c])}; its circle touches the sides at ${list([x, y, z])}`, cc_tangent: ([x, y, z, i, o, a, w, b]) => `${line([x, y])} and ${line([z, i])}, tangents to the circles about ${letter(o)} through ${letter(a)} and about ${letter(w)} through ${letter(b)}`,
};
const statements = {
  coll: p => `${ordered(p).map(letter).join(', ')} on a line`, cyclic: p => `${ordered(p).map(letter).join(', ')} on a circle`, para: ([a, b, c, d]) => `${line([a, b])} ∥ ${line([c, d])}`, perp: ([a, b, c, d]) => `${line([a, b])} ⟂ ${line([c, d])}`, cong: ([a, b, c, d]) => `${line([a, b])} = ${line([c, d])}`,
  eqangle: ([a, b, c, d, e, f, g, h]) => `${angle([a, b], [c, d])} = ${angle([e, f], [g, h])}`, eqratio: ([a, b, c, d, e, f, g, h]) => `${line([a, b])} : ${line([c, d])} = ${line([e, f])} : ${line([g, h])}`, midp: ([m, a, b]) => `${letter(m)}, the midpoint of ${line([a, b])}`,
};
export const sentence = clause => { const said = clause.calls.map(c => (sentences[c.name] ?? (a => `${c.name} ${join(a)}`))(c.args)).join(', '); return said[0].toUpperCase() + said.slice(1); };
export const statement = ([predicate, points]) => statements[predicate](points);

/* ---- what to draw: lines through points, circles about a point or through three, areas ---- */

const round = new Set(['circle', 'circumcenter', 'on_circle', 'intersection_lc', 'intersection_cc', 'tangent', 'cc_tangent0', 'cc_tangent', 'incenter2', 'excenter2', 'ninepoints', '2l1c']);
export const look = call => call.fresh.length === call.args.length || ['circle', 'circumcenter'].includes(call.name) ? 'strong' : ['reflect', 'mirror'].includes(call.name) ? 'dashed' : 'weak';
const pairs = p => p.reduce((out, q, i) => i % 2 ? (out.at(-1).push(q), out) : [...out, [q]], []).filter(s => s.length === 2);
export function shapesOfFact([predicate, p]) {
  if (predicate === 'coll' || predicate === 'midp') return [['line', p]];
  if (predicate === 'cyclic') return [['through', p]];
  if (predicate === 'cong' && p[0] === p[2]) return [['about', p.slice(0, 2)]];
  if (predicate === 'simtri' || predicate === 'contri') return [['area', p.slice(0, 3)], ['area', p.slice(3)]];
  return pairs(p).map(s => ['line', s]);
}
export function shapesOfCall(call) {
  const { name, args, value, fresh, params } = call;
  if (fresh.length === params.length && args.length > 1) return args.map((p, i) => ['line', [p, args[(i + 1) % args.length]]]);
  if (name === 'reflect' || name === 'mirror') return [['line', [value.a, value.x]]];
  const middles = new Set(call.facts.filter(f => f[0] === 'coll').map(f => f[1][0])), made = fresh.map(p => value[p]), out = [];
  for (const [predicate, p] of call.facts) {
    if (predicate === 'cong') { if (round.has(name) && p[0] === p[2] && !middles.has(p[0])) out.push(['about', p.slice(0, 2)]); }
    else if (predicate === 'eqangle') { const x = made.find(q => p.includes(q)), all = [...new Set(p)]; if (x && all.length === 4) { const others = all.filter(q => !made.includes(q)), count = q => p.filter(r => r === q).length, corner = others.reduce((a, b) => count(b) > count(a) ? b : a); out.push(['line', [corner, x]]); } }
    else out.push(...shapesOfFact([predicate, p]));
  }
  return out;
}
// The points that a premise says are equally far from two others
const centres = step => step.premises.flatMap(({ claim: { sys, terms } }) => { const p = terms.filter(t => t.length === 3).map(t => t.slice(1)); return sys === 'log' && p.length === 2 ? common(p[0], p[1]) : []; });
export function shapesOfStep(step) {
  const p = step.points.filter(q => typeof q === 'string'), { rule } = step, claimed = new Map(step.claim.terms.filter(t => t.length === 3).map(t => [t.slice(1).join(), t.slice(1)]));
  if (['AA', 'SAS', 'SSS'].includes(rule)) return [['area', p.slice(0, 3)], ['area', p.slice(3)]];
  if (['isosceles', 'base-angles', 'median'].includes(rule)) return [['area', p.slice(0, 3)]];
  if (rule === 'circle') return [['through', p]];
  if (rule === 'centre' || rule === 'on-circle') return [['about', p.slice(0, 2)], ['area', p.slice(0, 3)], ['line', [p[1], p[3]]]];
  if (rule === 'line') return [['line', p]];
  if (rule === 'sines' || rule === 'arcsine') for (let i = 0; i + 2 < p.length; i += 3) for (const q of [p[i], p[i + 2]]) claimed.set([p[i + 1], q].join(), [p[i + 1], q]);
  const out = [...claimed.values()].map(s => ['line', s]);
  if (rule === 'same-point') out.push(...centres(step).map(o => ['about', [o, p[0]]]));
  return out;
}
