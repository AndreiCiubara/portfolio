"""Fit the project figures in assets/projects/ to this site's palette.

    python tools/site_figures.py

The figures come from each project's README (docs/assets/hero-{light,dark}.svg, copied here as
<project>-{light,dark}.svg) and from tools/render_mach.py. They are drawn in GitHub's
neutrals; this maps those greys onto the site's, makes the background the card colour and
drops the outer frame, so each figure sits flush in its card. Series colours are unchanged.
Safe to run more than once.
"""

from __future__ import annotations

import re
from pathlib import Path

FIGURES = Path(__file__).resolve().parents[1] / "assets" / "projects"

GREYS = {
    "light": {
        "#ffffff": "#fafafa",  # surface -> --card
        "#1f2328": "#1f1f1f",  # ink -> --ink
        "#59636e": "#5f5f5f",
        "#8c959f": "#8f8f8f",
        "#9aa4ae": "#a0a0a0",
        "#b7bfc8": "#bdbdbd",
        "#c9d1d9": "#cfcfcf",
        "#d1d9e0": "#dcdcdc",  # -> --border
        "#e6eaef": "#e8e8e8",
    },
    "dark": {
        "#0d1117": "#171717",  # surface -> --card
        "#f0f6fc": "#ececec",  # ink -> --ink
        "#9198a1": "#9a9a9a",  # -> --ink-3
        "#8b949e": "#959595",
        "#6e7681": "#747474",
        "#656c76": "#6b6b6b",
        "#3d444d": "#3a3a3a",
        "#262c36": "#2b2b2b",
        "#21262d": "#262626",
    },
}
FRAME = re.compile(r'(<rect x="\.5" y="\.5" [^>]*?) stroke="#[0-9a-f]{6}"/>')


def fit(svg: str, theme: str) -> str:
    for old, new in GREYS[theme].items():
        svg = re.sub(old, new, svg, flags=re.IGNORECASE)
    return FRAME.sub(r'\1 stroke="none"/>', svg, count=1)


def main() -> None:
    for path in sorted(FIGURES.glob("*.svg")):
        theme = "dark" if path.stem.endswith("-dark") else "light"
        path.write_text(fit(path.read_text(), theme))
        print(path.relative_to(FIGURES.parents[1]))


if __name__ == "__main__":
    main()
