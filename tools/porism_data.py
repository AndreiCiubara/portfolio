"""Copies what the porism figure needs from a checkout of github.com/AndreiCiubara/porism.

    python tools/porism_data.py ~/porism            the 30 problems and the table of constructions
    python tools/porism_data.py ~/porism --engine   also the engine, compiled to WebAssembly (pip install ziglang)
"""

import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parent / "assets" / "porism"

source = Path(sys.argv[1]).expanduser()
table = {}
for name, params, made, facts in re.findall(r'^DEF\("([^"]*)", "([^"]*)", "([^"]*)", "([^"]*)",', (source / "src/porism/definitions.inc").read_text(), flags=re.M):
    table[name] = [params.split(), made.split(), [fact.split() for fact in facts.split(", ") if fact]]
lines = [line.strip() for line in (source / "data/imo_ag_30.txt").read_text().splitlines() if line.strip()]
problems = [[name.removeprefix("translated_imo_"), text] for name, text in zip(lines[::2], lines[1::2], strict=True)]
note = "Problems: IMO-AG-30, © 2023 DeepMind Technologies Limited, CC BY 4.0, https://github.com/google-deepmind/alphageometry"
(OUT / "problems.json").write_text(json.dumps({"note": note, "problems": problems, "definitions": table}, ensure_ascii=False, separators=(",", ":")) + "\n")

if "--engine" in sys.argv:
    engine = source / "engine"
    subprocess.run(
        [sys.executable, "-m", "ziglang", "cc", "-target", "wasm32-wasi", "-O3", "-mcpu=generic+bulk_memory+sign_ext+nontrapping_fptoint", "-flto", "-s"]
        + ["-D_WASI_EMULATED_PROCESS_CLOCKS", "-lwasi-emulated-process-clocks", f"-I{engine}", f"-I{source / 'src/porism'}"]
        + [*map(str, sorted(engine.glob("*.c"))), str(HERE / "porism_wasm.c"), "-mexec-model=reactor", "-Wl,--strip-all", "-o", str(OUT / "porism.wasm")],
        check=True,
    )
for file in sorted(OUT.iterdir()):
    print(f"{file.name}: {file.stat().st_size / 1024:.0f} KB")
