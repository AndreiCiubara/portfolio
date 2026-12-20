"""Render the animated MACH figure, assets/projects/mach-{light,dark}.svg.

    python tools/render_mach.py path/to/MACH-P4radigm

Top: the five agents, the citizens, the shared Ledger, the partner networks and an impostor,
with messages moving along a care journey. Bottom: the 19-hour race from the repository's own
history: commits per half hour, each agent's releases (card version bumps) and the hours at
which the organisers raised the difficulty.

Animation is CSS keyframes plus SMIL <animateMotion>, both of which play inside <img>;
reduced-motion readers see the final frame.
"""

from __future__ import annotations

import subprocess
import sys
from dataclasses import dataclass
from datetime import datetime, timedelta
from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "assets" / "projects"
START = datetime.fromisoformat("2026-11-20T20:00:00+01:00")
END = datetime.fromisoformat("2026-11-21T15:00:00+01:00")
# Difficulty steps, local time, from team/LIVELLI.md.
LEVELS = [("01:15", "L5"), ("02:15", "L6"), ("03:15", "L7"), ("04:15", "L8"), ("10:00", "impostors")]
AGENTS = ["gp", "booking_centre", "hospital", "specialist", "family_counseling"]
ROLE = {
    "gp": "family doctor",
    "booking_centre": "booking centre (CUP)",
    "hospital": "slots and check-in",
    "specialist": "cardiology visits",
    "family_counseling": "gynaecology visits",
}


@dataclass(frozen=True)
class Theme:
    surface: str
    border: str
    ink: str
    ink2: str
    grid: str
    bar: str
    agents: dict[str, str]


THEMES = {
    "light": Theme(
        "#ffffff", "#d1d9e0", "#1f2328", "#59636e", "#e6eaef", "#c9d1d9",
        dict(zip(AGENTS, ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac"], strict=True)),
    ),
    "dark": Theme(
        "#0d1117", "#3d444d", "#f0f6fc", "#9198a1", "#21262d", "#3d444d",
        dict(zip(AGENTS, ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b"], strict=True)),
    ),
}


def s(t: float) -> str:
    return f"{t:.2f}s"


# --- Data ----------------------------------------------------------------------------------------


def git_times(repo: Path, *args: str) -> list[datetime]:
    out = subprocess.run(
        ["git", "-C", str(repo), "log", "--format=%ad", "--date=iso-strict", *args],
        check=True, capture_output=True, text=True,
    ).stdout.split()
    return sorted(t for t in map(datetime.fromisoformat, out) if START <= t <= END)


@dataclass(frozen=True)
class Race:
    commits: list[datetime]
    releases: dict[str, list[datetime]]


def read(repo: Path) -> Race:
    commits = git_times(repo, "--all")
    releases = {
        a: git_times(repo, "-G^version:", "--", f"asst/{a}/card.yaml") for a in AGENTS
    }
    return Race(commits, releases)


# --- Layout --------------------------------------------------------------------------------------

W, H = 1040, 604
TX0, TX1 = 96, 1004  # timeline plot
BAR_BASE, BAR_H = 500, 42
LANE0, LANE = 514, 6
T_SWEEP, SWEEP = 3.0, 5.0

NODE_W, NODE_H = 168, 42
NODES = {
    "gp": (300, 206),
    "booking_centre": (530, 276),
    "hospital": (790, 186),
    "specialist": (790, 250),
    "family_counseling": (790, 314),
}
PARTNER = (530, 362)
IMPOSTOR = (300, 330)
CITIZENS = (96, 236)
LEDGER_Y, LEDGER_X0, LEDGER_X1 = 92, 220, 1004


def left(n: tuple[float, float]) -> tuple[float, float]:
    return n[0] - NODE_W / 2, n[1]


def right(n: tuple[float, float]) -> tuple[float, float]:
    return n[0] + NODE_W / 2, n[1]


def curve(a: tuple[float, float], b: tuple[float, float]) -> str:
    mx = (a[0] + b[0]) / 2
    return f"M{a[0]:.0f} {a[1]:.0f} C{mx:.0f} {a[1]:.0f} {mx:.0f} {b[1]:.0f} {b[0]:.0f} {b[1]:.0f}"


def edges() -> dict[str, str]:
    gp, cup = NODES["gp"], NODES["booking_centre"]
    out = {
        "cit-gp": curve((CITIZENS[0] + 44, CITIZENS[1] - 18), left(gp)),
        "cit-cup": curve((CITIZENS[0] + 44, CITIZENS[1] + 18), (cup[0] - NODE_W / 2, cup[1] + 8)),
        "gp-ledger": f"M{gp[0]} {gp[1] - NODE_H / 2} V{LEDGER_Y + 12}",
        "cup-ledger": f"M{cup[0]} {cup[1] - NODE_H / 2} V{LEDGER_Y + 12}",
        "cup-partner": f"M{cup[0]} {cup[1] + NODE_H / 2} V{PARTNER[1] - NODE_H / 2}",
        "impostor": curve(right(IMPOSTOR), (cup[0] - NODE_W / 2, cup[1] + 14)),
    }
    for k, f in enumerate(("hospital", "specialist", "family_counseling")):
        out[f"cup-{f}"] = curve(right(cup), left(NODES[f]))
        x = NODES[f][0] + NODE_W / 2
        up = 930 + 26 * k
        out[f"{f}-ledger"] = (
            f"M{x:.0f} {NODES[f][1]} C{up} {NODES[f][1]} {up} {NODES[f][1]} {up} "
            f"{NODES[f][1] - 30} V{LEDGER_Y + 12}"
        )
    return out


def build(race: Race, theme: Theme) -> str:
    c = theme.agents
    paths = edges()
    span = (END - START).total_seconds()

    def xt(t: datetime) -> float:
        return TX0 + (t - START).total_seconds() / span * (TX1 - TX0)

    def at(x: float) -> float:
        return T_SWEEP + SWEEP * (x - TX0) / (TX1 - TX0)

    n_rel = sum(len(v) for v in race.releases.values())
    out: list[str] = []
    out.append(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
        f'role="img" aria-labelledby="title desc">'
        f'<title id="title">MACH: five AI agents running a simulated health authority, and the '
        f"19-hour race that built them</title>"
        f'<desc id="desc">Citizens message the family doctor agent, which writes prescriptions to '
        f"a shared Ledger, and the booking centre agent, which searches the hospital, specialist "
        f"and family counselling agents and partner networks, while an impostor agent is "
        f"rejected. Below, the race from 20 November 20:00 to 21 November 15:00: "
        f"{len(race.commits)} commits and {n_rel} releases, with the difficulty raised at 01:15, "
        f"02:15, 03:15, 04:15 and 10:00.</desc>"
    )
    out.append(f"""<style>
svg{{font-family:system-ui,-apple-system,"Segoe UI",Helvetica,Arial,sans-serif}}
.mono{{font-family:ui-monospace,SFMono-Regular,"SF Mono",Menlo,Consolas,monospace}}
.fx{{transform-box:fill-box;transform-origin:center}}
.lx{{transform-box:fill-box;transform-origin:left center}}
.on{{animation:on .5s ease both}}
.pop{{animation:pop .45s cubic-bezier(.2,.9,.3,1.3) both}}
.grow{{animation:grow .8s cubic-bezier(.2,.8,.2,1) both}}
.draw{{stroke-dasharray:1 1;animation:draw .8s ease-out both}}
.curtain{{transform-box:fill-box;transform-origin:right center;transform:scaleX(0);animation:sweep {s(SWEEP)} linear {s(T_SWEEP)} both}}
.wave{{animation:wave 6s ease-in-out infinite}}
@keyframes on{{from{{opacity:0}}}}
@keyframes pop{{from{{opacity:0;transform:scale(0)}}}}
@keyframes grow{{from{{transform:scaleX(0)}}}}
@keyframes draw{{from{{stroke-dashoffset:1}}}}
@keyframes sweep{{from{{transform:scaleX(1)}}to{{transform:scaleX(0)}}}}
@keyframes wave{{0%,70%,100%{{transform:scale(1)}}80%{{transform:scale(1.7)}}}}
@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}.flow{{display:none}}}}
</style>""")
    out.append(
        f'<rect x=".5" y=".5" width="{W - 1}" height="{H - 1}" rx="12" fill="{theme.surface}" '
        f'stroke="{theme.border}"/>'
    )
    out.append(
        f'<text class="mono" x="36" y="40" font-size="12" fill="{theme.ink2}">Milano Agentic City '
        f"Hackathon · 20–21 Nov 2026 · team p4radigm · five agents, one deployed service each</text>"
    )

    # The shared Ledger: a bus that every write goes to.
    out.append(
        f'<rect class="grow lx" x="{LEDGER_X0}" y="{LEDGER_Y - 12}" width="{LEDGER_X1 - LEDGER_X0}" '
        f'height="24" rx="6" fill="{theme.grid}" style="animation-delay:{s(0.3)}"/>'
        f'<text class="mono on" x="{LEDGER_X0 + 12}" y="{LEDGER_Y + 4}" font-size="11.5" '
        f'fill="{theme.ink2}" style="animation-delay:{s(0.6)}">shared Ledger · prescriptions, '
        f"holds, bookings</text>"
    )

    # Edges under the nodes.
    edge_color = {
        "cit-gp": theme.ink2, "cit-cup": theme.ink2, "gp-ledger": c["gp"],
        "cup-ledger": c["booking_centre"], "cup-partner": c["booking_centre"],
        "impostor": theme.ink2,
    }
    for f in ("hospital", "specialist", "family_counseling"):
        edge_color[f"cup-{f}"] = c["booking_centre"]
        edge_color[f"{f}-ledger"] = c[f]
    out.append('<g fill="none" stroke-width="1.4" stroke-linecap="round">')
    for k, (name, d) in enumerate(paths.items()):
        dash = ' stroke-dasharray="3 4"' if name in ("cup-partner", "impostor") else ""
        cls = "on" if dash else "draw"
        length = ' pathLength="1"' if not dash else ""
        out.append(
            f'<path class="{cls}" d="{d}"{length} stroke="{edge_color[name]}" stroke-opacity=".55"'
            f'{dash} style="animation-delay:{s(1.4 + 0.08 * k)}"/>'
        )
    out.append("</g>")

    # Citizens: a cloud that pulses with each wave.
    out.append(f'<g fill="{theme.ink2}">')
    k = 0
    for row in range(7):
        for col in range(4):
            jx = ((row * 7 + col * 3) % 5 - 2) * 1.6
            jy = ((row * 3 + col * 5) % 5 - 2) * 1.6
            x = CITIZENS[0] - 24 + col * 14 + jx
            y = CITIZENS[1] - 48 + row * 14 + jy
            out.append(
                f'<g class="pop fx" style="animation-delay:{s(0.7 + 0.015 * k)}">'
                f'<circle class="wave fx" cx="{x:.1f}" cy="{y:.1f}" r="2.6" '
                f'style="animation-delay:{s(3.4 + 0.05 * k)}"/></g>'
            )
            k += 1
    out.append("</g>")
    out.append(
        f'<text x="{CITIZENS[0]}" y="{CITIZENS[1] + 66}" font-size="12.5" fill="{theme.ink}" '
        f'text-anchor="middle">citizens</text>'
        f'<text x="{CITIZENS[0]}" y="{CITIZENS[1] + 82}" font-size="11" fill="{theme.ink2}" '
        f'text-anchor="middle">waves of ~60</text>'
    )

    def node(xy, name, role, color, t, dashed=False):
        x, y = xy
        dash = ' stroke-dasharray="4 3"' if dashed else ""
        return (
            f'<g class="pop" style="animation-delay:{s(t)};transform-origin:{x}px {y}px">'
            f'<rect x="{x - NODE_W / 2}" y="{y - NODE_H / 2}" width="{NODE_W}" height="{NODE_H}" '
            f'rx="8" fill="{theme.surface}" stroke="{color}" stroke-width="1.4"{dash}/>'
            f'<circle cx="{x - NODE_W / 2 + 14}" cy="{y - 6}" r="4" fill="{color}"/>'
            f'<text class="mono" x="{x - NODE_W / 2 + 25}" y="{y - 2}" font-size="12.5" '
            f'fill="{theme.ink}">{name}</text>'
            f'<text x="{x - NODE_W / 2 + 25}" y="{y + 13}" font-size="11" fill="{theme.ink2}">'
            f"{role}</text></g>"
        )

    for k, a in enumerate(AGENTS):
        out.append(node(NODES[a], a, ROLE[a], c[a], 1.0 + 0.18 * k))
    out.append(node(PARTNER, "partner ASSTs", "other teams' agents", theme.ink2, 2.0, dashed=True))
    out.append(node(IMPOSTOR, "impostor", "fails the trust checks", theme.ink2, 2.2, dashed=True))

    # Where the impostor is stopped.
    ix, iy = 405, 316
    out.append(
        f'<g class="pop" style="animation-delay:{s(2.6)};transform-origin:{ix}px {iy}px">'
        f'<circle cx="{ix}" cy="{iy}" r="9" fill="{theme.surface}" stroke="{theme.ink}" stroke-width="1.4"/>'
        f'<path d="M{ix - 4} {iy - 4} L{ix + 4} {iy + 4} M{ix + 4} {iy - 4} L{ix - 4} {iy + 4}" '
        f'stroke="{theme.ink}" stroke-width="1.6" stroke-linecap="round"/></g>'
    )

    # Messages in motion: one care journey after another, forever.
    flows = [
        ("cit-gp", theme.ink2, 0.0, False), ("gp-ledger", c["gp"], 1.1, False),
        ("cit-cup", theme.ink2, 1.9, False), ("cup-ledger", c["booking_centre"], 3.0, False),
        ("cup-hospital", c["booking_centre"], 3.6, False),
        ("cup-specialist", c["booking_centre"], 3.75, False),
        ("cup-family_counseling", c["booking_centre"], 3.9, False),
        ("cup-partner", c["booking_centre"], 4.0, False),
        ("hospital-ledger", c["hospital"], 4.7, False),
        ("specialist-ledger", c["specialist"], 4.85, False),
        ("family_counseling-ledger", c["family_counseling"], 5.0, False),
        ("cit-cup", c["booking_centre"], 5.6, True),
    ]
    cycle = 7.0
    out.append('<g class="flow">')
    for name, color, offset, back in flows:
        d = paths[name]
        keys = 'keyPoints="1;0;0" ' if back else 'keyPoints="0;1;1" '
        for rep in range(2):
            begin = 3.2 + offset + rep * 0.35
            out.append(
                f'<circle r="3" fill="{color}" opacity="0"><animateMotion path="{d}" dur="{s(cycle)}" '
                f'begin="{s(begin)}" repeatCount="indefinite" calcMode="linear" {keys}'
                f'keyTimes="0;.16;1"/><animate attributeName="opacity" values="0;1;1;0;0" '
                f'keyTimes="0;.02;.15;.17;1" dur="{s(cycle)}" begin="{s(begin)}" '
                f'repeatCount="indefinite"/></circle>'
            )
    # The impostor's message gets as far as the trust checks, then disappears.
    imp = paths["impostor"]
    out.append(
        f'<circle r="3" fill="{theme.ink}" opacity="0"><animateMotion path="{imp}" dur="{s(cycle)}" '
        f'begin="{s(5.0)}" repeatCount="indefinite" calcMode="linear" keyPoints="0;.62;.62" '
        f'keyTimes="0;.14;1"/><animate attributeName="opacity" values="0;1;1;0;0" '
        f'keyTimes="0;.02;.13;.15;1" dur="{s(cycle)}" begin="{s(5.0)}" repeatCount="indefinite"/></circle>'
    )
    out.append("</g>")

    # --- The race ------------------------------------------------------------------------------
    ty = 428
    out.append(
        f'<line x1="36" y1="{ty - 26}" x2="{W - 36}" y2="{ty - 26}" stroke="{theme.grid}"/>'
        f'<text x="36" y="{ty}" font-size="13" font-weight="600" fill="{theme.ink}">The race</text>'
        f'<text x="102" y="{ty}" font-size="12" fill="{theme.ink2}">{len(race.commits)} commits '
        f"and {n_rel} releases in 19 hours; the organisers raised the difficulty while the "
        f"agents were live</text>"
    )
    # Hour ticks.
    labels = []
    t = START
    while t <= END:
        x = xt(t)
        if t.hour % 2 == 0:
            labels.append(f'<text x="{x:.1f}" y="{LANE0 + 5 * LANE + 22}" text-anchor="middle">{t:%H:%M}</text>')
        t += timedelta(hours=1)
    out.append(f'<g font-size="11" fill="{theme.ink2}">{"".join(labels)}</g>')

    # Commits per half hour.
    bins = int(span // 1800)
    counts = [0] * bins
    for t in race.commits:
        counts[min(int((t - START).total_seconds() // 1800), bins - 1)] += 1
    top = max(counts)
    bw = (TX1 - TX0) / bins
    bars = []
    for i, n in enumerate(counts):
        if not n:
            continue
        h = max(2.0, n / top * BAR_H)
        bars.append(
            f'<rect x="{TX0 + i * bw + 1:.1f}" y="{BAR_BASE - h:.1f}" width="{bw - 2:.1f}" '
            f'height="{h:.1f}" rx="2"/>'
        )
    out.append(f'<g fill="{theme.bar}">{"".join(bars)}</g>')
    out.append(
        f'<line x1="{TX0}" y1="{BAR_BASE + 0.5}" x2="{TX1}" y2="{BAR_BASE + 0.5}" stroke="{theme.border}"/>'
    )
    # Releases, one lane per agent.
    for k, a in enumerate(AGENTS):
        y = LANE0 + k * LANE
        for t in race.releases[a]:
            x = xt(t)
            out.append(f'<circle cx="{x:.1f}" cy="{y}" r="2.6" fill="{c[a]}"/>')
    out.append(
        f'<rect class="curtain" x="{TX0 - 2}" y="{BAR_BASE - BAR_H - 4}" width="{TX1 - TX0 + 6}" '
        f'height="{BAR_H + 4 + 5 * LANE + 14}" fill="{theme.surface}"/>'
    )
    out.append(
        f'<g font-size="11" fill="{theme.ink2}" text-anchor="end">'
        f'<text x="{TX0 - 10}" y="{BAR_BASE - 4}">commits</text>'
        f'<text x="{TX0 - 10}" y="{LANE0 + 2 * LANE + 4}">releases</text></g>'
    )
    # Difficulty steps.
    day2 = START.date() + timedelta(days=1)
    for hhmm, label in LEVELS:
        t = datetime.fromisoformat(f"{day2}T{hhmm}:00+01:00")
        x = xt(t)
        out.append(
            f'<g class="on" style="animation-delay:{s(at(x))}">'
            f'<line x1="{x:.1f}" y1="{BAR_BASE - BAR_H - 8}" x2="{x:.1f}" y2="{LANE0 + 4 * LANE + 4}" '
            f'stroke="{theme.ink2}" stroke-dasharray="2 3"/>'
            f'<text x="{x + 4:.1f}" y="{BAR_BASE - BAR_H - 2}" font-size="11" fill="{theme.ink}">{label}</text></g>'
        )

    out.append(
        f'<text x="{W - 36}" y="{H - 16}" font-size="11" fill="{theme.ink2}" text-anchor="end">'
        f"from the repository's git history, local time; a release is a version bump of the "
        f"agent's card</text>"
    )
    out.append("</svg>")
    return "\n".join(out) + "\n"


def main() -> None:
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    race = read(Path(sys.argv[1]))
    OUT.mkdir(parents=True, exist_ok=True)
    for name, theme in THEMES.items():
        svg = build(race, theme)
        (OUT / f"mach-{name}.svg").write_text(svg)
        print(f"assets/projects/mach-{name}.svg  {len(svg) / 1024:.0f} KiB")


if __name__ == "__main__":
    main()
