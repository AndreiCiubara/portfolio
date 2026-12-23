// Symbols that stay sharp at any size: their true outlines, in a form that a shader can read.
// Every symbol lies on a grid. A cell names the stretches of outline that can be nearest to a point in it, so a pixel
// finds its exact distance from the ink in a few steps, whether the symbol is ten pixels tall or three thousand.
import { unzip } from './data.js';

const { ceil, floor, fround, max, min, sqrt, SQRT1_2 } = Math;

// Contours of all symbols as [first, last] in a shared list of points; curves become lines, too short to notice
async function contours(url, { unit, commands }, glyphs) {
  const bytes = new Uint8Array(await unzip(url)), n = commands.reduce((a, b) => a + b), kinds = bytes.subarray(0, n), many = kinds.reduce((s, k) => s + (k || 1), 0), all = [], x = [], y = []; let c = 0, p = 0, X = 0, Y = 0;
  const next = () => { const i = n + p++, far = 2 * many; X = X + bytes[i] + 256 * bytes[i + far] << 16 >> 16; Y = Y + bytes[i + many] + 256 * bytes[i + many + far] << 16 >> 16; return [fround(X / unit), fround(Y / unit)]; }, add = (a, b) => { x.push(a); y.push(b); };
  commands.forEach((count, g) => {
    const error = glyphs[g][4] > 100 ? 1 / 40000 : 1 / 12000, own = []; let first = -1;
    const close = () => { if (first < 0) return; if (x[first] !== x.at(-1) || y[first] !== y.at(-1)) add(x[first], y[first]); own.push([first, x.length - 1]); };
    for (const end = c + count; c < end; c++) {
      if (kinds[c] < 2) { if (!kinds[c]) { close(); first = x.length; } add(...next()); continue; }
      const a = x.at(-1), b = y.at(-1), [u, v] = next(), [e, f] = next(), m = max(1, ceil(sqrt(sqrt((a - 2 * u + e) ** 2 + (b - 2 * v + f) ** 2) / 4 / error)));
      for (let i = 1; i <= m; i++) { const t = i / m, s = 1 - t; add(fround(s * s * a + 2 * s * t * u + t * t * e), fround(s * s * b + 2 * s * t * v + t * t * f)); }
    }
    close(); all.push(own);
  });
  return { all, x: Float32Array.from(x), y: Float32Array.from(y) };
}

// Returns points (x, y), runs (first point · 128 + lines · 2 + last run of its cell?), cells (first run · 2 + 2 + inside?,
// or only inside? where no outline is near) and, per symbol, [first cell, columns, rows, cells per unit].
// `reach[g]` is how far from the outline of symbol g the distance has to be exact.
export async function outlines(url, info, reach, pause) {
  const { glyphs } = info, { all, x, y } = await contours(url, info.outlines, glyphs), cells = [], runs = [], grids = new Float32Array(4 * glyphs.length);
  let room = 1 << 18, where = new Int32Array(room), what = new Int32Array(room), away = new Float32Array(room), rest = performance.now();
  for (let g = 0; g < glyphs.length; g++) {
    const [, , w, h, pixels] = glyphs[g], fine = pixels > 100 ? 170 : 28, cols = ceil(w / pixels * fine), rows = ceil(h / pixels * fine), left = -w / pixels / 2, top = -h / pixels / 2, half = SQRT1_2 / fine, far = reach[g] + half, most = far * far;
    const near = new Float32Array(cols * rows).fill(1e9), turns = new Uint8Array((cols + 1) * rows), start = new Int32Array(cols * rows + 1); let n = 0;
    for (const [from, to] of all[g]) for (let i = from; i < to; i++) {
      const ax = x[i], ay = y[i], bx = x[i + 1], by = y[i + 1], ex = bx - ax, ey = by - ay, part = 1 / (ex * ex + ey * ey || 1);
      const c0 = max(0, ceil((min(ax, bx) - far - left) * fine - .5)), c1 = min(cols - 1, floor((max(ax, bx) + far - left) * fine - .5)), r0 = max(0, ceil((min(ay, by) - far - top) * fine - .5)), r1 = min(rows - 1, floor((max(ay, by) + far - top) * fine - .5));
      for (let r = r0; r <= r1; r++) {
        const wy = top + (r + .5) / fine - ay;
        for (let c = c0; c <= c1; c++) {
          const wx = left + (c + .5) / fine - ax, t = (wx * ex + wy * ey) * part, q = t < 0 ? 0 : t > 1 ? 1 : t, dx = wx - q * ex, dy = wy - q * ey, d2 = dx * dx + dy * dy; if (d2 > most) continue;
          const k = r * cols + c, d = sqrt(d2); if (d < near[k]) near[k] = d; if (d > near[k] + 2 * half) continue;
          if (n === room) { room *= 2; const grow = (a, T) => { const b = new T(room); b.set(a); return b; }; where = grow(where, Int32Array); what = grow(what, Int32Array); away = grow(away, Float32Array); }
          where[n] = k; what[n] = i; away[n++] = d;
        }
        if (ay - ay > wy !== ey > wy) turns[r * (cols + 1) + max(0, min(cols, ceil((ax + wy / ey * ex - left) * fine - .5)))] ^= 1; // from this column on, the centres are on the other side
      }
    }
    for (let i = 0; i < n; i++) if (away[i] <= near[where[i]] + 2 * half) start[where[i] + 1]++; else where[i] = -1;
    for (let k = 0; k < cols * rows; k++) start[k + 1] += start[k];
    const list = new Int32Array(start[cols * rows]), at = start.slice(); for (let i = 0; i < n; i++) if (where[i] >= 0) list[at[where[i]]++] = what[i];
    grids.set([cells.length, cols, rows, fine], 4 * g);
    for (let r = 0; r < rows; r++) for (let c = 0, inside = 0; c < cols; c++) {
      inside ^= turns[r * (cols + 1) + c]; const k = r * cols + c, end = start[k + 1]; if (start[k] === end) { cells.push(inside); continue; }
      cells.push(runs.length * 2 + 2 + inside);
      for (let i = start[k], from = list[i]; i < end; i++) if (i === end - 1 || list[i + 1] !== list[i] + 1 || list[i] - from > 60) { runs.push(from * 128 + (list[i] - from + 1) * 2 + (i === end - 1 ? 1 : 0)); from = list[i + 1]; }
    }
    if (pause && performance.now() - rest > 6) { await pause(); rest = performance.now(); }
  }
  const points = new Float32Array(2 * x.length); for (let i = 0; i < x.length; i++) { points[2 * i] = x[i]; points[2 * i + 1] = y[i]; }
  return { points, runs: Uint32Array.from(runs), cells: Uint32Array.from(cells), grids };
}
