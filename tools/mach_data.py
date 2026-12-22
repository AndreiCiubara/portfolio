"""The race behind the MACH figure, from a clone of github.com/AndreiCiubara/MACH-P4radigm.

    python tools/mach_data.py ~/MACH-P4radigm

Every commit of the nineteen hours with its size and the part of the project it touched most, and every release of an
agent (a new version number in its card). No names: only times, sizes and version numbers.
"""

import json
import re
import subprocess
import sys
from datetime import datetime
from pathlib import Path

repo = Path(sys.argv[1]).expanduser()
AGENTS = ["gp", "booking_centre", "hospital", "specialist", "family_counseling"]
START, END = (datetime.fromisoformat(t) for t in ("2026-11-20T20:00:00+01:00", "2026-11-21T15:00:00+01:00"))
# Local times at which the organisers raised the difficulty (team/LIVELLI.md) and announced the consent rule (team/PROJECT.md)
LEVELS = [[315, "level 5"], [375, "level 6"], [435, "level 7"], [495, "level 8"], [840, "impostors"], [1021, "new rule"]]


def git(*args: str) -> str:
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True, text=True).stdout


def part(path: str) -> int:
    top = path.split("/")
    if top[0] == "asst" and len(top) > 2 and top[1] in AGENTS:
        return AGENTS.index(top[1])
    return 5 if top[0] == "tools" else 6  # tests and tools, or documents


def minute(when: str) -> int | None:
    t = datetime.fromisoformat(when)
    return round((t - START).total_seconds() / 60) if START <= t <= END else None


commits = []
for block in git("log", "--all", "--format=@%ad", "--date=iso-strict", "--numstat", "-M").split("@")[1:]:
    head, *lines = block.strip().split("\n")
    at, size = minute(head), [0] * 7
    if at is None:
        continue
    for line in lines:
        if m := re.match(r"(\d+)\t(\d+)\t(.+)", line):
            size[part(re.sub(r"\{(.*) => (.*)\}", r"\2", m[3]).replace("//", "/"))] += int(m[1]) + int(m[2])
    commits.append([at, size.index(max(size)) if sum(size) else -1, sum(size)])
commits.sort()

releases = []
for a, name in enumerate(AGENTS):
    for block in git("log", "--all", "--reverse", "--format=commit at %ad", "--date=iso-strict", "-p", "-G^version:", "--", f"asst/{name}/card.yaml").split("commit at ")[1:]:
        at, found = minute(block.split("\n")[0]), re.findall(r"^\+version:\s*[\"']?([\d.]+)", block, re.M)
        if at is not None and found:
            releases.append([at, a, found[-1]])
releases.sort()
out = Path(__file__).resolve().parent.parent / "assets/data/mach.json"
out.write_text(json.dumps({"minutes": 1140, "levels": LEVELS, "commits": commits, "releases": releases}, separators=(",", ":")))
print(len(commits), "commits,", len(releases), "releases,", out.stat().st_size, "bytes")
print("by part", [sum(c[1] == k for c in commits) for k in range(-1, 7)], "largest", max(c[2] for c in commits), releases[:6], releases[-4:])
