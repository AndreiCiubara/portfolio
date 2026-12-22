// Contact: the Earth engraved in parallels. The lines are thick where the sun is up now and thin where it is night.
// Coastlines: Natural Earth (public domain), as the stretches of land along every 1.5° of latitude.
import { C, PI, TAU, clamp, cos, disc, fade, fill, lerp, sin, sqrt, stroke, text } from '../draw.js';

export default fig => {
  const rad = PI / 180, home = [45.46 * rad, 9.19 * rad]; let land = null, lon = -.6, lat = .5, vel = .1, R, cx, cy, sun, touched = 0;
  fetch('assets/data/land.json').then(r => r.json()).then(rows => { land = rows.map((row, i) => ({ s: sin((i * 1.5 - 84) * rad), c: cos((i * 1.5 - 84) * rad), row })); fig.redraw(); });
  // where the sun stands in the zenith: declination from the day of the year, longitude from the time
  const noon = () => { const d = new Date(), day = (d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5, b = TAU * (day - 81) / 364, eq = 9.87 * sin(2 * b) - 7.53 * cos(b) - 1.5 * sin(b), dec = -23.44 * rad * cos(TAU * (day + 10) / 365.24), h = d.getUTCHours() + d.getUTCMinutes() / 60 + eq / 60; sun = [dec, (12 - h) * 15 * rad]; };
  noon();
  return {
    still: 4, layout(w, h) { R = Math.min(w, h) / 2 - 8; cx = w / 2; cy = h / 2; },
    step(dt) { if (fig.pointer.down) return; touched -= dt; vel *= 1 - Math.min(1, dt * 1.6); lon += vel * dt; if (touched <= 0) { const aim = home[1] + .5 * sin(fig.t * .16); let d = (aim - lon) % TAU; if (d > PI) d -= TAU; if (d < -PI) d += TAU; lon += d * dt * .8; lat += (.52 - lat) * dt * .8; } },
    down(p) { this.x = p.x; this.y = p.y; fig.canvas.classList.add('dragging'); }, up() { touched = 5; fig.canvas.classList.remove('dragging'); }, move(p) { if (!p.down) return; const d = -(p.x - this.x) / R; lon += d; vel = clamp(d * 40, -6, 6); lat = clamp(lat + (p.y - this.y) / R, -1.4, 1.4); this.x = p.x; this.y = p.y; },
    key(e) { const d = { ArrowLeft: [-.2, 0], ArrowRight: [.2, 0], ArrowUp: [0, .15], ArrowDown: [0, -.15] }[e.key]; if (!d) return false; lon += d[0]; lat = clamp(lat + d[1], -1.4, 1.4); touched = 6; },
    draw(g, t) {
      if (Math.random() < .01) noon(); const sl = sin(lat), cl = cos(lat), at = (s, c, l) => { const x = c * sin(l - lon), k = c * cos(l - lon); return [cx + R * x, cy - R * (s * cl - k * sl), s * sl + k * cl]; }, light = (s, c, l) => s * sin(sun[0]) + c * cos(sun[0]) * cos(l - sun[1]);
      disc(g, cx, cy, R); fill(g, fade(C.ink3, C.dark ? .05 : .04)); disc(g, cx, cy, R); stroke(g, C.edge, 1);
      g.beginPath(); for (let l = 0; l < 360; l += 30) { let pen = false; for (let b = -80; b <= 80; b += 5) { const p = at(sin(b * rad), cos(b * rad), l * rad); if (p[2] > 0) { pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } else pen = false; } } for (let b = -60; b <= 60; b += 30) { let pen = false; for (let l = 0; l <= 360; l += 5) { const p = at(sin(b * rad), cos(b * rad), l * rad); if (p[2] > 0) { pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } else pen = false; } } stroke(g, fade(C.ink3, .2), .7);
      if (land) {
        // three weights of line: day, dusk, night
        const day = new Path2D(), dusk = new Path2D(), night = new Path2D(); for (const { s, c, row } of land) for (let i = 0; i < row.length; i += 2) { const a = row[i] / 2 * rad, b = row[i + 1] / 2 * rad, n = Math.max(1, Math.ceil((b - a) * c / .045)); let p = at(s, c, a); for (let k = 1; k <= n; k++) { const l = lerp(a, b, k / n), q = at(s, c, l); if (p[2] > 0 && q[2] > 0) { const e = light(s, c, l) - (q[2] < .34 ? (.34 - q[2]) * 2.4 : 0), path = e > .12 ? day : e > -.1 ? dusk : night; path.moveTo(p[0], p[1]); path.lineTo(q[0], q[1]); } p = q; } }
        const unit = R * 1.5 * rad; g.lineCap = 'butt'; g.strokeStyle = C.ink; g.lineWidth = unit * .56; g.stroke(day); g.strokeStyle = C.ink2; g.lineWidth = unit * .36; g.stroke(dusk); g.strokeStyle = C.ink3; g.lineWidth = unit * .17; g.stroke(night);
      }
      // the edge of the day
      g.beginPath(); { const sd = sin(sun[0]), cd = cos(sun[0]); let pen = false; for (let k = 0; k <= 120; k++) { const a = k / 120 * TAU, s = cos(a) * cd, x = -cos(a) * sd, y = sin(a), l = sun[1] + Math.atan2(y, x), p = at(s, sqrt(Math.max(0, 1 - s * s)), l); if (p[2] > 0) { pen ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); pen = true; } else pen = false; } } stroke(g, fade(C.ink2, .8), 1, [2, 4]);
      const m = at(sin(home[0]), cos(home[0]), home[1]); if (m[2] > .05) { const u = (t * .55) % 1; disc(g, m[0], m[1], 5); fill(g, fig.ground); disc(g, m[0], m[1], 3.2); fill(g, C.ink); disc(g, m[0], m[1], 5 + 18 * u); stroke(g, fade(C.ink, .9 * (1 - u)), 1.3); g.beginPath(); g.moveTo(m[0] + 6, m[1] - 6); g.lineTo(m[0] + 26, m[1] - 26); g.lineTo(m[0] + 32, m[1] - 26); stroke(g, C.ink, 1.1); text(g, 'Milan', m[0] + 37, m[1] - 26, { size: 18, align: 'left', color: C.ink, halo: fig.ground, width: 6 }); }
    },
  };
};
