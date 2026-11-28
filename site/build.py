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

partials = {name: (src / "_partials" / f"{name}.html").read_text() for name in ("header", "footer")}

hashes = set()
for p in sorted(src.glob("*.html")):
    html = p.read_text()
    for name, body in partials.items():
        html = html.replace("{{" + name.upper() + "}}", body)
    html = (html.replace("{{SEAL}}", seal).replace("{{VERSION}}", version)
                .replace("{{STORE_URL}}", store_url).replace("{{SITE_COUNT}}", site_count)
                .replace("{{EXT_VERSION}}", ext_version))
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
