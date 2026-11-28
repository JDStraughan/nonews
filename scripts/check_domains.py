#!/usr/bin/env python3
"""Resolve every legacy blocklist domain; write the ones that still exist to scripts/legacy_alive.txt."""
import json, re, socket, concurrent.futures, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
urls = json.load(open(root / "legacy/assets/blacklist.json"))["urls"]
doms = sorted({re.sub(r"^\*://\*\.|/\*$", "", u) for u in urls})
socket.setdefaulttimeout(4)
def alive(d):
    for host in (d, "www." + d):
        try:
            socket.getaddrinfo(host, 443)
            return d
        except Exception:
            pass
    return None
with concurrent.futures.ThreadPoolExecutor(64) as ex:
    ok = [d for d in ex.map(alive, doms) if d]
(root / "scripts/legacy_alive.txt").write_text("\n".join(ok) + "\n")
print(len(doms), "checked,", len(ok), "resolve")
