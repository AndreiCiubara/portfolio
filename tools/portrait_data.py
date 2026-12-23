"""Turn the symbol portrait of the GitHub profile into data for the opening figure of the website.

Usage:
    python portrait_data.py PATH/TO/AndreiCiubara/tools photo.jpg cutout.png ../assets/portrait

The first argument is the folder of make_portrait.py (repository AndreiCiubara/AndreiCiubara), which
places the symbols; `photo.jpg` and `cutout.png` are its two inputs. This script writes

    symbols.webp            every symbol and formula once, as a signed distance field
    outlines.bin.gz         the outlines of the same symbols, for all that is drawn larger than in that picture
    symbols.json            where each of them is in both, and the sizes in use
    dark.bin.gz, light.bin.gz
                            one record per symbol of the portrait: place, size, glyph, angle, grey, depth

The two stills in that folder, for browsers without WebGL, are then written by portrait_still.py.
"""

import gzip
import json
import math
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np
import pathops  # skia-pathops

sys.path.insert(0, sys.argv[1])
import make_portrait as mp  # noqa: E402

SPREAD = 6  # reach of the distance field, in pixels of the picture
PIXELS = {"symbol": 42, "strand": 72, "formula": 330}  # length of the longer side in the picture
DIGITS = ["0", "1"]
UNIT = 60000  # steps on the longer side of a symbol, for its outline


Plain = mp.Glyph


class Glyph(Plain):
    """A glyph that remembers what it is, so that turned copies share one picture."""

    def __init__(self, tex=None, segments=None, polygons=None, key=None, angle=0.0):
        super().__init__(tex, segments, polygons)
        self.key, self.angle = key or tex, angle

    def strand(self, width):
        flat = Plain.strand(self, width)
        return Glyph(segments=flat.segments, polygons=flat.polygons, key=f"strand {width}")

    def _mapped(self, matrix):
        segments = [(v @ matrix, code) for v, code in self.segments]
        return Glyph(segments=segments, polygons=[p @ matrix for p in self.polygons], key=self.key)

    def turned(self, angle):
        turned = Plain.turned(self, angle)
        return Glyph(segments=turned.segments, polygons=turned.polygons, key=self.key, angle=angle)


mp.Glyph = Glyph


def field(glyph, pixels):
    """Signed distance field of a glyph; its longer side is `pixels` long."""
    detail = 6
    points = np.vstack(glyph.polygons)
    half = np.ceil(np.abs(points).max(0) * pixels + SPREAD).astype(int)
    shape = (2 * half[1] * detail, 2 * half[0] * detail)
    image = np.zeros(shape, np.uint8)
    polygons = [np.round((p * pixels + half) * detail * 16).astype(np.int32) for p in glyph.polygons]
    cv2.fillPoly(image, polygons, 1, cv2.LINE_8, 4)
    inside = cv2.distanceTransform(image, cv2.DIST_L2, 5) - 0.5 * image
    outside = cv2.distanceTransform(1 - image, cv2.DIST_L2, 5) - 0.5 * (1 - image)
    distance = cv2.resize(inside - outside, None, fx=1 / detail, fy=1 / detail, interpolation=cv2.INTER_AREA)
    return np.clip(0.5 + distance / detail / (2 * SPREAD), 0, 1)


def outline(glyph):
    """The outline of a glyph, without overlaps: commands (0 move, 1 line, 2 quadratic curve) with their points."""
    path, code_of = pathops.Path(), mp.Outline
    pen, drawing = path.getPen(), False
    for vertices, code in glyph.segments:
        points = [tuple(1000 * v) for v in vertices]
        if drawing and code in (code_of.MOVETO, code_of.CLOSEPOLY):
            pen.closePath()
        drawing = code != code_of.CLOSEPOLY
        if code == code_of.MOVETO:
            pen.moveTo(points[0])
        elif code == code_of.LINETO:
            pen.lineTo(points[0])
        elif code == code_of.CURVE3:
            pen.qCurveTo(*points)
    if drawing:
        pen.closePath()
    path.simplify(fix_winding=True, keep_starting_points=False)
    kinds = {pathops.PathVerb.MOVE: 0, pathops.PathVerb.LINE: 1, pathops.PathVerb.QUAD: 2}
    return [(kinds[verb], np.array(points) / 1000) for verb, points in path if verb != pathops.PathVerb.CLOSE]


def pack_outlines(outlines):
    """All commands, then all points: x before y, each as its distance from the one before, low bytes first."""
    commands = [command for one in outlines for command in one]
    points = np.round(np.vstack([points for _, points in commands]) * UNIT).astype(int)
    steps = (np.diff(points, axis=0, prepend=0).T.ravel() & 0xFFFF).astype("<u2")
    parts = [np.array([kind for kind, _ in commands]), steps & 255, steps >> 8]
    return gzip.compress(b"".join(part.astype(np.uint8).tobytes() for part in parts), 9, mtime=0)


def pack(pictures, width=1024):
    """Shelves of pictures, tallest first. Returns the sheet and the corner of each picture."""
    order = sorted(range(len(pictures)), key=lambda i: (-pictures[i].shape[0], -pictures[i].shape[1]))
    x = y = shelf = 0
    corners = {}
    for i in order:
        h, w = pictures[i].shape
        if x + w > width:
            x, y, shelf = 0, y + shelf, 0
        corners[i], x, shelf = (x, y), x + w, max(shelf, h)
    sheet = np.zeros((y + shelf, width), np.float32)
    for i, (x, y) in corners.items():
        h, w = pictures[i].shape
        sheet[y : y + h, x : x + w] = pictures[i]
    return sheet, corners


def frame(photo_path):
    """The crop of make_portrait.py as an affine map, and the depth of the face mesh in page pixels."""
    import mediapipe
    from mediapipe.tasks.python import BaseOptions, vision

    model = Path.home() / ".cache" / "portrait-models" / Path(mp.FACE_MODEL).name
    options = vision.FaceLandmarkerOptions(base_options=BaseOptions(model_asset_path=str(model)), num_faces=1)
    image = mediapipe.Image.create_from_file(photo_path)
    with vision.FaceLandmarker.create_from_options(options) as finder:
        mesh = finder.detect(image).face_landmarks[0]
    mesh = np.array([[p.x * image.width, p.y * image.height, p.z * image.width] for p in mesh])
    left, right = mesh[:, 0].min(), mesh[:, 0].max()
    face = right - left
    scale = mp.WIDTH * mp.Q / (mp.CROP[2] * face)
    origin = np.array([(left + right) / 2 + mp.CROP[0] * face, mesh[:, 1].min() + mp.CROP[1] * face, 0])
    move = np.float32([[scale, 0, -origin[0] * scale], [0, scale, -origin[1] * scale]])
    return move, (mesh - origin) * scale / mp.Q


def depth(photo, mesh):
    """How far every point of the page stands out towards the reader, in page pixels."""
    step = 2
    y, x = np.mgrid[0 : mp.HEIGHT : step, 0 : mp.WIDTH : step].astype(np.float32)
    weight, total = np.zeros_like(x) + 1e-9, np.zeros_like(x)
    for px, py, pz in mesh:
        near = np.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * 5.0**2))
        weight, total = weight + near, total - near * pz
    face = total / weight
    hull = np.zeros(x.shape, np.uint8)
    cv2.fillConvexPoly(hull, cv2.convexHull((mesh[:, :2] / step).astype(np.int32)), 1)
    inside = cv2.resize(photo.alpha, x.shape[::-1], interpolation=cv2.INTER_AREA) > 0.5
    away = cv2.distanceTransform(inside.astype(np.uint8), cv2.DIST_L2, 5) * step
    chin = mesh[mp.CHIN, 1]
    head = 34 * np.sqrt(1 - (1 - np.clip(away / 46, 0, 1)) ** 2) - 26
    body = 40 * np.sqrt(1 - (1 - np.clip(away / 90, 0, 1)) ** 2) - 44
    lower = np.clip((y - chin + 4) / 26, 0, 1)
    rest = head * (1 - lower) + body * lower
    soft = cv2.GaussianBlur(cv2.erode(hull, np.ones((5, 5), np.uint8)).astype(np.float32), (0, 0), 5)
    z = cv2.GaussianBlur(face * soft + rest * (1 - soft), (0, 0), 1.2)
    return cv2.resize(z.astype(np.float32), (mp.WIDTH, mp.HEIGHT), interpolation=cv2.INTER_LINEAR)


def symbols(arguments):
    """Everything that is drawn in one theme."""
    photo_path, cutout, theme = arguments
    photo = mp.Photo(photo_path, cutout)
    ink = photo.ink(theme)
    sheets, formula_ids, _ = mp.compose(photo, ink, theme)
    opacity = mp.shade(sheets, photo, ink, theme, formula_ids)
    items = [item for sheet in sheets for item in sheet.items]
    drawn = [(y, x, size / mp.Q, g.key, g.angle, bold, o) for (y, x, size, g, bold, _), o in zip(items, opacity, strict=True) if o > 1 / 48]
    return theme, drawn


def main():
    _, photo_path, cutout, folder = sys.argv[1:]
    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(2) as pool:
        drawn = dict(pool.map(symbols, [(photo_path, cutout, theme) for theme in ("dark", "light")]))

    keys = sorted({item[3] for items in drawn.values() for item in items} - set(DIGITS))
    formulas = set(mp.MINE + mp.CLASSICS)
    keys = DIGITS + sorted(keys, key=lambda k: (k in formulas, k))
    integral, pictures, outlines, table = Glyph(r"\int"), [], [], []
    for key in keys:
        strand = key.startswith("strand")
        kind = "strand" if strand else "formula" if key in formulas else "symbol"
        glyph = integral.strand(float(key.split()[1])) if strand else Glyph(key)
        pictures.append(field(glyph, PIXELS[kind]))
        outlines.append(outline(glyph))
        table.append(PIXELS[kind])
    sheet, corners = pack(pictures)
    cv2.imwrite(str(folder / "symbols.webp"), np.round(sheet * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 78])
    (folder / "outlines.bin.gz").write_bytes(pack_outlines(outlines))
    styles = sorted({(round(item[2], 3), item[5]) for items in drawn.values() for item in items})
    info = {
        "sheet": [sheet.shape[1], sheet.shape[0]],
        "spread": SPREAD,
        "glyphs": [[*corners[i], *pictures[i].shape[::-1], table[i]] for i in range(len(keys))],
        "styles": [[size, round(bold, 4)] for size, bold in styles],
        "count": {theme: len(items) for theme, items in drawn.items()},
    }

    move, mesh = frame(photo_path)
    photo = mp.Photo(photo_path, cutout)
    z = depth(photo, mesh)
    low, high = float(z.min()), float(z.max())
    info["depth"] = [round(low, 2), round(high, 2)]
    info["outlines"] = {"unit": UNIT, "commands": [len(one) for one in outlines]}
    for theme, items in drawn.items():
        items.sort(key=lambda item: (item[0], item[1]))
        y, x = np.array([item[:2] for item in items]).T
        columns = [
            (np.diff((y + 0.5) * 16, prepend=0)).astype("<u2"),  # rows are sorted: keep the steps
            ((x + 0.5) * 16).astype("<u2"),
            np.array([styles.index((round(item[2], 3), item[5])) for item in items], np.uint8),
            np.array([keys.index(item[3]) for item in items], np.uint8),
            np.array([round(item[4] / math.pi * 32) % 32 for item in items], np.uint8),
            np.array([round(item[6] * 255) for item in items], np.uint8),
            np.round((z[y // mp.Q, x // mp.Q] - low) / (high - low) * 255).astype(np.uint8),
        ]
        data = b"".join(column.tobytes() for column in columns)
        (folder / f"{theme}.bin.gz").write_bytes(gzip.compress(data, 9, mtime=0))
        print(theme, len(items), "symbols", (folder / f"{theme}.bin.gz").stat().st_size // 1024, "KB")
    (folder / "symbols.json").write_text(json.dumps(info, separators=(",", ":")) + "\n")

    print(len(keys), "glyphs,", len(styles), "styles, sheet", sheet.shape)


if __name__ == "__main__":
    main()
