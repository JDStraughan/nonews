#!/usr/bin/env python3
"""Package extension/ for each store.

  dist/nonews-chrome-<v>.zip   Chrome Web Store (also fine for Opera, Brave, Vivaldi, Ecosia)
  dist/nonews-edge-<v>.zip     Microsoft Edge Add-ons (same build as Chrome)
  dist/nonews-firefox-<v>.zip  Firefox Add-ons (AMO): event-page background + gecko settings
  dist/firefox/                unpacked Firefox build (for web-ext run/lint)
  dist/safari/                 unpacked Safari build, also copied into safari/NoNews (Xcode)
"""
import json, pathlib, shutil, zipfile

root = pathlib.Path(__file__).resolve().parent.parent
src = root / "extension"
dist = root / "dist"
dist.mkdir(exist_ok=True)
base = json.loads((src / "manifest.json").read_text())
version = base["version"]


def files():
    for p in sorted(src.rglob("*")):
        if p.is_file() and not p.name.startswith("."):
            yield p


def build(name, manifest, extra=None):
    out_dir = dist / name
    if out_dir.exists():
        shutil.rmtree(out_dir)
    for p in files():
        dest = out_dir / p.relative_to(src)
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(p, dest)
    (out_dir / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    for rel, text in (extra or {}).items():
        (out_dir / rel).write_text(text)
    z = dist / f"nonews-{name}-{version}.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for p in sorted(out_dir.rglob("*")):
            if p.is_file():
                zf.write(p, p.relative_to(out_dir).as_posix())
    print(f"{z.relative_to(root)}  ({z.stat().st_size // 1024} KB)")


# Chrome and Edge: the manifest as written.
build("chrome", base)
build("edge", base)

# Firefox: MV3 with an event page (Firefox has no extension service workers) and a fixed add-on ID.
ff = json.loads(json.dumps(base))
ff.pop("minimum_chrome_version", None)
ff["background"] = {"scripts": ["background.js"], "type": "module"}
ff["browser_specific_settings"] = {
    "gecko": {
        "id": "nonews@nonews.info",
        "strict_min_version": "128.0",
        "data_collection_permissions": {"required": ["none"]},
    }
}
build("firefox", ff)

# Safari: Safari 17+ supports service workers; drop Chrome-only keys.
sf = json.loads(json.dumps(base))
sf.pop("minimum_chrome_version", None)
sf["browser_specific_settings"] = {"safari": {"strict_min_version": "17.0"}}
# Safari can't block this list reliably with declarativeNetRequest (see the comment at
# the top of background.js), so its build blocks from a document_start content script.
sf["content_scripts"] = [{"matches": ["http://*/*", "https://*/*"], "js": ["guard.js"], "run_at": "document_start"}]
build("safari", sf)

# Keep the Xcode project in step: copy the Safari build into the extension target's
# Resources and set the app and extension MARKETING_VERSION to the manifest version.
xc = root / "safari" / "NoNews"
res = xc / "NoNews Extension" / "Resources"
if res.exists():
    shutil.rmtree(res)
shutil.copytree(dist / "safari", res)
proj = xc / "NoNews.xcodeproj" / "project.xcproj"
import re
text = proj.read_text()
text = re.sub(r'"MARKETING_VERSION": "[^"]*"', f'"MARKETING_VERSION": "{version}"', text)
proj.write_text(text)
print(f"safari/NoNews synced to {version}")
