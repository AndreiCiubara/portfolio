"""The photograph that the lens of the opening figure shows: grey, without its background, in the portrait's frame.

Usage:
    python portrait_photo.py PATH/TO/AndreiCiubara/tools photo.jpg cutout.png ../assets/portrait

The arguments are those of portrait_data.py. The original has 1.8 pixels per page unit, while a large screen
shows more than five. So the picture is not only enlarged: the script looks for the sharp picture which,
blurred and reduced again, gives the original back, and prefers even surfaces with clear edges
(60 steps of gradient descent). Nothing is drawn that the original does not hold.
"""

import sys
from pathlib import Path

import cv2
import numpy as np

import portrait_data
from portrait_data import mp

FINE = 4  # pixels of the search per original pixel
OUT = 6  # pixels of the result per page unit
BLUR = 0.55  # of the original, in its pixels


def restore(small):
    """Undo the blur of the lens and of the enlargement (iterative back-projection with an edge-keeping prior)."""
    size, sigma = (small.shape[1] * FINE, small.shape[0] * FINE), BLUR * FINE
    down = lambda x: cv2.resize(cv2.GaussianBlur(x, (0, 0), sigma), small.shape[::-1], interpolation=cv2.INTER_AREA)
    up = lambda x: cv2.GaussianBlur(cv2.resize(x, size, interpolation=cv2.INTER_LINEAR), (0, 0), sigma)
    steps = [(y, x) for y in range(3) for x in range(-2, 3) if y or x > 0]

    def prior(x):
        total = np.zeros_like(x)
        for shift in steps:
            d = x - np.roll(x, shift, (0, 1))
            s = d / np.sqrt(d * d + 0.012**2) * 0.7 ** (shift[0] + abs(shift[1]))
            total += s - np.roll(s, (-shift[0], -shift[1]), (0, 1))
        return total

    sharp = cv2.resize(small, size, interpolation=cv2.INTER_CUBIC)
    for _ in range(60):
        sharp += 1.25 * up(small - down(sharp)) - 0.0011 * prior(sharp)
    return np.clip(sharp, 0, 1)


def main():
    _, _, photo_path, cutout, folder = sys.argv
    move, _ = portrait_data.frame(photo_path)
    scale, left, top = move[0, 0] / mp.Q, -move[0, 2] / move[0, 0], -move[1, 2] / move[1, 1]

    clean = cv2.fastNlMeansDenoisingColored(cv2.imread(photo_path), None, 2.2, 5, 5, 15)
    grey = ((clean.astype(np.float32) / 255) ** 2.2 @ np.float32([0.10, 0.42, 0.48])) ** (1 / 2.2)  # a warm filter
    x0, y0 = max(int(left) - 12, 0), max(int(top) - 12, 0)
    x1, y1 = int(left + mp.WIDTH / scale) + 12, int(top + mp.HEIGHT / scale) + 12
    sharp = restore(grey[y0:y1, x0:x1])

    size, k = (mp.WIDTH * OUT, mp.HEIGHT * OUT), scale * OUT
    place = lambda step, x, y: np.float32([[k / step, 0, (x - left) * k + k / step / 2 - 0.5], [0, k / step, (y - top) * k + k / step / 2 - 0.5]])
    sharp = cv2.warpAffine(sharp, place(FINE, x0, y0), size, flags=cv2.INTER_AREA, borderMode=cv2.BORDER_REPLICATE)
    alpha = cv2.warpAffine(cv2.imread(cutout, cv2.IMREAD_UNCHANGED)[..., 3], place(1, 0, 0), size, flags=cv2.INTER_CUBIC)
    alpha = np.clip((cv2.GaussianBlur(alpha.astype(np.float32), (0, 0), 2.2) / 255 - 0.5) / 0.4, 0, 1)

    # Even out what is left of the JPEG blocks where nothing happens, and open the shadows a little
    soft, mean = cv2.GaussianBlur(sharp, (0, 0), 3), cv2.GaussianBlur(sharp, (0, 0), 9)
    busy = np.sqrt(np.maximum(cv2.GaussianBlur((sharp - mean) ** 2, (0, 0), 9), 0))
    keep = np.clip((busy - 0.010) / 0.030, 0.25, 1)
    sharp = soft + (sharp - soft) * keep
    base = cv2.bilateralFilter(sharp.astype(np.float32), 0, 0.10, 24)
    tone = np.interp(base, [0, 0.08, 0.25, 0.5, 0.75, 0.92, 1], [0.015, 0.085, 0.265, 0.545, 0.80, 0.945, 1])
    grey = np.clip(tone + 1.25 * (sharp - base), 0, 1)

    picture = np.round(np.dstack([grey] * 3 + [alpha]) * 255).astype(np.uint8)
    path = Path(folder) / "photo.webp"
    cv2.imwrite(str(path), picture, [cv2.IMWRITE_WEBP_QUALITY, 84])
    print(path.name, picture.shape[1], "x", picture.shape[0], path.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
