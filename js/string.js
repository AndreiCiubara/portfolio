// The rule beside a section title: a string fixed at both ends, one-dimensional wave equation u_tt = c² u_xx − k u_t
import { C, abs, clamp, exp, max, mix, sin, PI, stroke } from './draw.js';

export default fig => {
  const N = 180; let u = new Float32Array(N + 1), v = new Float32Array(N + 1), energy = 0, held = null, first = true, before = null;
  const pluck = (at, height, width = 7) => { for (let i = 1; i < N; i++) u[i] += height * exp(-(((i - at) / width) ** 2)) * sin(PI * i / N); energy = 1; };
  return {
    still: 0,
    idle: () => energy < .02 && !held,
    visible(on) { if (on && first) { first = false; pluck(10, -9, 5); } },
    step() {
      for (let k = 0; k < 5; k++) {
        for (let i = 1; i < N; i++) v[i] = (v[i] + .22 * (u[i - 1] - 2 * u[i] + u[i + 1])) * .9985;
        for (let i = 1; i < N; i++) u[i] += v[i];
        if (held) { const { i, y } = held; for (let j = 1; j < N; j++) { const t = y * (j < i ? j / i : (N - j) / (N - i)); u[j] += .35 * (t - u[j]); v[j] = 0; } }
      }
      energy = 0; for (let i = 1; i < N; i++) energy = max(energy, abs(u[i]), abs(v[i]) * 3);
    },
    draw(g) {
      const m = fig.h / 2; g.beginPath(); g.moveTo(0, m);
      for (let i = 1; i <= N; i++) g.lineTo(i / N * fig.w, m + clamp(u[i], -m + 1, m - 1));
      stroke(g, mix(C.rule, C.ink3, energy / 7), 1);
    },
    // The pointer catches the string when it crosses it, pulls it, and loses it when the pull is too strong
    move(p) {
      const y = p.y - fig.h / 2, i = clamp(Math.round(p.x / fig.w * N), 3, N - 3);
      if (before !== null && y * before <= 0) held = { i, y };
      if (held) { held = { i, y }; if (abs(y) > 15) { held = null; energy = 1; } }
      before = y;
    },
    leave() { held = before = null; energy = max(energy, .1); },
  };
};
