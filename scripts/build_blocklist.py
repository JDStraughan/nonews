#!/usr/bin/env python3
"""Build extension/data/blocklist.json from data/core.txt + the still-resolving legacy (2013) list.

Run scripts/check_domains.py first to refresh scripts/legacy_alive.txt (it resolves every legacy domain).
"""
import json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent

def read_list(path):
    out = []
    for line in path.read_text().splitlines():
        line = line.split("#", 1)[0].strip().lower()
        if line:
            out.append(line)
    return out

core = read_list(root / "data/core.txt")
legacy = read_list(root / "scripts/legacy_alive.txt")
exclude = set(read_list(root / "data/exclude.txt"))

# Whole institutions and governments are not "news sites", even if they publish news.
NON_NEWS_SUFFIX = re.compile(r"\.(edu|gov|mil)(\.[a-z]{2})?$|\.(ac|gov|govt|mil)\.[a-z]{2}$")
NON_NEWS_WORDS = re.compile(r"carhire|carrental|computerstore|casino|dating")

def keep(d):
    return not (d in exclude or NON_NEWS_SUFFIX.search(d) or NON_NEWS_WORDS.search(d))

domains = sorted({d for d in core + legacy if keep(d)})

# Drop subdomains already covered by a listed parent (requestDomains matches subdomains).
listed = set(domains)
def covered(d):
    parts = d.split(".")
    return any(".".join(parts[i:]) in listed for i in range(1, len(parts) - 1))
domains = [d for d in domains if not covered(d)]

dropped = sorted({d for d in core + legacy} - set(domains) - {d for d in core + legacy if covered(d)})
out = root / "extension/data/blocklist.json"
out.write_text(json.dumps({"version": 1, "updated": "2026-11-28", "domains": domains}, separators=(",", ":")))
print(f"core {len(core)}, legacy {len(legacy)} -> {len(domains)} domains ({len(dropped)} excluded as non-news)")
print("sample excluded:", dropped[:25])
