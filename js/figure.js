// One clock for all figures. A figure runs only while it is on the screen, and stands still
// when motion is paused or the system asks for less of it.
import { C, readTheme, rng } from './draw.js';

const all = new Set(), visible = new Set();
const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const motion = { paused: false, get still() { return this.paused || calm.matches; } };

readTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { readTheme(); all.forEach(f => { f.api.theme?.(); f.dirty = true; }); wake(); });
calm.addEventListener('change', () => { all.forEach(f => { f.settle(); f.dirty = true; }); wake(); });

const byBox = new Map();
const onScreen = new IntersectionObserver(entries => {
  for (const e of entries) { const f = byBox.get(e.target); if (e.isIntersecting) { visible.add(f); f.dirty = true; } else { visible.delete(f); } if (scale() !== 1) f.measure(); f.api.visible?.(e.isIntersecting); }
  wake();
}, { rootMargin: '40px' });

/* ---- sharpness: a figure has one pixel for each pixel of the screen, also when the reader enlarges the page ---- */

const view = window.visualViewport;
export const scale = () => view?.scale ?? 1; // of a pinch
const levels = [.5, .75, .85, 1.15, 1.25, 1.5, 1.75, 2, 2.5, 3], safari = navigator.vendor === 'Apple Computer, Inc.' && !navigator.maxTouchPoints; let zoom = 1;
export function ratio() { // pixels of the screen per CSS pixel, before a pinch
  const own = devicePixelRatio || 1; if (!safari || own > 2 || own % 1) return own;
  if (scale() === 1) zoom = levels.find(l => Math.abs(outerWidth / innerWidth / l - 1) < .004) ?? 1; // Safari tells how far the page is enlarged only through the width of its window
  return own * zoom;
}
const seen = box => { if (!view) return true; const r = box.getBoundingClientRect(), x = view.offsetLeft, y = view.offsetTop; return r.right > x && r.left < x + view.width && r.bottom > y && r.top < y + view.height; };
const onSize = new ResizeObserver(entries => { for (const e of entries) byBox.get(e.target).measure(e.devicePixelContentBoxSize?.[0]); wake(); });
const watch = box => { try { onSize.observe(box, { box: 'device-pixel-content-box' }); } catch { onSize.observe(box); } };
let rest; const pinched = () => { clearTimeout(rest); rest = setTimeout(() => { visible.forEach(f => f.measure()); wake(); }, 160); };
view?.addEventListener('resize', pinched); view?.addEventListener('scroll', pinched);

let ticking = false, last = 0;
export function wake() { if (!ticking) { ticking = true; last = 0; requestAnimationFrame(tick); } }
function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, .05) : 1 / 60; last = now;
  let busy = false;
  for (const f of visible) {
    if (!f.w) continue;
    const runs = !motion.still && !f.api.idle?.();
    if (runs) { f.t += dt; f.api.step?.(dt, f.t); }
    if (runs || f.dirty) { f.dirty = false; f.paint(); }
    busy ||= runs;
  }
  for (const f of visible) busy ||= f.w > 0 && f.dirty; // one figure may ask another, already drawn, to draw again
  if (busy) requestAnimationFrame(tick); else ticking = false;
}
export function pause(on) { motion.paused = on; document.documentElement.classList.toggle('paused', on); if (on) for (const f of all) if (!f.t) { f.settle(); f.dirty = true; } wake(); }

// setup(figure) returns { layout(w, h), step(dt, t), draw(g, t), still, move(p), down(p), up(p), key(event), theme() }.
// `still` is the moment, in seconds, shown to people who prefer reduced motion. `most` is the largest number of pixels.
// With `place`, the canvas need not cover the figure: before every drawing place(f) puts it where the reader looks.
export function mount(host, setup, { before, seed = 7, focus, gl, place, most = 9e6 } = {}) {
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  before === undefined ? host.append(canvas) : host.insertBefore(canvas, before);
  const g = gl ? canvas.getContext('webgl2', { antialias: false, powerPreference: 'high-performance' }) : canvas.getContext('2d'); if (!g) { canvas.remove(); throw new Error('no WebGL 2'); }
  const box = place ? host : canvas;
  const f = {
    host, canvas, g, most, t: 0, w: 0, h: 0, dpr: 1, dirty: true, api: {}, rand: rng(seed), pointer: { x: 0, y: 0, inside: false, down: false },
    get ground() { return host.closest('.plate, .panel') ? C.card : C.bg; },
    redraw() { f.dirty = true; wake(); },
    measure(size) {
      const w = box.clientWidth, h = box.clientHeight, moved = w !== f.w || h !== f.h; if (!w) return; f.w = w; f.h = h;
      if (!place) {
        if (size) f.size = [size.inlineSize, size.blockSize]; // counted by the browser, which rounds each box to whole pixels
        const [a, b] = f.size ?? [w * ratio(), h * ratio()], k = Math.min(visible.has(f) && seen(canvas) ? scale() : 1, Math.sqrt(most / (a * b))), across = Math.round(a * k), down = Math.round(b * k);
        if (!moved && across === canvas.width && down === canvas.height) return;
        canvas.width = across; canvas.height = down; f.dpr = across / w;
      }
      if (moved) { f.api.layout?.(w, h); f.settle(); }
      f.dirty = true;
    },
    settle() { if (motion.still && !f.t && f.w) f.skip(f.api.still ?? 5); }, // nobody has seen it move: show it finished, not empty
    skip(seconds) { for (let s = 0; s < seconds; s += 1 / 30) { f.t += 1 / 30; f.api.step?.(1 / 30, f.t); } },
    paint() { place?.(f); if (gl) return f.api.draw?.(g, f.t); g.setTransform(canvas.width / f.w, 0, 0, canvas.height / f.h, 0, 0); g.clearRect(0, 0, f.w, f.h); g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round'; f.api.draw?.(g, f.t); },
  };
  f.api = setup(f) || {};
  const at = e => { const r = canvas.getBoundingClientRect(); f.pointer.x = e.clientX - r.left; f.pointer.y = e.clientY - r.top; f.pointer.type = e.pointerType; return f.pointer; };
  if (f.api.move || f.api.down || f.api.hover) {
    canvas.addEventListener('pointermove', e => { at(e); f.pointer.inside = true; f.api.move?.(f.pointer); f.redraw(); });
    canvas.addEventListener('pointerleave', () => { if (f.pointer.down) return; f.pointer.inside = false; f.api.leave?.(); f.redraw(); });
    canvas.addEventListener('pointerdown', e => { at(e); f.pointer.down = f.pointer.inside = true; if (f.api.down) { if (f.api.down(f.pointer, e) !== false) canvas.setPointerCapture?.(e.pointerId); } f.redraw(); });
    const up = e => { if (!f.pointer.down) return; f.pointer.down = false; f.api.up?.(f.pointer); if (e.pointerType !== 'mouse') { f.pointer.inside = false; f.api.leave?.(); } f.redraw(); };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  }
  if (f.api.key) { canvas.tabIndex = 0; canvas.removeAttribute('aria-hidden'); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', focus || 'Interactive figure: use the arrow keys'); canvas.addEventListener('keydown', e => { if (f.api.key(e) !== false && e.key.startsWith('Arrow')) e.preventDefault(); f.redraw(); }); }
  canvas.figure = f; all.add(f); byBox.set(box, f); watch(box); onScreen.observe(box);
  return f;
}
