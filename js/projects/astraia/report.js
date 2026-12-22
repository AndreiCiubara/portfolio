// What Astraia makes of the answers, as in its validation.py and report.py, and a typesetter for the page: Italian syllables and
// TeX's line breaking (Knuth and Plass, 1981).

// Numbers written the Italian or the English way: "175", "175,5", "16.100.000", "16,100,000.50". A lone group after a dot is thousands.
export function parse(raw) {
  let s = raw.trim().replace(/[ \u00a0€]/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replaceAll('.', '');
  else if (/^\d{1,3}(,\d{3}){2,}$/.test(s)) s = s.replaceAll(',', '');
  else if (s.includes(',') && s.includes('.')) s = s.lastIndexOf(',') > s.lastIndexOf('.') ? s.replaceAll('.', '').replaceAll(',', '.') : s.replaceAll(',', '');
  else if (s.split(',').length === 2) s = s.replace(',', '.');
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null;
}

// 16.100.000 and 175,5. An exact half goes to the even digit, as in Python
export function number(v, decimals = 1) {
  const d = Number.isInteger(v) ? 0 : decimals, x = Math.abs(v), half = d && x * 2 ** (d + 1) % 2 === 1;
  const [whole, rest] = (half ? 2 * Math.round(Math.floor(x * 10 ** d) / 2) / 10 ** d : x).toFixed(d).split('.');
  return (v < 0 ? '-' : '') + whole.replace(/\B(?=(\d{3})+$)/g, '.') + (rest ? `,${rest}` : '');
}

export const metrics = ({ scope1 = null, scope2 = null, revenue = null, employees = null }) => {
  const total = scope1 === null && scope2 === null ? null : (scope1 ?? 0) + (scope2 ?? 0);
  return { total, intensity: total === null || !revenue ? null : total / (revenue / 1e6), perEmployee: total === null || !employees ? null : total / employees };
};

const numeric = f => f.kind === 'integer' || f.kind === 'decimal' || f.kind === 'money', value = f => { const s = f.answer.trim(); return s === '' ? null : numeric(f) ? parse(s) : s; };

export const coverage = (fields, requirements) => requirements.map(([, code]) => { const mine = fields.filter(f => f.code === code); return { code, answered: mine.filter(f => value(f) !== null).length, of: mine.length }; });

// The machine-readable report: answers by standard and requirement, in the order in which they are asked
export function exported(fields, requirements) {
  const esrs = {};
  for (const f of fields) if (f.code) {
    const [standard, code, title, pillar] = requirements.find(r => r[1] === f.code);
    ((esrs[standard] ??= {})[code] ??= { title, pillar, datapoints: {} }).datapoints[f.key] = { name: f.name, value: value(f), ...(f.unit && { unit: f.unit }) };
  }
  return esrs;
}

/* ---- the page ---- */

const vowel = /[aeiouàèéìòù]/i, onset = /^(s?([bcdfgptv][lr]|[cg]h[lr]?|gn|gl|[bcdfglmnpqrtvz])|s)$/i;
const foreign = /^(sustainability|champion|operations|manager|mentoring|packaging|audit|report|scope|led|kwp|fsc)\W*$/i;

// Italian syllables: a consonant goes with the vowel after it, and so does a group that can begin a word (st, pr, gn); ll, rt, mp part
export function syllables(word) {
  if (word.length < 5 || /\d/.test(word) || foreign.test(word)) return [word];
  const cuts = []; for (const m of word.matchAll(/-/g)) cuts.push(m.index + 1);
  for (let i = 0; i < word.length; i++) {
    if (!vowel.test(word[i])) continue;
    let j = i + 1; while (j < word.length && !vowel.test(word[j])) j++;
    if (j === word.length || j === i + 1 || word.slice(i, j).includes('-')) continue;
    let c = i + 1; while (c < j - 1 && !onset.test(word.slice(c, j).replace(/['’]/g, ''))) c++;
    if (c >= 2 && word.slice(c).replace(/[^a-zà-ù]/gi, '').length >= 3 && !/['’]$/.test(word.slice(0, c))) cuts.push(c);
  }
  cuts.sort((a, b) => a - b); return [0, ...cuts].map((c, k) => word.slice(c, cuts[k] ?? word.length));
}

// Of all the ways to break a paragraph into lines, the one with the fewest demerits. `words` are { s, w(string) → width }
export function breaks(words, width, { space, stretch = space / 2, shrink = space / 3, hyphen = 50, first = 0 }) {
  const parts = words.flatMap((word, k) => { const cut = word.whole ? [word.s] : syllables(word.s); return cut.map((s, j) => ({ s, k, last: j === cut.length - 1, w: word.w(s), dash: j === cut.length - 1 || s.endsWith('-') ? 0 : word.w('-') })); });
  const n = parts.length, best = [{ cost: 0, from: -1 }];
  for (let b = 1; b <= n; b++) {
    let w = 0, gaps = 0, choice = { cost: Infinity, from: b - 1 };
    for (let a = b - 1; a >= 0; a--) { // a line made of parts a … b - 1
      w += parts[a].w; if (a < b - 1 && parts[a].last) { gaps++; w += space; }
      const room = width - (a ? 0 : first) - w - parts[b - 1].dash; if (room < -gaps * shrink - .01 && a < b - 1) break;
      const r = b === n && room >= 0 ? 0 : room >= 0 ? room / (gaps * stretch || .01) : room / (gaps * shrink || .01);
      const bad = Math.min(1e4, 100 * Math.abs(r) ** 3), broken = parts[b - 1].dash > 0, before = a && parts[a - 1].dash > 0;
      const cost = best[a].cost + (1 + bad + (broken ? hyphen : 0)) ** 2 + (broken && before ? 5000 : 0); if (cost < choice.cost) choice = { cost, from: a };
    }
    best.push(choice);
  }
  const ends = []; for (let b = n; b > 0; b = best[b].from) ends.unshift([best[b].from, b]);
  return ends.map(([a, b]) => { // the pieces of a word that stay together are one string again
    const line = []; for (let i = a; i < b; i++) { const p = parts[i], q = line.at(-1); if (q && q.k === p.k) q.s += p.s; else line.push({ k: p.k, s: p.s, at: p.last && (!i || parts[i - 1].k !== p.k) ? 0 : parts.slice(0, i).reduce((c, x) => c + (x.k === p.k ? x.s.length : 0), 0) }); }
    if (parts[b - 1].dash) line.at(-1).dash = true; return line;
  });
}
