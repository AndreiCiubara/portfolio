// The page itself: menu, reading position, clock, section rules, and the figures, each loaded when it is about to be seen.
import { motion, mount, pause, wake } from './figure.js';
import string from './string.js';

const $ = (q, root = document) => root.querySelector(q), $$ = (q, root = document) => [...root.querySelectorAll(q)];

/* ---- menu ---- */

const nav = $('.nav-links'), menu = $('.menu-btn'), items = new Map($$('a', nav).map(a => [a.hash.slice(1), a]));
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => e.target.closest('a') && setMenu(false));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

/* ---- where the reader is: a line that slides under the menu, a hairline that measures the page ---- */

const marker = Object.assign(document.createElement('li'), { className: 'nav-marker' }); marker.setAttribute('aria-hidden', 'true'); nav.append(marker);
let current;
function setCurrent(id) {
  if (id !== undefined) current = items.get(id);
  items.forEach(a => { a.classList.toggle('current', a === current); a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
  marker.style.opacity = current ? 1 : 0;
  if (current) marker.style.transform = `translateX(${current.offsetLeft}px) scaleX(${current.offsetWidth})`;
}
const reading = new IntersectionObserver(entries => entries.forEach(e => e.isIntersecting && setCurrent(e.target.id)), { rootMargin: '-45% 0px -50% 0px' });
$$('main > section[id]').forEach(s => reading.observe(s));
addEventListener('resize', () => setCurrent());
document.fonts.ready.then(() => setCurrent());

let queued = false;
const progress = $('.progress');
const measure = () => { queued = false; progress.style.setProperty('--read', (scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)).toFixed(4)); };
addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(measure); } }, { passive: true });
measure();

/* ---- pause button ---- */

const stop = $('.motion-btn');
stop.addEventListener('click', () => {
  pause(!motion.paused); stop.setAttribute('aria-pressed', motion.paused); stop.title = motion.paused ? 'Play the figures' : 'Pause the figures';
  $('use', stop).setAttribute('href', `assets/icons.svg#${motion.paused ? 'play' : 'pause'}`);
});

/* ---- small things: local time, copying the address, the periods on a common axis ---- */

for (const clock of $$('.clock')) {
  const time = new Intl.DateTimeFormat('en-GB', { timeZone: clock.dataset.zone, hour: '2-digit', minute: '2-digit' });
  const show = () => { clock.textContent = time.format(new Date()); }; show(); setInterval(show, 10000); clock.title = 'Local time';
}

for (const button of $$('.copy-btn')) button.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(button.dataset.copy); } catch { return; }
  const use = $('use', button), say = $('span', button); use.setAttribute('href', 'assets/icons.svg#check'); say.textContent = 'Copied';
  setTimeout(() => { use.setAttribute('href', 'assets/icons.svg#copy'); say.textContent = 'Copy the address'; }, 1800);
});

const months = s => { const [y, m] = s.split('-').map(Number); return y * 12 + m - 1; };
const first = months('2021-09'), final = months('2029-08'), today = new Date(), now = today.getFullYear() * 12 + today.getMonth() + today.getDate() / 31;
const place = m => `${(100 * (m - first) / (final - first)).toFixed(2)}%`;
for (const date of $$('[data-span]')) {
  const [from, to] = date.dataset.span.split('/'), bar = document.createElement('span'); bar.className = 'span'; bar.setAttribute('aria-hidden', 'true');
  bar.innerHTML = '<i></i>' + Array.from({ length: 8 }, (_, k) => `<i style="left:${place(months(`${2022 + k}-01`))}"></i>`).join('') + `<b style="--a:${place(months(from))};--b:${to ? place(months(to) + 1) : place(now)}"></b>` + (to ? '' : `<i class="now" style="left:${place(now)}"></i>`);
  date.closest('.entry-meta').after(bar);
}
$$('.years i').forEach((year, k) => { const a = months(`${2026 + k}-09`); year.dataset.done = Math.min(1, Math.max(0, (now - a) / 11)).toFixed(3); });

/* ---- things rise as they are reached ---- */

const seen = new IntersectionObserver(entries => entries.forEach(e => {
  if (!e.isIntersecting) return; seen.unobserve(e.target); e.target.classList.add('seen');
  $$('.years i', e.target).forEach(y => y.style.setProperty('--done', y.dataset.done));
}), { rootMargin: '0px 0px -8% 0px' });
$$('.entry, .plate, .panel, .course, .skill, .interests > *, .languages, .contact > div').forEach(el => {
  if (el.getBoundingClientRect().top > innerHeight * .9) { el.classList.add('rise'); el.style.setProperty('--i', [...el.parentElement.children].filter(c => c.className === el.className).indexOf(el) % 6 % (el.matches('.entry, .plate') ? 1 : 6)); }
  seen.observe(el);
});
$$('.span').forEach(el => seen.observe(el));

/* ---- figures ---- */

const fonts = Promise.race([
  Promise.all(['16px "CMU Serif"', 'italic 16px "CMU Serif"', '700 16px "CMU Serif"', '16px "LM Math"', '16px "CMU Typewriter"'].map(f => document.fonts.load(f, 'aΣ𝑥'))),
  new Promise(done => setTimeout(done, 2500)),
]);

const soon = new IntersectionObserver(entries => entries.forEach(async e => {
  if (!e.isIntersecting) return; soon.unobserve(e.target);
  const host = e.target, { figure, project } = host.dataset;
  try {
    const [{ default: setup, options }] = await Promise.all([import(figure ? `./figures/${figure}.js` : `./projects/${project}.js`), fonts]);
    if (project) await setup(host); else mount(host, setup, { before: $('figcaption', host), ...options });
  } catch (error) { console.error(error); const still = $('noscript', host); if (still) host.innerHTML = still.textContent; } // the still version, or only the caption
}), { rootMargin: '500px 0px' });
$$('[data-figure], [data-project]').forEach(host => soon.observe(host));

// The rule beside each section title is a string: pluck it with the pointer
for (const head of $$('.section-head')) mount(head, string);

// Without WebGL 2 the portrait is a still picture, the one that readers without JavaScript see
const portrait = $('#portrait'), box = $('.portrait-box', portrait), tagline = $('.tagline'), shapes = $$('button', tagline);
const still = error => {
  console.warn(error); if (!$('picture', box)) box.innerHTML = $('noscript', box).textContent;
  tagline.removeAttribute('role'); tagline.removeAttribute('aria-label'); shapes.forEach(b => { b.disabled = true; });
};
box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Portrait of Andrei Vasile Ciubara drawn with thousands of mathematical symbols: integral signs for the hair, theorems on the jacket');
import('./hero.js').then(m => m.default(portrait, shapes, still)).catch(still);
wake();
