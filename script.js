// Mobile menu
const menuBtn = document.querySelector('.menu-btn');
const navLinks = document.querySelector('.nav-links');

function setMenu(open) {
  navLinks.classList.toggle('open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
  menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}

menuBtn.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
navLinks.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

// Underline the section currently in view
const links = new Map(
  [...navLinks.querySelectorAll('a')].map(a => [a.getAttribute('href').slice(1), a])
);

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (!entry.isIntersecting) return;
    links.forEach(a => a.classList.remove('current'));
    const link = links.get(entry.target.id);
    if (link) link.classList.add('current');
  });
}, { rootMargin: '-45% 0px -50% 0px' });

document.querySelectorAll('main section[id]').forEach(section => observer.observe(section));

// Project figures: load each animated figure when its card scrolls into view, so it plays then
document.documentElement.classList.add('js');

function loadFigure(figure) {
  figure.querySelectorAll('source[data-srcset]').forEach(source => { source.srcset = source.dataset.srcset; });
  const img = figure.querySelector('img[data-src]');
  if (img) img.src = img.dataset.src;
}

const figures = document.querySelectorAll('.card-figure');
if ('IntersectionObserver' in window) {
  const figureObserver = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      loadFigure(entry.target);
      obs.unobserve(entry.target);
    });
  }, { threshold: 0.25 });
  figures.forEach(figure => figureObserver.observe(figure));
} else {
  figures.forEach(loadFigure);
}
