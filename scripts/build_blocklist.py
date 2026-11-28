#!/usr/bin/env python3
"""Build extension/data/blocklist.json from data/core.txt, data/sources/*.txt and the still-resolving legacy (2013) list.

Run scripts/fetch_sources.py to refresh data/sources/ (Wikidata and UT1), and scripts/check_domains.py
to refresh scripts/legacy_alive.txt (it resolves every legacy domain).
"""
import json, pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent

def ascii_domain(d):
    """Chrome's requestDomains only accepts ASCII, so internationalized domains go in as punycode."""
    try:
        return d.encode("idna").decode()
    except UnicodeError:
        return None

def read_list(path):
    out = []
    for line in path.read_text().splitlines():
        line = line.split("#", 1)[0].strip().lower()
        if line and (line := ascii_domain(line)):
            out.append(line)
    return out

core = read_list(root / "data/core.txt")
legacy = read_list(root / "scripts/legacy_alive.txt")
sources = [d for f in sorted((root / "data/sources").glob("*.txt")) for d in read_list(f)]
exclude = set(read_list(root / "data/exclude.txt"))
core_set = set(core)

# Whole institutions and governments are not "news sites", even if they publish news.
NON_NEWS_SUFFIX = re.compile(r"\.(edu|gov|mil)(\.[a-z]{2})?$|\.(ac|gov|govt|mil)\.[a-z]{2}$")
NON_NEWS_WORDS = re.compile(r"carhire|carrental|computerstore|casino|dating")
# Sports, gaming and weather sites are out of scope, like espn.com and weather.com in exclude.txt.
OFF_TOPIC_WORDS = re.compile(r"sport|game|football|soccer|cricket|meteo|weather")
# Place names and words that merely contain "sport" (Kingsport, Newport, transport...).
NOT_SPORT = re.compile(r"(trans|king|james|new|daven|bridge|stock|south|pass|go|free|west|lock|shreve|rock|air|campbell)port")

def keep(d):
    if d in exclude or NON_NEWS_SUFFIX.search(d) or NON_NEWS_WORDS.search(d):
        return False
    if d in core_set:  # hand-picked entries are never filtered by keyword
        return True
    return not OFF_TOPIC_WORDS.search(NOT_SPORT.sub("", d))

domains = sorted({d for d in core + sources + legacy if keep(d)})

# Drop subdomains already covered by a listed parent (requestDomains matches subdomains).
listed = set(domains)
def covered(d):
    parts = d.split(".")
    return any(".".join(parts[i:]) in listed for i in range(1, len(parts) - 1))
domains = [d for d in domains if not covered(d)]

dropped = sorted({d for d in core + sources + legacy} - set(domains) - {d for d in core + sources + legacy if covered(d)})
out = root / "extension/data/blocklist.json"
out.write_text(json.dumps({"version": 1, "updated": "2026-11-28", "domains": domains}, separators=(",", ":")))
print(f"core {len(core)}, sources {len(sources)}, legacy {len(legacy)} -> {len(domains)} domains ({len(dropped)} excluded as non-news)")
print("sample excluded:", dropped[:25])
