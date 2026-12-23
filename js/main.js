// The page itself: menu, reading position, strings and beads, and the figures, each loaded when it is about to be seen.
import { motion, mount, pause, wake } from './figure.js';
import string, { beads } from './string.js';

const $ = (q, root = document) => root.querySelector(q), $$ = (q, root = document) => [...root.querySelectorAll(q)];

/* ---- menu ---- */

const nav = $('.nav-links'), menu = $('.menu-btn'), items = new Map($$('a', nav).map(a => [a.hash.slice(1), a]));
const setMenu = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); };
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => e.target.closest('a') && setMenu(false));
addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

/* ---- which section is on the screen ---- */

const reading = new IntersectionObserver(entries => entries.forEach(({ isIntersecting, target }) => {
  if (isIntersecting) items.forEach((a, id) => { a.classList.toggle('current', id === target.id); id === target.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'); });
}), { rootMargin: '-45% 0px -50% 0px' });
$$('main > section[id]').forEach(s => reading.observe(s));

/* ---- pause button ---- */

const stop = $('.motion-btn');
stop.addEventListener('click', () => {
  pause(!motion.paused); stop.setAttribute('aria-pressed', motion.paused); stop.title = motion.paused ? 'Play the figures' : 'Pause the figures';
  $('use', stop).setAttribute('href', `assets/icons.svg#${motion.paused ? 'play' : 'pause'}`);
});

/* ---- copying the address ---- */

for (const button of $$('.copy-btn')) button.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(button.dataset.copy); } catch { return; }
  const use = $('use', button), say = $('span', button); use.setAttribute('href', 'assets/icons.svg#check'); say.textContent = 'Copied';
  setTimeout(() => { use.setAttribute('href', 'assets/icons.svg#copy'); say.textContent = 'Copy the address'; }, 1800);
});

/* ---- figures ---- */

const fonts = Promise.race([
  Promise.all(['16px "CM Sans"', '16px "CM Demi"', '16px "LM Math"', '16px "CMU Typewriter"'].map(f => document.fonts.load(f, 'aΣ𝑥'))),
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

// Beside each section title runs a string, and from each name to its date a row of beads: pluck them with the pointer
for (const head of $$('.section-head')) mount(head, string);
for (const when of $$('.when')) mount(when, beads, { before: when.firstChild });

// Without WebGL 2 the portrait is a still picture, the one that readers without JavaScript see
const portrait = $('#portrait'), box = $('.portrait-box', portrait), shapes = $('.shapes');
const still = error => { console.warn(error); if (!$('picture', box)) box.innerHTML = $('noscript', box).textContent; shapes.hidden = true; };
box.setAttribute('role', 'img'); box.setAttribute('aria-label', 'Portrait of Andrei Vasile Ciubara drawn with thousands of mathematical symbols: integral signs for the hair, theorems on the jacket');
import('./hero.js').then(m => m.default(portrait, $$('button', shapes), still)).catch(still);
wake();
