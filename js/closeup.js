// A drawing that can be enlarged without end. Its canvas covers what the reader sees of the figure, with a margin around
// it, and has one pixel for each pixel of the screen. As long as nobody enlarges the page much, that is the whole figure.
import { ratio, scale } from './figure.js';

const view = window.visualViewport, { ceil, max, min, round, sqrt } = Math, MARGIN = .2, EDGE = .06, WHOLE = 9e6;
const clamp = (x, a, b) => max(a, min(b, x));

export default function closeup() {
  let part = null, centre = null, last = 1, moving = 0, limit = 0, rest;

  // The piece of the figure that is in view, in its own coordinates, and the size of the view
  function seen(r) {
    const left = (view?.offsetLeft ?? 0) - r.left, top = (view?.offsetTop ?? 0) - r.top, w = view?.width ?? innerWidth, h = view?.height ?? innerHeight;
    return { x: clamp(left, 0, r.width), y: clamp(top, 0, r.height), right: clamp(left + w, 0, r.width), bottom: clamp(top + h, 0, r.height), w, h };
  }

  // Does the canvas still serve? While the page is being enlarged, it may be up to a quarter too coarse or too fine
  const holds = (from, to, start, length, end, gap) => (start < 1 || from >= start + gap) && (start + length > end - 1 || to <= start + length - gap);
  function serves(r, v) {
    if (!part || part.width !== r.width || part.height !== r.height) return false; if (v.right <= v.x || v.bottom <= v.y) return true;
    const off = part.k / min(ratio() * scale(), part.top);
    return holds(v.x, v.right, part.x, part.w, r.width, EDGE * v.w) && holds(v.y, v.bottom, part.y, part.h, r.height, EDGE * v.h) && (performance.now() < moving ? off > .76 && off < 1.32 : off > .9998 && off < 1.0002);
  }

  function place(f) {
    const { host, canvas, g, most } = f, r = host.getBoundingClientRect(), v = seen(r); if (serves(r, v)) return;
    const base = ratio(), span = m => [min(r.width, v.w * (1 + 2 * m)), min(r.height, v.h * (1 + 2 * m))]; let k = base * scale(), w = r.width, h = r.height, m = MARGIN;
    if (scale() !== 1 || w * h * k * k > min(WHOLE, most)) for ([w, h] = span(m); m > 0 && w * h * k * k > most; m -= .02) [w, h] = span(max(m - .02, 0));
    limit ||= min(g.getParameter(g.MAX_RENDERBUFFER_SIZE), ...g.getParameter(g.MAX_VIEWPORT_DIMS)); const top = min(sqrt(most / (w * h)), (limit - 1) / w, (limit - 1) / h); k = min(k, top);

    // Most of the margin lies ahead of a reader who drags the page
    const here = [(v.x + v.right) / 2, (v.y + v.bottom) / 2], ahead = (i, size) => (centre ? clamp((here[i] - centre[i]) / (size * EDGE), -1, 1) * m * .75 * size : 0), left = here[0] + ahead(0, v.w) - w / 2, over = here[1] + ahead(1, v.h) - h / 2; centre = here;
    // On whole pixels of the screen, wherever the page is scrolled to; browsers begin a moved box on such a pixel, too
    const grid = (a, at) => { at = round(at * base) / base; return round((a + at) * k) / k - at; }, x = grid(clamp(left, 0, r.width - w), r.left + scrollX), y = grid(clamp(over, 0, r.height - h), r.top + scrollY), across = ceil(w * k - .01), down = ceil(h * k - .01) + (h === r.height);
    if (canvas.width !== across) canvas.width = across; if (canvas.height !== down) canvas.height = down;
    Object.assign(canvas.style, { width: `${across / base}px`, height: `${down / base}px`, transform: x || y || k !== base ? `translate(${x}px, ${y}px) scale(${base / k})` : 'none' });
    part = { x, y, w: across / k, h: down / k, k, top, width: r.width, height: r.height }; f.dpr = k; f.part = [x, y, part.w, part.h];
  }

  // The page moves or grows: draw again where the canvas does not reach, and once more when it has come to rest
  place.follow = f => {
    const check = () => { const r = f.host.getBoundingClientRect(); if (!serves(r, seen(r))) f.redraw(); };
    const follow = () => { if (scale() !== last) { last = scale(); moving = performance.now() + 140; } check(); clearTimeout(rest); rest = setTimeout(check, 160); };
    view?.addEventListener('resize', follow); view?.addEventListener('scroll', follow); addEventListener('scroll', follow, { passive: true }); addEventListener('resize', follow);
  };
  return place;
}
