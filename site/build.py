#!/usr/bin/env python3
"""Build nonews.info: inline the seal SVG, stamp the CSS version, hash inline scripts into the CSP, copy into public/."""
import base64, hashlib, json, pathlib, re, shutil

root = pathlib.Path(__file__).resolve().parent
src, pub = root / "src", root / "public"

seal = (pub / "img" / "js-seal.svg").read_text()
seal = re.sub(r"<svg[^>]*>", "", seal, count=1).replace("</svg>", "").replace("#003f5e", "currentColor")

css = (src / "styles.css").read_text()
css_min = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
css_min = re.sub(r"\s+", " ", css_min)
css_min = re.sub(r"\s*([{};:,>])\s*", r"\1", css_min).replace(";}", "}").strip()
version = hashlib.sha1(css_min.encode()).hexdigest()[:10]
(pub / "styles.css").write_text(css_min)

# Site-wide values.
blocklist = json.loads((root.parent / "extension/data/blocklist.json").read_text())["domains"]
site_count = f"{(len(blocklist) // 100) * 100:,}"  # e.g. "5,500"
store_url = "https://chromewebstore.google.com/detail/fnikidjfogfllkinoahanihoddalbhil"
ext_version = json.loads((root.parent / "extension/manifest.json").read_text())["version"]

# Browsers. url=None means the store listing isn't live yet ("Coming soon").
# Edge, Brave, Opera, Vivaldi and Ecosia install straight from the Chrome Web Store today.
BROWSERS = [
    # key,      name,               where,                                  url
    ("chrome",  "Chrome",           "Chrome Web Store",                     store_url),
    ("edge",    "Microsoft Edge",   "Chrome Web Store",                     store_url),
    ("brave",   "Brave",            "Chrome Web Store",                     store_url),
    ("ecosia",  "Ecosia",           "Chrome Web Store",                     store_url),
    ("opera",   "Opera",            "Chrome Web Store",                     store_url),
    ("vivaldi", "Vivaldi",          "Chrome Web Store",                     store_url),
    ("firefox", "Firefox",          "Firefox Add-ons",                      None),
    ("safari",  "Safari",           "Mac App Store",                        None),
]
logo = {k: (src / "_logos" / f"{k}.path").read_text().strip() for k, *_ in BROWSERS}

def svg(key, size):
    return (f'<svg class="logo" viewBox="0 0 24 24" width="{size}" height="{size}" aria-hidden="true" focusable="false">'
            f'<path fill="currentColor" d="{logo[key]}"/></svg>')

tiles = []
for key, name, where, url in BROWSERS:
    status = "Available now" if url else "Coming soon"
    inner = (f'{svg(key, 40)}<span class="bt-name">{name}</span>'
             f'<span class="bt-where">{where}</span><span class="bt-status">{status}</span>')
    if url:
        tiles.append(f'<li><a class="bt is-live" data-browser="{key}" href="{url}" rel="noopener">{inner}</a></li>')
    else:
        tiles.append(f'<li><div class="bt is-soon" data-browser="{key}">{inner}</div></li>')
browser_grid = '<ul class="browser-grid">' + "".join(tiles) + "</ul>"
browser_strip = ('<ul class="browser-strip" aria-label="Supported browsers">'
                 + "".join(f'<li title="{name}{"" if url else " (coming soon)"}" class="{"" if url else "soon"}">{svg(key, 22)}<span class="sr">{name}{"" if url else " (coming soon)"}</span></li>'
                           for key, name, where, url in BROWSERS) + "</ul>")

partials = {name: (src / "_partials" / f"{name}.html").read_text() for name in ("header", "footer")}

hashes = set()
for p in sorted(src.glob("*.html")):
    html = p.read_text()
    for name, body in partials.items():
        html = html.replace("{{" + name.upper() + "}}", body)
    html = (html.replace("{{SEAL}}", seal).replace("{{VERSION}}", version)
                .replace("{{STORE_URL}}", store_url).replace("{{SITE_COUNT}}", site_count)
                .replace("{{EXT_VERSION}}", ext_version)
                .replace("{{BROWSER_GRID}}", browser_grid).replace("{{BROWSER_STRIP}}", browser_strip))
    if "{{" in html:
        raise SystemExit(f"unreplaced placeholder in {p.name}")
    (pub / p.name).write_text(html)
    for body in re.findall(r"<script>(.*?)</script>", html, flags=re.S):
        hashes.add("'sha256-" + base64.b64encode(hashlib.sha256(body.encode()).digest()).decode() + "'")

csp = "; ".join([
    "default-src 'self'",
    "script-src 'self' https://static.cloudflareinsights.com " + " ".join(sorted(hashes)),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    "connect-src 'self' https://cloudflareinsights.com",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "upgrade-insecure-requests",
])
headers = (src / "_headers").read_text().replace("/*\n", f"/*\n  Content-Security-Policy: {csp}\n", 1)
(pub / "_headers").write_text(headers)

for name in ("_redirects", "robots.txt", "sitemap.xml", "site.webmanifest"):
    if (src / name).exists():
        shutil.copy(src / name, pub / name)

print("built", version, "| list", site_count, "| ext", ext_version)
