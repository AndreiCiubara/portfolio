"""Write the portrait as a vector picture, for browsers that cannot draw the live one.

Usage:
    python portrait_still.py ../assets/portrait

Reads the files that portrait_data.py has written to that folder and puts the same symbols in the same
places, so that this picture, too, is sharp at any size. Writes still-dark.svg and still-light.svg.
"""

import gzip
import json
import sys
from pathlib import Path

import numpy as np

WIDTH, HEIGHT = 394, 311  # the page of the portrait, as in js/hero.js
CENTRE, EYE, LIFT, SHIFT = (197, 150), 900, 10, 2  # its perspective, as in portrait() of the shader
UNIT = 10000  # steps on the longer side of a symbol
INK = {"dark": "#f5f5f5", "light": "#191919"}


def number(value, digits):
    """The shortest way to write a number."""
    text = f"{value:.{digits}f}"
    if "." in text:
        text = text.rstrip("0").rstrip(".")
    text = text.replace("0.", ".", 1) if text.startswith(("0.", "-0.")) else text
    return "0" if text in ("-0", "-", "") else text


def glyphs(folder, info):
    """The outline of every symbol as the text of an SVG path."""
    data = np.frombuffer(gzip.decompress((folder / "outlines.bin.gz").read_bytes()), np.uint8)
    counts = info["outlines"]["commands"]
    kinds, steps = np.split(data, [sum(counts)])
    low, high = steps.reshape(2, -1).astype(np.uint16)
    points = np.cumsum((low + 256 * high).reshape(2, -1), axis=1, dtype=np.uint16).astype(np.int16).T
    points = np.round(points / info["outlines"]["unit"] * UNIT).astype(int)
    paths, command, point, kinds = [], 0, 0, kinds.tolist()
    for count in counts:
        text, here = [], np.zeros(2, int)
        for kind in kinds[command : command + count]:
            own = points[point : point + max(kind, 1)]
            point += len(own)
            if kind == 0:
                text.append(("z" if text else "") + "M" + " ".join(map(str, own[0])))
            else:
                text.append("_lq"[kind] + " ".join(str(v) for p in own for v in p - here))
            here = own[-1]
        command += count
        paths.append("".join(text).replace(" -", "-") + "z")
    return paths


def symbols(folder, info, theme):
    """Place, size, turn, opacity, glyph and boldness of every symbol, seen from the front."""
    data, n = gzip.decompress((folder / f"{theme}.bin.gz").read_bytes()), info["count"][theme]
    y, x = np.cumsum(np.frombuffer(data, "<u2", n)) / 96, np.frombuffer(data, "<u2", n, 2 * n) / 96
    style, glyph, angle, opacity, depth = np.frombuffer(data, np.uint8, offset=4 * n).reshape(5, n)
    (near, far), angle = info["depth"], angle * 5.625  # the turns are counted in 64ths of a circle
    size, bold = np.array(info["styles"])[style].T
    k = EYE / (EYE - (near + (far - near) * depth / 255) - LIFT)
    x, y = CENTRE[0] + (x - CENTRE[0]) * k, CENTRE[1] + (y - CENTRE[1]) * k + SHIFT
    return zip(bold, glyph, x, y, size * k, angle, opacity / 255, strict=True)


def picture(folder, info, theme):
    items = sorted(symbols(folder, info, theme), key=lambda item: item[:4])
    used = sorted({item[1] for item in items})
    out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDTH} {HEIGHT}" fill="{INK[theme]}" stroke="{INK[theme]}" stroke-linejoin="round">\n<defs>\n']
    paths = glyphs(folder, info)
    out += [f'<path id="a{g}" transform="scale({number(1 / UNIT, 6)})" d="{paths[g]}"/>\n' for g in used]
    out.append("</defs>\n")
    last = None
    for bold, glyph, x, y, size, angle, opacity in items:
        if bold != last:
            out.append(("</g>\n" if last is not None else "") + f'<g stroke-width="{number(2 * bold * UNIT, 0)}">\n')
            last = bold
        turn = f"rotate({number(angle, 1)})" if angle else ""
        out.append(f'<use href="#a{glyph}" transform="translate({number(x, 2)} {number(y, 2)}){turn}scale({number(size, 2)})" opacity="{number(opacity, 2)}"/>\n')
    out.append("</g>\n</svg>\n")
    return "".join(out)


def main():
    folder = Path(sys.argv[1])
    info = json.loads((folder / "symbols.json").read_text())
    for theme in INK:
        text = picture(folder, info, theme)
        (folder / f"still-{theme}.svg").write_text(text)
        print(theme, info["count"][theme], "symbols,", len(text) // 1024, "KB,", len(gzip.compress(text.encode(), 9)) // 1024, "KB on the way")


if __name__ == "__main__":
    main()
