"""The schema behind the Astraia figure, from a clone of github.com/AndreiCiubara/astraia-demo.

    python tools/astraia_data.py ~/astraia-demo

The questions of the five steps, the ESRS requirement each one feeds, and the answers of the demo company, which is
fictional. Everything is read from the package itself, so the figure asks what the app asks.
"""

import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(sys.argv[1]).expanduser() / "src"))

from astraia.cli import DEMO  # noqa: E402
from astraia.disclosures import STEPS, disclosures  # noqa: E402

TITLES = ["Company profile", "Strategy", "Environment", "Social", "Governance"]  # the app speaks Italian

data = {
    "steps": [
        {
            "title": title,
            "fields": [
                {
                    "key": f.key,
                    "name": f.name,
                    "label": f.label,
                    "kind": f.kind.value,
                    "code": f.disclosure.code if f.disclosure else None,
                    **({"unit": f.unit} if f.unit else {}),
                    "answer": DEMO[step.data_key][f.key],
                }
                for f in step.fields
            ],
        }
        for title, step in zip(TITLES, STEPS, strict=True)
    ],
    "requirements": [[d.standard, d.code, d.title, d.pillar.value] for d in disclosures()],
}

out = Path(__file__).resolve().parents[1] / "assets/data/astraia.json"
out.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"{out.name}: {sum(len(s['fields']) for s in data['steps'])} questions, {len(data['requirements'])} requirements, "
      f"{sum(len(f['answer']) for s in data['steps'] for f in s['fields'])} characters, {out.stat().st_size} bytes")
