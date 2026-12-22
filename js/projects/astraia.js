// Astraia: a fictional company fills in the app's real form. Every letter runs through the ESRS requirement that asks for it and is set
// on the page of the report, in justified lines; the key metrics are read from a nomogram, with a straight edge.
import { mount, motion } from '../figure.js';
import { C, TAU, abs, box, clamp, disc, ease, easeOut, exp, fade, fill, floor, lerp, line, log, max, min, range, round, seg, smooth, stroke, text } from '../draw.js';
import { breaks, coverage, exported, metrics, number, parse } from './astraia/report.js';

const drawing = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const hues = { general: 'ink3', environment: 'c3', social: 'c2', governance: 'c7' }, areas = { 'ESRS 2': 'General', E1: 'Climate change', E5: 'Circular economy', S1: 'Own workforce', S2: 'Value chain', S3: 'Communities', G1: 'Business conduct' };
const chapters = [
  ['Company profile', 'seven questions', 'ESRS 2', 'M4 21V6l8-3v18M12 9l8 2.500V21M2.5 21h19M7 9.500v0M7 13v0M7 16.500v0M16 14v0M16 17.500v0'],
  ['Strategy', 'three questions', 'ESRS 2', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M15.5 8.5 13.500 13.500 8.5 15.500l2-5z'],
  ['Environment', 'six questions', 'E1 and E5', 'M5 19C4 10 9 4.500 20 4c0 10.500-5 16-13 14.500M4 21c1.500-5 4.500-8.500 9-10.500'],
  ['Social', 'five questions', 'S1, S2 and S3', 'M9 11a3.300 3.300 0 1 0 0-6.600A3.300 3.300 0 0 0 9 11M2.500 20c.4-4 3-6 6.500-6s6.100 2 6.500 6M15.500 4.700a3.300 3.300 0 0 1 0 6M17.500 14.300c2.300.7 3.700 2.600 4 5.700'],
  ['Governance', 'two questions', 'G1 and the letter', 'M12 4v16M8 20.500h8M4 7l8-2 8 2M4 7l-2.500 6.500a3 3 0 0 0 5 0zM20 7l-2.500 6.500a3 3 0 0 0 5 0z'],
  ['One more question', 'two declarations', 'E1-5', 'M8 5 2.500 12 8 19M16 5l5.500 7-5.500 7M12 8.500v7M8.500 12h7'],
];
const LEG = .8, FALL = .5, FLY = 2 * LEG + FALL; // seconds from the form to the requirement, from there to the page, and to a letter's place

export default async function (host) {
  const D = await (await fetch(new URL('../../assets/data/astraia.json', import.meta.url))).json(), total = D.steps.reduce((s, x) => s + x.fields.length, 0);
  const F = D.steps.flatMap((s, k) => s.fields.map(f => ({ ...f, step: k, grow: 1 }))), needs = D.requirements.map(([standard, code, title, pillar]) => ({ standard, code, title, hue: hues[pillar], grow: 1 }));
  // One question more, declared like the others: an example that is not in the repository
  const extra = { key: 'consumi_energetici', name: 'Energy consumption', label: 'Consumi Energetici (MWh)', kind: 'decimal', code: 'E1-5', unit: 'MWh', answer: '1.870', step: 2, grow: 0, extra: true }, mix = { standard: 'E1', code: 'E1-5', title: 'Energy consumption and mix', hue: 'c3', grow: 0 };
  F.splice(F.findIndex(f => f.key === 'politiche_mitigazione'), 0, extra); needs.splice(needs.findIndex(r => r.code === 'E1-6'), 0, mix); D.requirements.push(['E1', 'E1-5', mix.title, 'environment']);
  const by = Object.fromEntries(F.map(f => [f.key, f])), need = Object.fromEntries(needs.map(r => [r.code, r])); for (const f of F) Object.assign(f, { need: need[f.code], at: Infinity, rate: 60, gone: -9, off: null, hot: 0, n: f.answer.length });

  host.insertAdjacentHTML('beforeend', `<div class="stage"></div><div class="paper"><div><p class="name"><b></b><span></span></p><p class="aim"></p><div class="matrix"></div></div></div><div class="score"></div>
    <div class="strip ledger six" role="group" aria-label="The five steps, and one question more">${chapters.map(([name, a, b, d]) => `<button type="button" aria-pressed="false">${drawing(d)}<b>${name}</b><span>${a}</span><span>${b}</span></button>`).join('')}</div>`);
  const $ = q => host.querySelector(q), title = $('.name b'), note = $('.name span'), aim = $('.aim'), buttons = [...host.querySelectorAll('.ledger button')], figures = [];

  /* ---- where every answer is: typed at a given time, on its way letter by letter, taken back, or done ---- */

  let now = 0, mode = 2, since = 0, end = 0, held = false, over = null, stirred = 0, hand = 0;
  const back = f => min(90, f.n * 4), done = f => f.at === -Infinity && f.off === null, age = (f, i) => f.off === null ? now - f.at - i / f.rate : FLY - (now - f.off - (f.n - 1 - i) / back(f));
  // The share of an answer's letters that are at least so many seconds on their way: 0 typed, LEG at the requirement, FLY on the page
  const part = (f, s) => f.off !== null ? 1 - clamp((now - f.off - FLY + s) * back(f) / f.n) : f.at === Infinity ? 1 - smooth((now - f.gone) / .6) : clamp((now - f.at - s) * f.rate / f.n);
  const empty = f => { if (f.at !== Infinity && f.off === null) f.gone = now; f.at = Infinity; f.off = null; }, full = f => { f.at = -Infinity; f.off = null; }, answered = f => f.off === null && f.at !== Infinity, tone = f => C[f.need?.hue ?? 'ink3'];
  const type = (f, t) => { f.off = null; f.at = t; f.rate = f.n / clamp(f.n / 62, f.n > 9 ? .8 : f.n / 9, 2.8); return t + f.n / f.rate; };
  // The goal in the company's own answer, an intensity 7% lower next year
  const goal = .93 * parse(by.emissioni_scope1.answer) / (parse(by.fatturato.answer) / 1e6) + .93 * parse(by.emissioni_scope2.answer) / (parse(by.fatturato.answer) / 1e6);
  const value = key => done(by[key]) || part(by[key], 2 * LEG) >= 1 ? parse(by[key].answer) : null, figure = () => metrics({ scope1: value('emissioni_scope1'), scope2: value('emissioni_scope2'), revenue: value('fatturato'), employees: value('dipendenti') });

  function start(m) {
    mode = m; since = now; hand = 0; buttons.forEach((b, k) => b.setAttribute('aria-pressed', k === m)); let t = now + .7;
    for (const f of F) { if (f.extra) continue; if (m === 5 || f.step < m) full(f); else empty(f); } empty(extra);
    if (m === 5) { extra.answer = '1.870'; type(extra, now + 7.2); extra.rate = 7; end = now + 18; }
    else { for (const f of F) if (f.step === m && !f.extra) { t = type(f, t) + .45; if (f.key === 'emissioni_scope2') t += 5; } end = t + FLY + (m === 4 ? 8 : 2.6); }
    if (motion.still) { F.forEach(f => f.extra && m !== 5 ? empty(f) : full(f)); extra.grow = mix.grow = m === 5 ? 1 : 0; since = -99; } stir();
  }
  const stir = () => { stirred = now; if (motion.still) follow(Infinity); figures.forEach(f => f.redraw()); };
  // What the page shows: the paragraph being set, the metrics when their numbers have arrived, the index at the end, or the source
  const scene = () => { if (mode === 5) return 'source'; const s2 = by.emissioni_scope2; if (mode === 2 && now > s2.at + FLY + .5 && now < s2.at + FLY + 4.6) return 'metrics'; return mode === 4 && now > end - 7.5 ? 'index' : 'write'; };
  const landing = () => { const mine = F.filter(f => f.step === mode && !f.extra); return mine.findLast(f => f.at + FLY - .7 < now) ?? mine[0]; };
  const chosen = f => !over || (over.f ? over.f === f : over.code === f.code), blank = () => F.filter(f => f.off !== null);

  let said = ''; const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
  function caption() {
    let a, b, c; const f = over?.f ?? (over ? null : landing()), r = over?.code && need[over.code], list = coverage(F.filter(f => f.grow > .5).map(f => ({ ...f, answer: answered(f) ? f.answer : '' })), needs.filter(r => r.grow > .5).map(r => [r.standard, r.code])), met = list.filter(x => x.answered).length, of = code => list.find(x => x.code === code), what = r => `ESRS ${r.standard === 'ESRS 2' ? '2 ' : ''}${r.code}`;
    if (r) { const x = of(r.code); [a, b, c] = [what(r), `${words[x.answered]} of ${words[x.of]} answered`, `${r.title}.`]; }
    else if (over && f.off !== null) { const x = f.need && of(f.code); [a, b, c] = [f.name, 'left blank', !x ? 'The report goes without it: no requirement asks for this answer.' : x.answered ? `${what(f.need)} still has ${words[x.answered]} of its ${words[x.of]} answers.` : `Nothing is left for ${what(f.need)}: the index of the report marks it as missing.`]; }
    else if (!over && mode === 5) [a, b, c] = ['One more question', 'an example', 'Two declarations in the schema: the form, its checks, the index and the export follow by themselves.'];
    else if (!over && scene() === 'metrics') { const m = figure(); [a, b, c] = ['Key metrics', `${number(m.total)} t of CO₂ equivalent`, 'Scope 1 and 2 per million euro of revenue, the intensity that ESRS E1-6 asks for, and per employee.']; }
    else if (!over && scene() === 'index') [a, b, c] = ['The ESRS index', `${met} of ${list.length} requirements`, 'Every requirement that the five steps cover, and how many of its questions have an answer.'];
    else [a, b, c] = [f.name, f.extra ? 'the new question' : `question ${F.filter(x => !x.extra).indexOf(f) + 1} of ${total}`, f.need ? `Feeds ${what(f.need)}: ${f.need.title}.` : f.key === 'company_name' ? 'The name goes on the cover: no requirement asks for it.' : 'The letter opens the report: no requirement asks for it.'];
    const all = a + b + c; if (all === said) return; said = all; title.textContent = a; note.textContent = b; aim.textContent = c;
  }

  /* ---- the report, laid out as in report.html and broken into lines as TeX does it ---- */

  const ruler = document.createElement('canvas').getContext('2d'), sizes = new Map(), face = (size, style = '') => `${style} ${size}px "CMU Serif", Georgia, serif`, mono = (size, style = '') => `${style} ${size}px "CMU Typewriter", monospace`;
  // The width of a string; the font has no lowered 2, so CO₂ is set in three pieces
  const plain = (s, font) => { const key = font + s; let w = sizes.get(key); if (w === undefined) { ruler.font = font; sizes.set(key, w = ruler.measureText(s).width); } return w; };
  const small2 = font => font.replace(/([\d.]+)px/, (_, v) => `${v * .7}px`), wide = (s, font) => s.includes('₂') ? s.split('₂').reduce((w, p, k) => w + plain(p, font) + (k ? plain('2', small2(font)) : 0), 0) : plain(s, font);
  function write(g, s, x, y, font) { if (g.font !== font) g.font = font; if (!s.includes('₂')) return g.fillText(s, x, y); const size = parseFloat(font.match(/([\d.]+)px/)[1]); s.split('₂').forEach((p, k) => { if (k) { g.font = small2(font); g.fillText('2', x, y + size * .16); x += plain('2', small2(font)); g.font = font; } g.fillText(p, x, y); x += plain(p, font); }); }

  let page = { blocks: [], height: 1, rows: new Map(), place: new Map(), width: 1 };
  function compose(W, em) {
    const lead = em * 1.45, blocks = [], rows = new Map(); let y = 0;
    const set = (f, parts, { x = 0, after = .5, centre, loose, size = em, high = size * 1.45, ...more } = {}) => {
      const list = parts.flatMap(p => [...p.s.matchAll(/\d[\d.,]* (?:t|kWp|giorni)\b\S*|\S+/g)].map(m => { const font = face(p.size ?? size, p.style); return { s: m[0], whole: !p.f || p.echo, f: p.f, at: m.index + (p.from ?? 0), echo: p.echo, soft: p.soft, font, w: s => wide(s, font) }; })), space = wide(' ', face(size)), y0 = y, out = [], ghosts = [];
      breaks(list, W - x, { space }).forEach((row, k, all) => {
        const item = row.map(q => ({ ...list[q.k], s: q.s, at: list[q.k].at + q.at, dash: q.dash })), natural = item.reduce((s, q) => s + q.w(q.s) + (q.dash ? q.w('-') : 0), 0), gaps = item.length - 1, room = W - x - natural, gap = centre || loose || k === all.length - 1 ? min(space, gaps ? room / gaps : space) : gaps ? room / gaps : 0; let at = x + (centre ? (room - gaps * space) / 2 : 0); y += high; let from = null;
        for (const q of item) { const w = q.w(q.s); out.push({ ...q, x: at, y, w, xs: q.f && !q.echo ? range(q.s.length, i => wide(q.s.slice(0, i), q.font)) : null }); if (q.f && !q.echo) from ??= at; at += w + (q.dash ? q.w('-') : 0) + gap; if (q.f && !q.echo) ghosts.at(-1)?.y === y ? ghosts.at(-1).x1 = at - gap : ghosts.push({ x0: from, x1: at - gap, y }); }
      });
      const b = { f, y0: y0 + high * .25, y1: y + high * .3, words: out, ghosts, ...more }; blocks.push(b); y += after * lead; return b;
    };
    const answer = (key, before = [], options = {}) => { const f = by[key], lines = f.answer.split('\n'); let from = 0; lines.forEach((s, k) => { set(f, [...(k ? [] : before), { s, f, from }], { ...options, after: k < lines.length - 1 ? .08 : options.after }); from += s.length + 1; }); };
    const section = s => { y += lead * .75; set(null, [{ s }], { size: em * 1.26, after: .35, rule: true, loose: true }); }, topic = s => set(null, [{ s, style: 'italic' }], { size: em * 1.07, after: .22, loose: true }), item = (key, name, { pre = '', post = '', show } = {}) => { const f = by[key]; set(f, [{ s: `•  ${name}:`, soft: true }, ...(pre ? [{ s: pre, f, echo: true }] : []), { s: show ? show(f) : f.answer, f, echo: show ? true : undefined }, ...(post ? [{ s: post, f, echo: true }] : [])], { x: em * .5, after: .12 }); }, bold = s => ({ s, style: '700' });
    set(null, [{ s: 'Report di Sostenibilità 2025' }], { size: em * 1.75, centre: true, after: .15 }); set(by.company_name, [{ s: by.company_name.answer, f: by.company_name }], { size: em * 1.22, centre: true, after: .1 }); set(null, [{ s: 'Periodo di riferimento: 1 Gennaio 2025 – 31 Dicembre 2025', style: 'italic', soft: true }], { size: em * .9, centre: true, after: .9 });
    blocks.push({ kind: 'metrics', y0: y, y1: y + em * 4.6, words: [], ghosts: [] }); y += em * 4.6 + lead * .4;
    section('Lettera dell’Amministratore Delegato'); answer('lettera_ceo');
    section('Sezione 1: Informazioni Generali (Rif. ESRS 2)'); topic('1.1 Profilo dell’Azienda'); set(null, [{ s: '•  Denominazione:', soft: true }, { s: by.company_name.answer, f: by.company_name, echo: true }], { x: em * .5, after: .12 }); item('sede', 'Sede'); item('settore', 'Settore'); item('mercati', 'Mercati'); item('dipendenti', 'Dipendenti'); item('fatturato', 'Fatturato 2025', { pre: '€' }); y += lead * .3; answer('missione', [bold('Missione:')]);
    topic('1.2 Strategia e Modello di Business'); answer('modello_business'); topic('1.3 Governance della Sostenibilità'); answer('governance_sostenibilita'); topic('1.4 Analisi di Doppia Materialità'); answer('analisi_materialita');
    section('Sezione 2: Performance Ambientale (Tematiche ESRS E)'); topic('2.1 Cambiamento Climatico (ESRS E1)'); set(null, [bold('Emissioni di Gas Serra (GHG):')], { after: .1 }); item('emissioni_scope1', 'Scope 1 (emissioni dirette)', { post: 'tCO₂e' }); item('emissioni_scope2', 'Scope 2 (emissioni indirette da energia)', { post: 'tCO₂e' }); y += lead * .3; answer('politiche_mitigazione', [bold('Politiche di Mitigazione:')]); answer('risultati_obiettivi_clima', [bold('Risultati e Obiettivi:')]);
    topic('2.2 Inquinamento e Rifiuti (ESRS E2 & E5)'); answer('gestione_rifiuti', [bold('Gestione Rifiuti:')]); answer('packaging', [bold('Packaging:')]);
    section('Sezione 3: Performance Sociale (Tematiche ESRS S)'); topic('3.1 La Nostra Forza Lavoro (ESRS S1)'); answer('composizione_forza_lavoro', [bold('Composizione:')]); answer('salute_sicurezza', [bold('Salute e Sicurezza:')]); answer('formazione_sviluppo', [bold('Formazione e Sviluppo:')]); topic('3.2 Catena del Valore e Comunità (ESRS S2 & S3)'); answer('fornitori', [bold('Fornitori:')]); answer('comunita_locali', [bold('Comunità Locali:')]);
    section('Sezione 4: Performance di Governance (Tematiche ESRS G)'); topic('4.1 Condotta Aziendale (ESRS G1)'); answer('condotta_aziendale');
    section('Indice dei Contenuti ESRS'); const index = y, cell = face(em * .94), col = [0, em * 3.9, em * 7.6, W];
    for (const r of needs.filter(r => r !== mix)) { const lines = ['']; for (const w of r.title.split(' ')) wide(`${lines.at(-1)} ${w}`, cell) > col[3] - col[2] - em * 3.4 ? lines.push(w) : lines[lines.length - 1] += (lines.at(-1) ? ' ' : '') + w; const b = { kind: 'row', r, y0: y + lead * .22, y1: y + lead * (lines.length + .22), lines, col, cell, words: [], ghosts: [] }; blocks.push(b); rows.set(r.code, b); y += lead * (lines.length + .08); }
    const place = new Map(); for (const b of blocks) if (b.f) { const p = place.get(b.f); if (p) p.y1 = b.y1; else place.set(b.f, { y0: b.y0, y1: b.y1 }); }
    page = { blocks, rows, place, index, width: W, em, lead, height: y + lead * 1.700 };
  }

  /* ---- the source: two declarations, and what they add to the export ---- */

  const code = ['E1_5 = Disclosure("E1", "E1-5", "Energy consumption and mix",', '                  Pillar.ENVIRONMENT)', '', 'Field(', '    "consumi_energetici",', '    "Energy consumption",', '    "Consumi Energetici (MWh)",', '    "Energia totale consumata nell’anno.",', '    Kind.DECIMAL,', '    E1_5,', '    unit="MWh",', ')'], letters = code.map(s => s.length).reduce((a, n) => [...a, a.at(-1) + n], [0]), pace = 88;
  const float = v => v === null ? 'null' : Number.isInteger(v) ? `${v}.0` : String(v);
  function listing() { // the export as jsonify gives it, folded like in an editor, open where the new answer is
    const out = [['"esrs": {', 0]], esrs = exported(F.map(f => ({ ...f, answer: answered(f) && (done(f) || part(f, FLY) >= 1) ? f.answer : '' })), D.requirements), names = Object.keys(esrs);
    names.forEach((s, i) => { const comma = i < names.length - 1 ? ',' : ''; if (s !== 'E1') return out.push([`"${s}": {…}${comma}`, 1, s]); out.push(['"E1": {', 1]); const codes = Object.keys(esrs.E1);
      codes.forEach((c, j) => { const more = j < codes.length - 1 ? ',' : '', x = esrs.E1[c]; if (c !== 'E1-5') return out.push([`"${c}": {…}${more}`, 2, c]); const d = x.datapoints.consumi_energetici; out.push([`"${c}": {`, 2, c], [`"title": "${x.title}",`, 3, c], [`"pillar": "${x.pillar}",`, 3, c], ['"datapoints": {', 3, c], ['"consumi_energetici": {', 4, c], [`"name": "${d.name}",`, 5, c], [`"value": ${float(d.value)},`, 5, c, 'value'], [`"unit": "${d.unit}"`, 5, c], [`} } }${more}`, 2, c]); }); out.push([`}${comma}`, 1]); });
    out.push(['}', 0]); return out;
  }

  /* ---- the stage: the form at the left, the requirements in the middle, and streams of letters between them and the page ---- */

  const open = range(5, k => +(k === 2)); let view = 0, target = 0, flip = 0, dy = 0, stacked = false, sheet = { w: 1, h: 1, x: 0 }, echo = [], indexed = 0, peek = -1, letGo = 0;
  // Everything on its way to where it should be, a part of the way per moment; without motion it is there at once
  function follow(dt) {
    if (letGo && now > letGo) { over = null; peek = -1; letGo = 0; }
    const pace = v => 1 - exp(-dt * v), k = pace(6), wish = peek >= 0 ? peek : over?.f ? over.f.step : mode === 5 ? 2 : mode, V = page.view, low = max(0, page.height - V), spot = p => p ? clamp((p.y0 + p.y1) / 2 - V * .46, 0, low) : 0, s = scene();
    for (const s of range(5)) open[s] += ((s === wish) - open[s]) * k; const sum = open.reduce((a, b) => a + b); for (const s of range(5)) open[s] /= sum;
    for (const f of F) { f.hot += ((over ? chosen(f) : f === landing() && s === 'write') - f.hot) * k; if (f.at !== -Infinity && f.at !== Infinity && f.off === null && age(f, f.n) > FLY + .4) f.at = -Infinity; }
    mix.grow += ((mode === 5 && now > since + 1.200) - mix.grow) * k; extra.grow += ((mode === 5 && now > since + 3.200) - extra.grow) * k; flip += ((mode === 5) - flip) * pace(5); indexed += ((!over && s === 'index') - indexed) * pace(4); echo = echo.filter(e => now - e.at < 2 * LEG + .6);
    if (now >= hand) target = over ? spot(over.f ? page.place.get(over.f) : page.rows.get(over.code)) : s === 'metrics' ? 0 : s === 'index' ? clamp(page.index - page.lead * 2.600, 0, low) : s === 'write' ? spot(page.place.get(landing())) : target; view += (target - view) * pace(4.500); caption();
  }
  figures.push(mount($('.stage'), fig => {
    let W, H, small, x0, x1, x2, x3, wBox, top, foot, rows = [], heads = [], em; const slots = new Map(), mid = () => (x1 + x2) / 2;
    // An accordion: the open step shows its questions, the others are folded into lines
    function form() {
      const headH = small ? 15 : H > 480 ? 21 : 17, fold = small ? 3.300 : H > 480 ? 6.200 : 4.600, gap = small ? 4 : 6, count = range(5, s => F.reduce((c, f) => c + (f.step === s ? f.grow : 0), 0)), room = H - top - foot - 5 * headH - 4 * gap, folded = count.reduce((c, k, s) => c + k * fold * (1 - open[s]), 0), big = (room - folded) / count.reduce((c, k, s) => c + k * open[s], 0); let y = top; rows = []; heads = [];
      for (const s of range(5)) { heads.push({ s, y0: y, y1: y += headH }); for (const f of F) if (f.step === s && f.grow > .01) { const h = lerp(fold, big, open[s]) * f.grow; rows.push({ f, y0: y, y1: y += h, open: open[s] * f.grow }); } y += gap; }
    }
    // The requirements, in the order of the standards; a box is taller when there is more to say
    function boxes() {
      const least = small ? 13.500 : H > 480 ? 19 : 15, live = needs.filter(r => r.grow > .01), groups = live.filter((r, i) => i && r.standard !== live[i - 1].standard).length, near = small ? 2.500 : 5, far = small ? 8 : H > 480 ? 20 : 13, chars = r => F.reduce((c, f) => c + (f.need === r ? f.n + 8 : 0), 0) * r.grow, all = live.reduce((c, r) => c + chars(r), 0), room = H - top - foot - groups * far - (live.length - 1 - groups) * near - (small ? 0 : 12), k = max(0, room - live.length * least) / all; let y = top + (small ? 0 : 12);
      live.forEach((r, i) => { if (i) y += r.standard === live[i - 1].standard ? near * r.grow : far; r.first = !i || r.standard !== live[i - 1].standard; r.y0 = y; r.y1 = y += (least + chars(r) * k) * r.grow; let a = r.y0 + 2, b = r.y0 + 2; const mine = F.filter(f => f.need === r), share = f => (f.n + 8) * f.grow / (chars(r) || 1) * (r.y1 - r.y0 - 4); for (const f of mine) { slots.set(f, { in: a + share(f) / 2, h: share(f) / 2 }); a += share(f); } const kin = live.filter(q => q.standard === r.standard), full = r.y1 - r.y0 - 4 || 1; for (const f of mine.toSorted((p, q) => (page.place.get(p)?.y0 ?? 0) - (page.place.get(q)?.y0 ?? 0))) { const s = slots.get(f); s.from = (b - r.y0 - 2) / full; s.out = b + share(f) / 2; b += share(f); s.to = (b - r.y0 - 2) / full; s.kin = [kin.indexOf(r), kin.length]; } });
      slots.set(by.company_name, { in: top - (small ? 6 : 13), out: top - (small ? 6 : 13), h: 2 }); slots.set(by.lettera_ceo, { in: y + (small ? 7 : 11), out: y + (small ? 7 : 11), h: small ? 3 : 6 });
    }
    // Where a stream ends: at its paragraph, its line of the index or its line of the export, or at the edge beyond which that lies
    function dock(f) {
      const scale = stacked ? sheet.h / page.height : 1, low = stacked ? top : dy, high = stacked ? top + sheet.h : dy + page.view, to = (a, b) => { const p = low + (a - (stacked ? 0 : view)) * scale, q = low + (b - (stacked ? 0 : view)) * scale, u = clamp(p, low + 3, high - 5), v = clamp(q, low + 5, high - 3); return [u, max(v, u + (stacked ? 1.200 : 2.500))]; }, p = page.place.get(f) ?? { y0: 0, y1: 1 }; let [a, b] = to(p.y0, p.y1);
      if (indexed > .001 && f.need) { const r = page.rows.get(f.code), s = slots.get(f); if (r) { const [c, d] = to(lerp(r.y0, r.y1, s.from), lerp(r.y0, r.y1, s.to)); a = lerp(a, c, indexed); b = lerp(b, d, indexed); } }
      if (flip > .001) { const s = slots.get(f), own = page.lines?.get(f.code), whole = own ?? page.lines?.get(f.need?.standard) ?? [0, 2], [i, m] = own || !f.need ? [0, 1] : s.kin, e = f.need ? [lerp(...whole, (i + s.from) / m), lerp(...whole, (i + s.to) / m)] : whole, [c, d] = stacked ? [a, b] : [clamp(dy + e[0], low + 3, high - 5), clamp(dy + e[1], low + 5, high - 3)]; a = lerp(a, c, flip); b = lerp(b, max(d, c + 2), flip); }
      return [(a + b) / 2, (b - a) / 2];
    }
    const row = f => rows.find(r => r.f === f), at = (a, b, u) => { const v = 1 - u, m = (a[0] + b[0]) / 2; return [v * v * v * a[0] + 3 * v * u * m + u * u * u * b[0], lerp(a[1], b[1], u * u * (3 - 2 * u)), lerp(a[2], b[2], u * u * (3 - 2 * u))]; };
    function ends(f) { const s = slots.get(f), r = row(f), y = (r.y0 + r.y1) / 2, h = min((r.y1 - r.y0) / 2 - .4, max(s.h, 1.200)), [d, k] = dock(f), a = f.need ? x1 : mid(), b = f.need ? x2 : mid(); return [[x0, y, h], [a, s.in, s.h], [b, s.out, s.h], [x3, d, k]]; }
    const ribbon = (g, a, b, p, q) => { const m = (a[0] + b[0]) / 2; g.moveTo(a[0], a[1] - a[2] * p); g.bezierCurveTo(m, a[1] - a[2] * p, m, b[1] - b[2] * q, b[0], b[1] - b[2] * q); g.lineTo(b[0], b[1] + b[2] * q); g.bezierCurveTo(m, b[1] + b[2] * q, m, a[1] + a[2] * p, a[0], a[1] + a[2] * p); g.closePath(); };
    const hit = p => { if (p.x < x0 + 12) { const r = rows.find(r => p.y >= r.y0 && p.y < r.y1), h = heads.find(h => p.y >= h.y0 && p.y < h.y1 + 1); return r ? { f: r.f, s: r.f.step } : h ? { s: h.s } : null; } const r = needs.find(r => r.grow > .5 && p.x > x1 - 8 && p.x < x2 + 8 && p.y >= r.y0 - 2 && p.y <= r.y1 + 2); return r ? { code: r.code } : null; };
    // The text of a question in the form, in lines
    function wrap(f, width, font) { const key = `${f.answer}|${width}|${font}`; if (f.wrap?.key === key) return f.wrap.lines; const lines = []; let from = 0; for (const s of f.answer.split('\n')) { let ln = { s: '', at: from }; for (const m of s.matchAll(/\S+\s*/g)) { if (ln.s && wide((ln.s + m[0]).trimEnd(), font) > width) { lines.push(ln); ln = { s: '', at: from + m.index }; } ln.s += m[0]; } lines.push(ln); from += s.length + 1; } f.wrap = { key, lines }; return lines; }
    return {
      still: 0, idle: () => held && now > end && now - stirred > 2.500,
      layout(w, h) {
        W = w; H = h; small = w < 440; em = small ? 11 : w < 620 ? 12 : 12.800; const box = host.querySelector('.matrix').getBoundingClientRect(), me = fig.canvas.getBoundingClientRect(); stacked = box.top > me.bottom - 4; dy = box.top - me.top; page.view = box.height;
        top = small ? 62 : 78; foot = small ? 18 : 30; wBox = small ? 42 : 58; x0 = small ? w * .43 : stacked ? w * .40 : w * .42; x1 = small ? w * .56 : stacked ? w * .52 : w * .63; x2 = x1 + wBox; sheet.w = small ? 54 : 132; sheet.x = stacked ? w - sheet.w - (small ? 14 : 28) : w; sheet.h = h - top - foot; x3 = stacked ? sheet.x : w;
      },
      step(dt) {
        now += dt; follow(dt); if (now > end && !held && !over) start(mode === 5 ? 0 : mode + 1); figures.forEach(f => f !== fig && f.redraw());
      },
      move(p) { const h = hit(p), was = over; peek = h?.s ?? -1; over = h && (h.f || h.code) ? h : null; fig.canvas.style.cursor = h ? 'pointer' : ''; if (over?.f !== was?.f || over?.code !== was?.code) hand = 0; stir(); },
      leave() { if (fig.pointer.type === 'touch' && over) letGo = now + 4; else { over = null; peek = -1; } stir(); }, // a finger leaves at once: what it chose stays for a while
      down(p) { const h = hit(p), folded = p.type === 'touch' && h?.f && open[h.s] < .5; letGo = 0; if (h?.f && !folded) { held = true; if (h.f.off === null && done(h.f)) h.f.off = motion.still ? -99 : now; else if (motion.still) full(h.f); else type(h.f, now); end = max(end, now + 3); } else if (h && h.s !== undefined) { held = true; over = null; start(h.s); } stir(); return false; },
      draw(g) {
        form(); boxes(); const paper = fig.ground, dim = f => over && !chosen(f) ? .3 : 1;
        // Streams, as wide as the letters that have passed
        for (const f of F.toSorted((a, b) => a.hot - b.hot)) {
          if (f.grow < .02) continue; const e = ends(f), c = tone(f), ready = mode === 5 ? (f.need ? smooth((now - since - 5.400) / .9) : 0) + 1 - smooth((now - since) / .5) : 1, p = [part(f, 0), part(f, LEG), part(f, LEG) * ready, part(f, 2 * LEG) * ready], a = (C.dark ? .17 : .15) * dim(f) + .2 * f.hot; if (f.at === Infinity && now - f.gone > .7 && f.off === null) { g.beginPath(); for (const [u, v] of [[e[0], e[1]], [e[2], e[3]]]) { const m = (u[0] + v[0]) / 2; g.moveTo(u[0], u[1]); g.bezierCurveTo(m, u[1], m, v[1], v[0], v[1]); } stroke(g, fade(C.ink, .07), .8); continue; }
          g.beginPath(); ribbon(g, e[0], e[1], p[0], p[1]); if (!f.need) ribbon(g, e[1], e[3], p[1], p[3]); else ribbon(g, e[2], e[3], p[2], p[3]); fill(g, fade(c, a)); if (f.hot > .3) stroke(g, fade(c, .5 * f.hot), .8);
        }
        // Letters under way
        g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        for (const f of F) {
          if (f.grow < .02 || f.at === Infinity || (done(f) && !echo.some(e => e.f === f))) continue; const e = ends(f), c = tone(f), few = f.n < 14, size = few ? em * 1.080 : em * .82, r = row(f); g.font = face(size); g.fillStyle = few ? C.ink : fade(f.need ? c : C.ink2, .95 * dim(f));
          const send = (ch, i, a) => { if (ch <= ' ') return; const lane = few ? 0 : ((i * 7919 % 97) / 97 - .5) * 1.500; if (a < LEG) { const u = a / LEG, q = at(e[0], e[1], u), k = smooth(u / .25); if (f.need || u < 1) g.fillText(ch, lerp(e[0][0] - (r.open > .5 ? min(120, (x0 - 60) * .5) : 10), q[0], k), q[1] + lane * q[2] + size * .3); } else { const u = (a - LEG) / LEG; if (u > 1) return; const q = at(e[2], e[3], u); g.fillText(ch, q[0], q[1] + lane * q[2] + size * .3); } };
          if (!done(f)) for (let i = 0; i < f.n; i++) { const a = age(f, i); if (a > 0 && a < 2 * LEG) send(f.answer[i], i, a); } for (const e of echo) if (e.f === f) for (let i = 0; i < e.s.length; i++) send(e.s[i], i, now - e.at - i * .07);
        }
        // Requirements
        for (const r of needs) {
          if (r.grow < .02) continue; const mine = F.filter(f => f.need === r), n = mine.reduce((s, f) => s + f.n * f.grow, 0) || 1, level = mine.reduce((s, f) => s + part(f, LEG) * f.n * f.grow, 0) / n, c = C[r.hue], hot = max(...mine.map(f => f.hot)), h = r.y1 - r.y0, v = over && !mine.some(chosen) ? .35 : 1; g.globalAlpha = r.grow * v;
          box(g, x1, r.y0, wBox, h, 4); fill(g, paper); if (level > .001) { g.save(); box(g, x1, r.y0, wBox, h, 4); g.clip(); box(g, x1, r.y0, wBox * level, h); fill(g, fade(c, .22 + .16 * hot)); g.restore(); } box(g, x1, r.y0, wBox, h, 4); stroke(g, level > .001 ? fade(c, .55 + .45 * hot) : C.edge, hot > .4 ? 1.500 : 1, level > .001 ? null : [2, 3]); text(g, r.code, x1 + wBox / 2, (r.y0 + r.y1) / 2, { size: small ? 10.500 : em, color: level > .5 ? C.ink : C.ink3 });
          if (!small && r.first && H > 480) text(g, `${r.standard === 'ESRS 2' ? 'ESRS 2' : r.standard}  ${areas[r.standard]}`, x1 + wBox / 2, r.y0 - 9, { size: 11, style: 'italic', color: C.ink3, halo: paper, width: 5 }); g.globalAlpha = 1;
        }
        // The form
        const xs = small ? 14 : 20, xt = small ? 29 : 44, font = face(em), width = x0 - xt - (small ? 4 : 10);
        for (const h of heads) {
          const mine = F.filter(f => f.step === h.s && f.grow > .5), ready = mine.reduce((s, f) => s + part(f, 0) * (answered(f) ? 1 : 0), 0) / mine.length, y = (h.y0 + h.y1) / 2, r = small ? 5 : 7.500, cx = xs + r, on = open[h.s]; disc(g, cx, y, r); stroke(g, C.edge); if (ready > .999) { disc(g, cx, y, r); fill(g, mixed(C.ink3, C.ink, on)); } else if (ready > 0) { g.beginPath(); g.arc(cx, y, r, -TAU / 4, -TAU / 4 + TAU * ready); stroke(g, C.ink, 1.500); }
          text(g, String(h.s + 1), cx, y, { size: small ? 8 : 10.500, color: ready > .999 ? paper : C.ink2 }); text(g, chapters[h.s][0], xt, y, { size: small ? 12 : em * 1.120, align: 'left', color: on > .5 ? C.ink : C.ink2 }); if (!small) { const got = mine.filter(f => part(f, 0) >= 1 && answered(f)).length; text(g, `${got} of ${mine.length}`, x0 - 2, y, { size: 11, align: 'right', style: 'italic', color: C.ink3 }); }
        }
        for (const r of rows) {
          const { f } = r, h = r.y1 - r.y0, v = dim(f), typed = f.off !== null ? 0 : f.at === -Infinity ? f.n : f.at === Infinity ? 0 : clamp(floor((now - f.at) * f.rate), 0, f.n), busy = typed > 0 && typed < f.n;
          if (r.open < .98) { g.globalAlpha = (1 - r.open) * v; const y = r.y1 - h * .3; if (typed) { g.save(); g.beginPath(); g.rect(xt, r.y0 - 2, width, h + 4); g.clip(); write(g, (g.textAlign = 'left', g.fillStyle = f.hot > .4 ? C.ink : C.ink3, f.answer.slice(0, typed).replaceAll('\n', ' ')), xt, y, face(small ? 3.600 : H > 480 ? 5.400 : 4.300)); g.restore(); } else { seg(g, xt, y, xt + width, y); stroke(g, C.rule, .8, f.off !== null ? [2, 3] : null); } g.globalAlpha = 1; }
          if (r.open > .02 && h > 9) {
            const two = h > (small ? 40 : 25), label = two ? clamp(h * .4, 10.500, em * 1.200) : 0, lead = em * 1.260, lines = wrap(f, width, font), fit = max(1, floor((h - label - 1) / lead)), last = busy ? lines.findLastIndex(l => l.at <= typed) : 0, first = busy ? max(0, last - fit + 1) : 0; f.top = f.top === undefined || abs(f.top - first) > 9 ? first : f.top + (first - f.top) * .2; g.globalAlpha = r.open * v; g.textBaseline = 'alphabetic';
            if (two) text(g, f.name, xt, r.y0 + label * .52, { size: min(em * .86, label * .86, em * .86 * width / wide(f.name, face(em * .86, 'italic'))), style: 'italic', align: 'left', color: f.hot > .4 ? C.ink2 : C.ink3 }); const y0 = r.y0 + label; g.save(); g.beginPath(); g.rect(xt - 2, y0, width + 8, min(h - (y0 - r.y0) - 1, fit * lead + em * .1)); g.clip(); g.textAlign = 'left'; g.fillStyle = C.ink;
            if (typed) lines.forEach((l, i) => { const y = y0 + (i - f.top + (two && h < 33 ? .74 : .82)) * lead; if (l.at > typed || y < y0 - 4 || y > r.y1 + lead) return; let s = l.s.trimEnd(); const cut = !busy && i === fit - 1 && lines.length > fit; if (cut) { while (s && wide(`${s} …`, font) > width) s = s.slice(0, s.lastIndexOf(' ')); s += ' …'; } s = s.slice(0, max(0, typed - l.at)); g.fillStyle = C.ink; write(g, s, xt, y, font); if (busy && i === last && now % .8 < .5) { box(g, xt + wide(s, font) + 1.500, y - em * .75, 1.200, em * .95); fill(g, C.ink); } }); else if (f.off !== null) text(g, 'left blank', xt, y0 + lead * .5, { size: em * .92, style: 'italic', align: 'left', color: C.ink3 }); else if (!two) text(g, f.name, xt, y0 + lead * .5, { size: em * .86, style: 'italic', align: 'left', color: C.ink3 });
            g.restore(); seg(g, xt, r.y1 - .5, xt + width, r.y1 - .5); stroke(g, busy ? C.ink2 : C.rule, busy ? 1.200 : .8); g.globalAlpha = 1;
          }
        }
        // The whole report in small, where there is no room for the page beside the form
        if (stacked) {
          const k = sheet.w / page.width, q = sheet.h / page.height; box(g, sheet.x, top, sheet.w, sheet.h, 2); fill(g, paper); stroke(g, C.edge);
          for (const b of page.blocks) { const pad = sheet.w * .1, zoom = (sheet.w - 2 * pad) / page.width; if (b.kind === 'metrics') { for (const i of range(3)) { box(g, sheet.x + pad + i * (sheet.w - 2 * pad) / 3 + 1, top + b.y0 * q, (sheet.w - 2 * pad) / 3 - 2, (b.y1 - b.y0) * q, 1); stroke(g, C.edge, .7); } continue; } if (b.kind === 'row') { const y = top + (b.y0 + b.y1) / 2 * q; seg(g, sheet.x + pad, y, sheet.x + sheet.w - pad, y); stroke(g, fade(C.ink, .22), .7); continue; } const p = b.f ? part(b.f, 2 * LEG) * (answered(b.f) || b.f.off !== null ? 1 : 0) : 1, lines = new Map(); for (const w of b.words) { const l = lines.get(w.y) ?? [w.x, 0]; l[1] = w.x + w.w; lines.set(w.y, l); } let i = 0; for (const [y, [a, c]] of lines) { const show = clamp(p * lines.size - i++); if (!show) continue; seg(g, sheet.x + pad + a * zoom, top + y * q - .8, sheet.x + pad + lerp(a, c, show) * zoom, top + y * q - .8); stroke(g, b.f ? fade(tone(b.f), (.55 + .45 * b.f.hot) * dim(b.f)) : fade(C.ink, .55), b.rule ? 1.300 : max(.7, q * 6)); } }
          if (flip < .5) { box(g, sheet.x - 3, top + view * q, sheet.w + 6, page.view * q, 2); stroke(g, C.ink2, 1); }
        }
        text(g, small ? 'Where does an answer go?' : 'Where does every answer go?', 20, small ? 27 : 28, { size: small ? 15.500 : 18, align: 'left', color: C.ink }); text(g, small ? 'the real form, a fictional company' : 'The questions are the app’s own, the company that answers is fictional', 20, small ? 46 : 50, { size: small ? 12 : 13, style: 'italic', align: 'left', color: C.ink3 });
        if (!small) text(g, 'click an answer to leave it blank', 20, H - 14, { size: 12.500, style: 'italic', align: 'left', color: C.ink3 });
      },
      hover: true,
    };
  }));
  const mixed = (a, b, t) => t > .5 ? b : a;

  /* ---- the page, set letter by letter, with the requirement in the margin of every paragraph ---- */

  figures.push(mount($('.matrix'), fig => {
    let W, H, small, xb, xt, em, grab = null; const spotted = p => { const y = p.y + view - 6, b = page.blocks.find(b => y >= b.y0 - 3 && y < b.y1 + 5 && (b.f || b.kind === 'row')); return !b ? null : b.f ? { f: b.f } : { code: b.r.code }; };
    return {
      still: 0, idle: () => held && now > end && now - stirred > 2.500,
      layout(w, h) { W = w; H = h; small = w < 420; xb = small ? 45 : 66; xt = small ? 54 : 80; em = small ? 12.300 : w < 480 ? 13 : 13.800; compose(w - xt - (small ? 16 : 34), em); page.view = h; if (motion.still) stir(); },
      move(p) { if (grab) { hand = now + 8; target = view = clamp(grab.view - (p.y - grab.y), 0, max(0, page.height - H)); return stir(); } if (mode === 5 && !held) return; const s = mode === 5 ? null : spotted(p); over = s; hand = now + .5; stir(); }, leave() { over = null; stir(); },
      down(p) { if (mode === 5) return false; grab = { y: p.y, view }; hand = now + 8; }, up() { grab = null; },
      key(e) { const by = { ArrowDown: 60, ArrowUp: -60, PageDown: H * .8, PageUp: -H * .8, Home: -1e5, End: 1e5 }[e.key]; if (!by) return false; hand = now + 12; target = clamp(target + by, 0, max(0, page.height - H)); if (motion.still) view = target; stir(); },
      draw(g) {
        const paper = fig.ground, dim = f => over && !(f ? chosen(f) : false) ? .38 : 1;
        if (flip < .995) {
          g.save(); g.translate(-smooth(flip) * W, 0); g.globalAlpha = 1 - flip; const oy = -view;
          // Streams arrive at the margin
          let before; for (const b of page.blocks) { if (!b.f || b.y1 + oy < -40 || b.y0 + oy > H + 40) { if (b.words.length && !b.f) before = null; continue; } const f = b.f, p = part(f, 2 * LEG), c = tone(f), y0 = b.y0 + oy, y1 = b.y1 + oy, v = over && !chosen(f) ? .3 : 1; if (p > .001 && indexed < .99) { const h = (y1 - y0) * p, m = (y0 + y1) / 2, wash = g.createLinearGradient(0, 0, xb, 0); wash.addColorStop(0, fade(c, ((C.dark ? .17 : .15) * v + .2 * f.hot) * (1 - indexed))); wash.addColorStop(1, fade(c, .04 * v)); box(g, 0, m - h / 2, xb, h); fill(g, wash); seg(g, xb, m - h / 2 + 1, xb, m + h / 2 - 1); stroke(g, fade(c, (.7 + .3 * f.hot) * v), 2); } if (f.code && f.code !== before) { g.textAlign = 'left'; text(g, f.code, xb - 8, b.words[0].y + oy - em * .3, { size: small ? 10.500 : 12, align: 'right', color: p > .5 ? C.ink2 : C.ink3 }); } before = f.code; }
          g.translate(xt, oy); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          for (const b of page.blocks) {
            if (b.y1 + oy < -30 || b.y0 + oy > H + 40) continue;
            if (b.kind === 'metrics') { const m = figure(), wBox = (page.width - 16) / 3, list = [[m.total, 'tCO₂e', 'Emissioni Scope 1 + 2'], [m.intensity, 'tCO₂e / M€', 'Intensità · E1-6'], [m.perEmployee, 'tCO₂e', 'Per dipendente']]; list.forEach(([v, unit, name], i) => { const x = i * (wBox + 8), h = b.y1 - b.y0; box(g, x, b.y0, wBox, h, 5); fill(g, fade(C.ink, C.dark ? .035 : .025)); stroke(g, C.rule); const s = v === null ? '–' : number(v), big = face(em * (small ? 1.350 : 1.700)); g.fillStyle = v === null ? C.ink3 : C.ink; g.globalAlpha = (1 - flip) * dim(null); write(g, s, x + em * .8, b.y0 + h * .5, big); g.fillStyle = C.ink3; if (v !== null) write(g, unit, x + em * .8 + wide(s, big) + 5, b.y0 + h * .5, face(em * (small ? .7 : .8))); write(g, name, x + em * .8, b.y0 + h * .82, face(em * (small ? .66 : .8), 'italic')); g.globalAlpha = 1 - flip; }); continue; }
            if (b.kind === 'row') { const mine = F.filter(f => f.need === b.r), got = mine.filter(f => part(f, FLY) >= 1 && answered(f)).length, y = b.y0 + page.lead * .68, k = page.blocks.indexOf(b) - page.blocks.findIndex(x => x.kind === 'row'), on = scene() === 'index' ? clamp((now - end + 7 - k * .13) * 4) : 1; g.globalAlpha = (1 - flip) * (over && over.code !== b.r.code ? .38 : 1); if (indexed > .01) { const c = C[b.r.hue], h = b.y1 - b.y0 - 3; const wash = g.createLinearGradient(-xt, 0, xb - xt, 0); wash.addColorStop(0, fade(c, .16 * indexed)); wash.addColorStop(1, fade(c, .04 * indexed)); box(g, -xt, b.y0 + 1.500, xb, h); fill(g, wash); seg(g, xb - xt, b.y0 + 2.500, xb - xt, b.y0 + h); stroke(g, fade(c, .8 * indexed), 2); } g.fillStyle = C.ink3; write(g, b.r.standard, b.col[0], y, b.cell); g.fillStyle = got ? C.ink : C.ink3; write(g, b.r.code, b.col[1], y, b.cell); g.fillStyle = got ? C.ink2 : C.ink3; b.lines.forEach((s, i) => write(g, s, b.col[2], y + i * page.lead, b.cell)); const s = `${got}/${mine.length}`, w = wide(s, b.cell); g.fillStyle = got ? C.ink : C.ink3; write(g, s, b.col[3] - w, y, b.cell); if (got && on > 0) { const x = b.col[3] - w - em * 1.050; line(g, [[x, y - em * .28], [x + em * .24, y - em * .04], [x + em * .68, y - em * .62]].slice(0, on < .5 ? 2 : 3)); stroke(g, C.ink, 1.400); } seg(g, 0, b.y1 + 1, page.width, b.y1 + 1); stroke(g, C.rule, .8); g.globalAlpha = 1 - flip; continue; }
            // Lines waiting to be written, and the words
            if (b.f) { const p = part(b.f, FLY); if (p < 1) for (const r of b.ghosts) { seg(g, r.x0, r.y + 2.500, r.x1, r.y + 2.500); stroke(g, fade(C.ink, .11 * (1 - p)), 1, b.f.off !== null ? [2, 4] : null); } }
            if (b.rule) { const y = b.y1 + 2; seg(g, 0, y, page.width, y); stroke(g, C.rule); }
            for (const w of b.words) {
              const f = w.f, v = (1 - flip) * dim(b.f ?? f); if (!f) { g.globalAlpha = v; g.fillStyle = w.soft ? C.ink3 : C.ink; write(g, w.s, w.x, w.y, w.font); if (w.dash) write(g, '-', w.x + w.w, w.y, w.font); continue; }
              const ink = f.hot > .3 ? C.ink : C.ink2; if (w.echo) { const p = smooth((part(f, FLY) - .9) * 10); if (p > 0) { g.globalAlpha = v * p; g.fillStyle = ink; write(g, w.s, w.x, w.y, w.font); } continue; }
              if (done(f)) { g.globalAlpha = v; g.fillStyle = ink; write(g, w.s, w.x, w.y, w.font); if (w.dash && !w.s.endsWith('-')) write(g, '-', w.x + w.w, w.y, w.font); continue; } if (f.at === Infinity) { const p = part(f, 0); if (p > 0) { g.globalAlpha = v * p; g.fillStyle = C.ink2; write(g, w.s, w.x, w.y, w.font); } continue; }
              const last = age(f, w.at + w.s.length - 1), first = age(f, w.at); if (first < 2 * LEG && last < 2 * LEG) continue; g.globalAlpha = v; const all = (a) => a >= FLY; if (all(first) && all(last)) { g.fillStyle = ink; write(g, w.s, w.x, w.y, w.font); if (w.dash) write(g, '-', w.x + w.w, w.y, w.font); continue; }
              const [d, k] = [(page.place.get(f).y0 + page.place.get(f).y1) / 2, (page.place.get(f).y1 - page.place.get(f).y0) / 2]; g.font = w.font; for (let i = 0; i < w.s.length; i++) { const a = age(f, w.at + i); if (a < 2 * LEG) continue; const u = clamp((a - 2 * LEG) / FALL), lane = ((w.at + i) * 7919 % 97 / 97 - .5) * 1.500; g.fillStyle = u < 1 ? (f.need ? tone(f) : C.ink2) : ink; g.fillText(w.s[i], lerp(-xt, w.x + w.xs[i], u * (1.500 - .5 * u)), lerp(d + lane * k, w.y, smooth(u * 1.200))); }
            }
          }
          g.restore();
        }
        if (flip > .005) {
          const size = small ? 10.300 : 12.300, lead = size * 1.380, font = mono(size), typed = max(0, now - since - .6) * pace, list = listing(), born = since + 5.400, shown = clamp((now - born) * 26, 0, list.length), left = xt - (small ? 6 : 0), y1 = 26, y2 = y1 + (code.length + 1.900) * lead, tall = y2 + list.length * lead + 14, off = now > born ? max(0, min(tall - H, y2 + (small ? 14 : list.length) * lead - H + 14)) * smooth((now - born) / 1.200) : 0; g.save(); g.translate((1 - smooth(flip)) * W, -off); g.globalAlpha = smooth(flip); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
          text(g, 'disclosures.py', W - (small ? 14 : 28), 14, { size: small ? 11 : 12.500, style: 'italic', align: 'right', color: C.ink3 }); code.forEach((s, i) => { const t = s.slice(0, max(0, floor(typed - letters[i]))), y = y1 + i * lead + size; paint(g, t, left, y, font); if (t.length < s.length && typed > letters[i] && (t.length || i === 0 || typed >= letters[i])) { if (now % .8 < .5) { box(g, left + wide(t, font) + 1, y - size * .8, size * .5, size); fill(g, fade(C.ink, .55)); } } });
          const first = !page.lines; page.lines = new Map(); if (now > born) text(g, 'report.json', W - (small ? 14 : 28), y2 - lead * .55, { size: small ? 11 : 12.500, style: 'italic', align: 'right', color: C.ink3 }); seg(g, left, y2 - lead * 1.050, W - (small ? 14 : 28), y2 - lead * 1.050); stroke(g, fade(C.ink, .12 * smooth((now - born) * 2)));
          list.forEach(([s, deep, key, mark], i) => { const y = y2 + i * lead + size * .8, x = left + deep * size * 1.050; if (key) { const e = page.lines.get(key) ?? [y - size - off, 0]; e[1] = y + size * .35 - off; page.lines.set(key, e); } if (i >= shown) return; const fresh = key === 'E1-5'; paint(g, s, x, y, font, !fresh); if (mark && age(extra, 0) > 2 * LEG && !done(extra)) for (let j = 0; j < extra.n; j++) { const u = easeOut((age(extra, j) - 2 * LEG) / FALL); if (u > 0 && u < 1) { g.fillStyle = C.c3; g.font = font; g.fillText(extra.answer[j], lerp(-6, x + wide('"value": ', font) + j * size * .5, u), y); } } });
          for (const [key, [a, b]] of page.lines) if (list.findIndex(l => l[2] === key) < shown) { const r = need[key] ?? needs.find(r => r.standard === key), c = C[r.hue], x = left - (small ? 7 : 14); const wash = g.createLinearGradient(0, 0, x, 0); wash.addColorStop(0, fade(c, .16 + (key === 'E1-5' ? .18 : 0))); wash.addColorStop(1, fade(c, .04)); box(g, 0, a + off, x, b - a); fill(g, wash); seg(g, x, a + off + 1, x, b + off - 1); stroke(g, fade(c, .85), 2); } g.restore(); if (first) figures[0].redraw();
        }
        for (const [a, b] of [[0, small ? 12 : 18], [H, H - (small ? 16 : 24)]]) { const veil = g.createLinearGradient(0, a, 0, b); veil.addColorStop(0, paper); veil.addColorStop(1, fade(paper, 0)); box(g, xb - 1 + 2, min(a, b), W, abs(a - b)); fill(g, veil); }
        if (page.height > H && flip < .5) { const h = H - 20, x = W - 7; seg(g, x, 10, x, 10 + h); stroke(g, C.rule, 1.500); seg(g, x, 10 + h * view / page.height, x, 10 + h * (view + H) / page.height); stroke(g, C.ink3, 2.500); }
      },
      hover: true,
    };
  }, { focus: 'The page of the report. The up and down arrow keys scroll it.' }));
  // Source in three shades: names, strings and signs
  const paint = (g, s, x, y, font, pale) => { g.textAlign = 'left'; g.textBaseline = 'alphabetic'; for (const m of s.matchAll(/"[^"]*"?|[A-Za-z_][\w.]*|[\d.]+|\s+|[^\s\w"]+/g)) { const t = m[0]; if (/^\s/.test(t)) continue; g.fillStyle = pale ? C.ink3 : t[0] === '"' ? C.ink2 : /^[\w]/.test(t) ? C.ink : C.ink3; g.font = font; g.fillText(t, x + wide(s.slice(0, m.index), font), y); } };

  /* ---- the nomogram: lengths add up, logarithms divide, and a straight edge reads the result ---- */

  figures.push(mount($('.score'), fig => {
    let W, H, small, cx, half, y0, y1, xT, xM, xO, grab = null, near = null, pick = 0; const lg = Math.log10, S = { scope1: 0, scope2: 0, revenue: 16.100, employees: 85, on: 0, R: 0, E: 0 };
    const keys = { scope1: 'emissioni_scope1', scope2: 'emissioni_scope2', revenue: 'fatturato', employees: 'dipendenti' }, linear = t => y1 - t / 800 * (y1 - y0), logT = t => y1 - (lg(max(t, 1)) - 2) * (y1 - y0), logR = r => y0 + (lg(r) - lg(5)) * (y1 - y0), logE = e => y0 + (lg(e) - lg(30)) * (y1 - y0), logI = i => (y0 + y1) / 2 - (y1 - y0) / 2 * (lg(i) - lg(20)), logP = p => (y0 + y1) / 2 - (y1 - y0) / 2 * (lg(p) - lg(10 / 3));
    const X = (d, x) => cx + d * x;
    const grips = () => [['scope1', cx, linear(S.scope1)], ['scope2', cx, linear(S.scope1 + S.scope2)], ['revenue', X(1, xO), logR(S.revenue)], ...(small ? [] : [['employees', X(-1, xO), logE(S.employees)]])].filter(([k]) => value(keys[k]) !== null);
    const nearest = p => { let best = null, d = p.type === 'touch' ? 34 : 26; for (const [k, x, y] of grips()) { const q = abs(p.x - x) > (k[0] === 's' ? half + 14 : 44) ? 1e9 : abs(p.y - y); if (q < d) { d = q; best = k; } } return best; };
    const limits = { scope1: [50, 400], scope2: [50, 400], revenue: [5, 50], employees: [30, 300] };
    function give(k, v) { // a new number, written in the form as an Italian company writes it
      v = clamp(v, ...limits[k]); const f = by[keys[k]], s = k === 'revenue' ? number(round(v * 10) * 1e5) : number(round(v)); if (s === f.answer) return; f.answer = s; f.n = s.length; full(f); held = true; end = max(end, now); if (!motion.still && !echo.some(e => e.f === f && now - e.at < .3)) echo.push({ f, s, at: now }); if (page.em) { const { view } = page; compose(page.width, page.em); page.view = view; } stir();
    }
    const ticks = (a, b) => { const out = []; for (let e = floor(lg(a)); e <= lg(b); e++) for (let m = 10; m < 100; m += m < 20 ? 1 : m < 50 ? 2 : 5) { const v = m / 10 * 10 ** e; if (v >= a * .999 && v <= b * 1.001) out.push([v, m % 10 === 0 ? (m === 10 || m === 20 || m === 50 ? 2 : 1) : 0]); } return out; };
    fig.canvas.addEventListener('touchstart', e => { const r = fig.canvas.getBoundingClientRect(), t = e.touches[0]; if (nearest({ x: t.clientX - r.left, y: t.clientY - r.top, type: 'touch' })) e.preventDefault(); }, { passive: false }); // a finger on a value moves it, elsewhere it moves the page
    return {
      still: 0, idle: () => held && now > end && now - stirred > 2.500,
      layout(w, h) { W = w; H = h; small = w < 620; half = small ? 21 : w < 900 ? 26 : 34; cx = small ? 38 : w / 2; y0 = small ? 66 : 78; y1 = h - (small ? 34 : w < 1100 ? 30 : 24); const reach = small ? w - cx - 38 : w / 2 - (w < 900 ? 58 : 92); xT = half + (small ? 46 : (reach - half) * .3); xO = reach; xM = (xT + xO) / 2; },
      move(p) { if (grab) { const y = p.y - grab.dy; give(grab.k, grab.k === 'scope1' ? (y1 - y) / (y1 - y0) * 800 : grab.k === 'scope2' ? (y1 - y) / (y1 - y0) * 800 - parse(by[keys.scope1].answer) : grab.k === 'revenue' ? 5 * 10 ** ((y - y0) / (y1 - y0)) : 30 * 10 ** ((y - y0) / (y1 - y0))); return; } near = nearest(p); fig.canvas.style.cursor = near ? 'ns-resize' : ''; stir(); },
      leave() { near = null; stir(); }, down(p) { const k = nearest(p); if (!k) return false; grab = { k, dy: p.y - grips().find(q => q[0] === k)[2] }; held = true; }, up() { grab = null; stir(); },
      key(e) { const list = grips(); if (!list.length) return false; if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { pick = (pick + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length; near = list[pick][0]; stir(); return; } const s = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (!s) return false; const k = near = list[pick % list.length][0], v = parse(by[keys[k]].answer); give(k, k === 'revenue' ? v / 1e6 + s * .5 : v + s * (k === 'employees' ? 2 : 5)); },
      draw(g) {
        const v = { scope1: value(keys.scope1), scope2: value(keys.scope2), revenue: value(keys.revenue), employees: value(keys.employees) }, k = motion.still ? 1 : .14, go = (name, to) => { S[name] += (to - S[name]) * k; if (abs(S[name] - to) < abs(to) * 1e-3) S[name] = to; }; go('scope1', v.scope1 ?? 0); go('scope2', v.scope2 ?? 0); if (v.revenue) go('revenue', v.revenue / 1e6); if (v.employees) go('employees', v.employees); const T = S.scope1 + S.scope2, ready = (v.scope1 !== null || v.scope2 !== null) && T > 99; go('on', ready ? 1 : 0); go('R', v.revenue ? 1 : 0); go('E', v.employees ? 1 : 0);
        const green = C.c3, paper = fig.ground, sides = small ? [1] : [1, -1], title = (s, unit, x) => { text(g, s, x, y0 - 30, { size: small ? 12 : 13.500, color: C.ink2 }); if (unit) { g.textAlign = 'left'; g.fillStyle = C.ink3; const font = face(small ? 10.500 : 11.500, 'italic'); write(g, unit, x - wide(unit, font) / 2, y0 - 13, font); } };
        // From an even scale to a logarithmic one
        for (const d of sides) { g.beginPath(); for (let t = 100; t <= 800; t += 20) { const a = X(d, half), b = X(d, xT), m = (a + b) / 2; g.moveTo(a, linear(t)); g.bezierCurveTo(m, linear(t), m, logT(t), b, logT(t)); } stroke(g, fade(C.ink, C.dark ? .16 : .14), .8); if (S.on > .02 && T >= 100) { const a = X(d, half), b = X(d, xT), m = (a + b) / 2; g.beginPath(); g.moveTo(a, linear(T)); g.bezierCurveTo(m, linear(T), m, logT(T), b, logT(T)); stroke(g, fade(green, S.on), 1.800); } }
        // Scales
        const scale = (x, f, a, b, d, marks, label = v => v) => { seg(g, x, y0, x, y1); stroke(g, C.edge); const bins = [[], [], []]; for (const [t, w] of ticks(a, b)) bins[w].push(f(t)); bins.forEach((ys, w) => { g.beginPath(); for (const y of ys) { g.moveTo(x, y); g.lineTo(x + d * [3.500, 6, 8][w], y); } stroke(g, w ? C.edge : C.border, w === 2 ? 1.200 : .8); }); for (const t of marks) text(g, String(label(t)), x + d * 12, f(t), { size: small ? 10.500 : 11.500, align: d > 0 ? 'left' : 'right', color: C.ink3, halo: paper, width: 3 }); };
        for (const d of sides) { scale(X(d, xT), logT, 100, 1000, -d, [], undefined); for (const t of [100, 200, 500, 1000]) text(g, String(t), X(d, xT) + d * 6, logT(t) + (t === 1000 ? 5 : t === 100 ? -5 : 0), { size: small ? 10 : 11.500, align: d > 0 ? 'left' : 'right', color: C.ink3, halo: paper, width: 3 }); }
        scale(X(1, xM), logI, 2, 200, 1, [2, 5, 10, 50, 100, 200]); scale(X(1, xO), logR, 5, 50, 1, [5, 10, 20, 50]); if (!small) { scale(X(-1, xM), logP, 1 / 3, 100 / 3, -1, [.5, 1, 2, 10, 20]); scale(X(-1, xO), logE, 30, 300, -1, [30, 50, 100, 200, 300]); }
        title(small ? 'Total' : 'Scope 1 + 2', 'tCO₂e', cx); title('Intensity', small ? 't / M€' : 'tCO₂e per M€', X(1, xM)); title('Revenue', small ? 'M€' : 'million euro', X(1, xO)); if (!small) { title('Per employee', 'tCO₂e', X(-1, xM)); title('Employees', 'headcount', X(-1, xO)); }
        // The two scopes end to end: their lengths add up
        const a = linear(S.scope1), b = linear(T), foot = linear(0); box(g, cx - half, y0, 2 * half, y1 - y0, 3); stroke(g, C.rule); for (const [top, low, name, val, k, alpha] of [[a, foot, 'Scope 1', S.scope1, 'scope1', .5], [b, a, 'Scope 2', S.scope2, 'scope2', .28]]) { const h = low - top; if (h < .6) continue; box(g, cx - half, top + (k === 'scope1' ? 1 : 0), 2 * half, h - (k === 'scope1' ? 1 : 0), 2); fill(g, fade(green, alpha + ((near ?? grab?.k) === k ? .15 : 0))); if (h > 30 && !small) { text(g, name, cx, (top + low) / 2 - 7, { size: 11.500, style: 'italic', color: C.ink2 }); text(g, `${round(val)} t`, cx, (top + low) / 2 + 8, { size: 13.500, color: C.ink }); } else if (h > 13) text(g, `${round(val)}`, cx, (top + low) / 2, { size: 12, color: C.ink }); }
        // The straight edges
        const edge = (d, y, f, amount) => { if (amount < .01) return null; const x0 = X(d, xT), y2 = logT(T), xe = X(d, xO), u = ease(amount), xq = lerp(x0, xe, u), yq = lerp(y2, y, u); seg(g, x0, y2, xq, yq); stroke(g, C.ink, 1.500); const m = X(d, xM), ym = (y2 + y) / 2, s = f(T); if (u > .5) { disc(g, m, ym, 5); fill(g, paper); stroke(g, C.ink, 1.800); text(g, s, m - d * 13, ym - 15, { size: small ? 14.500 : 18, align: d > 0 ? 'right' : 'left', color: C.ink, halo: paper, width: 5 }); } disc(g, x0, y2, 3.500); fill(g, green); };
        // The goal read backwards, from the intensity to the tonnes at this revenue
        const both = min(S.on, S.R); if (both > .5 && !small) { const t = goal * S.revenue, y = logT(t), a = X(1, half), b = X(1, xT), m = (a + b) / 2; if (t >= 100 && t <= 800) { seg(g, X(1, xO), logR(S.revenue), b, y); g.bezierCurveTo(m, y, m, linear(t), a, linear(t)); g.lineTo(cx - half, linear(t)); stroke(g, fade(C.ink, .5 * both), 1, [3, 4]); disc(g, X(1, xM), logI(goal), 2.500); fill(g, C.ink2); const low = max(y, logT(T)) + 21; if (W < 1100) text(g, `dashed: the goal for 2026, 7% less, is ${round(t)} t at this revenue`, W - 28, y1 + 15, { size: 12, style: 'italic', align: 'right', color: C.ink3 }); else { text(g, 'the goal for 2026, 7% less:', b + 14, low, { size: 12, style: 'italic', align: 'left', color: C.ink3, halo: paper, width: 4 }); text(g, `${round(t)} t at this revenue`, b + 14, low + 16, { size: 12, style: 'italic', align: 'left', color: C.ink3, halo: paper, width: 4 }); } } }
        edge(1, logR(S.revenue), t => (t / S.revenue).toFixed(1), both); if (!small) edge(-1, logE(S.employees), t => (t / S.employees).toFixed(1), min(S.on, S.E));
        const grip = (k, x, y, s, d, show) => { if (show < .02) return; const on = (near ?? grab?.k) === k; g.globalAlpha = show; disc(g, x, y, on ? 7 : 5); fill(g, C.ink); if (on) { disc(g, x, y, 11); stroke(g, fade(C.ink, .35), 1); } text(g, s, x + d * 16, y - 15, { size: small ? 13 : 15, align: d > 0 ? 'left' : 'right', color: C.ink, halo: paper, width: 4 }); g.globalAlpha = 1; };
        grip('revenue', X(1, xO), logR(S.revenue), W < 900 ? S.revenue.toFixed(1) : `${S.revenue.toFixed(1)} M€`, small ? -.6 : 1, S.R); if (!small) grip('employees', X(-1, xO), logE(S.employees), String(round(S.employees)), -1, S.E); if (S.on > .02) for (const [k, y] of [['scope1', a], ['scope2', b]]) { const on = (near ?? grab?.k) === k; seg(g, cx - half - (on ? 5 : 0), y, cx + half + (on ? 5 : 0), y); stroke(g, fade(C.ink, S.on), on ? 2.600 : 1.600); } if (S.on > .5) text(g, `${round(T)} t`, cx, b - 11, { size: small ? 13 : 15, color: C.ink, halo: paper, width: 4 });
        text(g, small ? 'the key metrics: drag a value' : 'the key metrics of the report as a nomogram: drag a value, and the straight edge reads the result', small ? 14 : 28, small ? 15 : 17, { size: small ? 12 : 13, style: 'italic', align: 'left', color: C.ink3 }); if (small && ready && v.employees) text(g, `${(T / S.employees).toFixed(1)} t per employee, with ${round(S.employees)} of them`, W - 14, H - 11, { size: 11.500, style: 'italic', align: 'right', color: C.ink3 });
      },
      hover: true,
    };
  }, { focus: 'Nomogram of the key metrics. The left and right arrow keys choose a value, up and down change it.' }));

  buttons.forEach((b, k) => b.addEventListener('click', () => { held = true; over = null; letGo = 0; start(k); }));
  F.forEach(f => { if (f.step < 2) full(f); }); start(2); caption();
}
