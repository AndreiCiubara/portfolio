// The rule beside a section title is a string fixed at both ends: u_tt = c² u_xx − k u_t.
// The dots from a name to its date are Lagrange's version of the same thing: equal beads on a light thread.
import { C, TAU, abs, clamp, exp, floor, max, min, mix, sin, PI, stroke } from './draw.js';

const PITCH = 12; // between two beads, and the period of the grid that all rows share

function chain(fig, { count, pull, start, draw }) {
  let N = 0, u, v, energy = 0, held = null, before = null, first = true;
  const pluck = (at, height, width) => { for (let i = 1; i < N; i++) u[i] += height * exp(-(((i - at) / width) ** 2)) * sin(PI * i / N); energy = 1; };
  return {
    still: 0,
    idle: () => energy < .02 && !held,
    layout() { const n = max(2, count()); if (n !== N) { N = n; u = new Float32Array(N + 1); v = new Float32Array(N + 1); energy = 0; held = null; } },
    visible(on) { if (on && first && start && N) { first = false; pluck(...start); } },
    step() {
      for (let k = 0; k < 5; k++) {
        for (let i = 1; i < N; i++) v[i] = (v[i] + .22 * (u[i - 1] - 2 * u[i] + u[i + 1])) * .9985;
        for (let i = 1; i < N; i++) u[i] += v[i];
        if (held) { const { i, y } = held; for (let j = 1; j < N; j++) { const t = y * (j < i ? j / i : (N - j) / (N - i)); u[j] += .35 * (t - u[j]); v[j] = 0; } }
      }
      energy = 0; for (let i = 1; i < N; i++) energy = max(energy, abs(u[i]), abs(v[i]) * 3);
    },
    draw(g) { draw(g, i => clamp(u[i], 2 - fig.h / 2, fig.h / 2 - 2), N, energy); },
    // The pointer catches the thread when it crosses it, pulls it, and loses it when the pull is too strong
    move(p) {
      const y = p.y - fig.h / 2, i = clamp(Math.round(p.x / fig.w * N), 1, N - 1);
      if (before !== null && y * before <= 0) held = { i, y };
      if (held) { held = { i, y }; if (abs(y) > pull) { held = null; energy = 1; } }
      before = y;
    },
    leave() { held = before = null; energy = max(energy, .1); },
  };
}

export default fig => chain(fig, {
  count: () => 180, pull: 17, start: [10, -9, 5],
  draw(g, y, N, energy) { const m = fig.h / 2; g.beginPath(); g.moveTo(0, m); for (let i = 1; i <= N; i++) g.lineTo(i / N * fig.w, m + y(i)); stroke(g, mix(C.border, C.ink3, energy / 7), 1); },
});

export const beads = fig => {
  let from = 0;
  return chain(fig, {
    count() { // on a grid measured from the edge of the column, so that the dots of all rows stand below each other
      const edge = fig.host.closest('.container').getBoundingClientRect().right - fig.canvas.getBoundingClientRect().left;
      from = edge % PITCH; if (from < 2) from += PITCH; return floor((fig.w - from - 2) / PITCH);
    },
    pull: 12,
    draw(g, y, N, energy) {
      const m = fig.h / 2 - 1.5; g.beginPath();
      for (let i = 0; i <= N; i++) { const x = from + i * PITCH; g.moveTo(x + 1.15, m + y(i)); g.arc(x, m + y(i), 1.15, 0, TAU); }
      g.fillStyle = mix(C.ink3, C.ink, min(1, energy / 5)); g.fill();
    },
  });
};
