"""Writes tables of numbers for the figures: a gzipped file with a JSON header and the arrays, read by js/data.js.

Every array is a set of series over time. The numbers are rounded to a step, stored as differences along time and as
separate low and high bytes: smooth series then compress to a few bits per value.
"""

import gzip
import json
from pathlib import Path

import numpy as np


def pack(path: Path, meta: dict, arrays: dict[str, tuple[np.ndarray, float]]) -> None:
    """`arrays` maps a name to an array, time last, and the step its values are rounded to."""
    header, body = {"meta": meta, "arrays": {}}, []
    for name, (values, step) in arrays.items():
        whole = np.rint(np.asarray(values, float) / step).astype(np.int64)
        delta = np.diff(whole, axis=-1, prepend=0).astype(np.int64)
        assert np.abs(whole).max() < 32768, name
        delta = (delta & 0xFFFF).astype(np.uint16).ravel()
        header["arrays"][name] = {"shape": list(whole.shape), "step": step}
        body += [(delta & 0xFF).astype(np.uint8).tobytes(), (delta >> 8).astype(np.uint8).tobytes()]
    text = json.dumps(header, ensure_ascii=False, separators=(",", ":")).encode()
    path.write_bytes(gzip.compress(len(text).to_bytes(4, "little") + text + b"".join(body), 9, mtime=0))
    print(f"{path.name}: {path.stat().st_size / 1024:.0f} KB")
