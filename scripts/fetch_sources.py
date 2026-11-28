#!/usr/bin/env python3
"""Fetch large public lists of news sites and write the ones that still resolve to data/sources/.

Sources:
  - Wikidata (CC0): official websites (P856) of newspapers, news websites, news agencies,
    news magazines, news channels and other news outlets that are not marked as dissolved.
  - UT1 blacklists "press" category, Université Toulouse Capitole (CC BY-SA 4.0):
    https://dsi.ut-capitole.fr/blacklists/

Writes data/sources/wikidata.txt and data/sources/ut1-press.txt. scripts/build_blocklist.py merges them.
Takes a few minutes: every candidate domain gets a DNS lookup.
"""
import concurrent.futures, csv, io, pathlib, socket, tarfile, time, urllib.parse, urllib.request
from collections import defaultdict

root = pathlib.Path(__file__).resolve().parent.parent
out_dir = root / "data/sources"
UA = "nonews-blocklist-builder/1.0 (https://nonews.info/)"

# Wikidata classes whose instances are news outlets.
NEWS_CLASSES = {
    "Q11032": "newspaper",
    "Q1110794": "daily newspaper",
    "Q2305295": "weekly newspaper",
    "Q1868552": "local newspaper",
    "Q1153191": "online newspaper",
    "Q5276122": "digital newspaper",
    "Q1449648": "tabloid",
    "Q17232649": "news website",
    "Q25434592": "news portal",
    "Q498267": "news aggregator",
    "Q192283": "news agency",
    "Q1684600": "news magazine",
    "Q115477322": "news channel",
}

# Hosting platforms and portals: never block the host itself, only real subdomains of it.
PLATFORMS = {
    "facebook.com", "instagram.com", "twitter.com", "x.com", "youtube.com", "youtu.be", "tiktok.com",
    "linkedin.com", "t.me", "telegram.me", "vk.com", "ok.ru", "weibo.com", "threads.net", "bsky.app",
    "google.com", "sites.google.com", "blogspot.com", "wordpress.com", "wix.com", "wixsite.com",
    "weebly.com", "squarespace.com", "medium.com", "substack.com", "tumblr.com", "github.io",
    "github.com", "archive.org", "web.archive.org", "issuu.com", "yumpu.com", "calameo.com",
    "pressreader.com", "wikipedia.org", "wikimedia.org", "yahoo.com", "msn.com", "aol.com",
    "apple.com", "amazon.com", "microsoft.com", "naver.com", "daum.net", "baidu.com", "qq.com",
    "yandex.ru", "mail.ru", "rambler.ru", "seznam.cz", "onet.pl", "wp.pl", "interia.pl",
    "t-online.de", "web.de", "gmx.net", "orange.fr", "free.fr", "libero.it", "virgilio.it",
    "rediff.com", "sina.com.cn", "sohu.com", "163.com", "ifeng.com", "fc2.com", "livedoor.com",
    "goo.ne.jp", "excite.co.jp", "nifty.com", "biglobe.ne.jp", "linktr.ee", "about.me",
    "spotify.com", "soundcloud.com", "podbean.com", "anchor.fm", "apple.co", "bit.ly",
}

TRIVIAL_PATHS = {"", "/", "/index.html", "/index.htm", "/index.php", "/home", "/en", "/en/"}


def get(url, data=None, timeout=180):
    req = urllib.request.Request(url, data=data, headers={"User-Agent": UA, "Accept": "text/csv"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def host_of(url):
    try:
        p = urllib.parse.urlsplit(url.strip())
    except ValueError:
        return None, None
    h = (p.hostname or "").lower().rstrip(".")
    for pre in ("www.", "www1.", "www2.", "m.", "amp."):
        if h.startswith(pre):
            h = h[len(pre):]
    if "." not in h or h.replace(".", "").isdigit():
        return None, None
    return h, p.path.rstrip("/").lower()


def is_platform(h):
    parts = h.split(".")
    return any(".".join(parts[i:]) in PLATFORMS for i in range(len(parts) - 1)) and not (
        # foo.blogspot.com / foo.substack.com are a single publication: keep them.
        len(parts) >= 3 and ".".join(parts[1:]) in {"blogspot.com", "substack.com", "wordpress.com", "tumblr.com", "github.io", "wixsite.com"}
    )


def wikidata_urls():
    urls = []
    for qid, label in NEWS_CLASSES.items():
        q = (f"SELECT DISTINCT ?site WHERE {{ {{ ?item wdt:P31 wd:{qid} }} UNION {{ ?item wdt:P31/wdt:P279 wd:{qid} }} "
             f"?item wdt:P856 ?site . FILTER NOT EXISTS {{ ?item wdt:P576 ?e }} }}")
        for attempt in range(3):
            try:
                body = get("https://query.wikidata.org/sparql?" + urllib.parse.urlencode({"query": q})).decode()
                break
            except Exception as e:
                print(f"  {label}: retry ({e})")
                time.sleep(10)
        else:
            raise SystemExit(f"Wikidata query failed for {label}")
        rows = [r[0] for r in csv.reader(io.StringIO(body))][1:]
        print(f"  wikidata {label}: {len(rows)}")
        urls += rows
    return urls


def wikidata_hosts(urls):
    """Hosts from Wikidata URLs. A URL with a deep path (a section of someone else's site) only counts
    when the same host is also listed as a whole site."""
    paths = defaultdict(set)
    for u in urls:
        h, path = host_of(u)
        if h:
            paths[h].add(path)
    return {h for h, ps in paths.items() if ps & {p.rstrip("/") for p in TRIVIAL_PATHS}}


def ut1_hosts():
    raw = get("https://dsi.ut-capitole.fr/blacklists/download/press.tar.gz")
    with tarfile.open(fileobj=io.BytesIO(raw)) as t:
        text = t.extractfile("press/domains").read().decode()
    hosts = set()
    for line in text.splitlines():
        h, _ = host_of("http://" + line.strip())
        if h:
            hosts.add(h)
    print(f"  ut1 press: {len(hosts)}")
    return hosts


def resolves(d):
    for host in (d, "www." + d):
        try:
            socket.getaddrinfo(host, 443)
            return True
        except Exception:
            pass
    return False


def alive(domains):
    socket.setdefaulttimeout(4)
    domains = sorted(domains)
    with concurrent.futures.ThreadPoolExecutor(96) as ex:
        return [d for d, ok in zip(domains, ex.map(resolves, domains)) if ok]


def write(name, domains, header):
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / name).write_text(header + "".join(d + "\n" for d in domains))


if __name__ == "__main__":
    print("Fetching Wikidata…")
    wd = {h for h in wikidata_hosts(wikidata_urls()) if not is_platform(h)}
    print("Fetching UT1…")
    ut = {h for h in ut1_hosts() if not is_platform(h)}
    print(f"Resolving {len(wd | ut)} domains…")
    live = set(alive(wd | ut))
    stamp = time.strftime("%Y-%m-%d")
    write("wikidata.txt", sorted(wd & live),
          f"# Generated by scripts/fetch_sources.py on {stamp}. Do not edit; add removals to data/exclude.txt.\n"
          "# Source: Wikidata (CC0), official websites of news outlets.\n")
    write("ut1-press.txt", sorted(ut & live),
          f"# Generated by scripts/fetch_sources.py on {stamp}. Do not edit; add removals to data/exclude.txt.\n"
          "# Source: UT1 blacklists, \"press\" category, Universite Toulouse Capitole (CC BY-SA 4.0).\n")
    print(f"wikidata {len(wd & live)}/{len(wd)} live, ut1 {len(ut & live)}/{len(ut)} live")
