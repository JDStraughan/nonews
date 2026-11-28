# Edge Add-ons and Firefox Add-ons listings: NoNews 1.0.0

Build the packages first: `python3 scripts/package.py`. That writes `dist/nonews-edge-<v>.zip` and `dist/nonews-firefox-<v>.zip`.
The description, single purpose, permission justifications and privacy answers are the same as in `listing.md` (Chrome).

---

## Microsoft Edge Add-ons

**Sign up:** https://partner.microsoft.com/dashboard/microsoftedge (free; sign in with a Microsoft account, then register as an individual developer).

1. **Create new extension** → upload `dist/nonews-edge-1.0.0.zip`.
2. **Availability:** Public, all markets.
3. **Properties**
   - Category: **Productivity**
   - Privacy policy: Yes → `https://nonews.info/privacy`
   - Website: `https://nonews.info/`
   - Support contact: `https://github.com/JDStraughan/nonews/issues`
   - Mature content: No
4. **Store listings** → English
   - Description: paste the description from `listing.md` (Edge requires at least 250 characters; it qualifies).
   - Short description: `Blocks news sites so headlines don't ruin your day. Snooze anytime, allow the sites you trust. Private: nothing leaves your browser.`
   - Extension store logo (300×300): `store/edge-logo-300.png`
   - Small promotional tile (440×280): `store/promo-small-440x280.png`
   - Large promotional tile (1400×560): `store/promo-marquee-1400x560.png`
   - Screenshots (1280×800): the four `store/screenshot-*.png`
   - Search terms: `block news`, `news blocker`, `focus`, `productivity`, `digital wellbeing`, `distraction`, `headlines`
5. **Submit**, and paste this into "Notes for certification":
   > Install, then visit nytimes.com: the extension redirects to its own blocked.html page. Use "Open nytimes.com for 10 minutes" to pass through, or the toolbar popup to snooze. Host permission is required for declarativeNetRequest redirect rules; no content scripts, no remote code, no data collection.

Edge review usually takes up to 7 business days.

---

## Firefox Add-ons (addons.mozilla.org)

**Sign up:** https://addons.mozilla.org/developers/ (free; sign in with a Mozilla account).

1. **Submit a New Add-on** → "On this site" (listed) → upload `dist/nonews-firefox-1.0.0.zip`.
   - Compatibility: Firefox (desktop). Android is optional; leave it unchecked for now.
   - Source code: **No**. Nothing is minified or transpiled; the package *is* the source.
2. **Describe add-on**
   - Name: `NoNews: No News is Good News`
   - Add-on URL: `nonews`
   - Summary (max 250 chars): `Blocks news sites so headlines don't ruin your day. Snooze anytime, allow the sites you trust. Private: nothing leaves your browser.`
   - Description: paste the description from `listing.md`, but change the second paragraph's first sentence to read "…NoNews uses Firefox's built-in blocking rules…" (instead of Chrome's).
   - Categories: **Privacy & Security** and **Other**.
   - Support website: `https://github.com/JDStraughan/nonews/issues`
   - Homepage: `https://nonews.info/`
   - License: **The Unlicense** (closest to public domain)
   - Privacy policy: Yes → paste the text of `PRIVACY.md`
   - Notes to reviewer:
     > Install, then visit nytimes.com: the declarativeNetRequest redirect rule sends it to the extension's own blocked.html. "Open nytimes.com for 10 minutes" adds a temporary session allow rule. No remote code, no content scripts, no data collection (data_collection_permissions: none).
3. **Submit Version**. Then on the listing's **Edit Product Page**, add the icon (`store/icon-128.png`) and screenshots (the four `store/screenshot-*.png`).

Firefox review is often automatic within minutes, with a human review later.

---

## Safari (Mac App Store)

Needs Xcode. See `safari/README.md` once the Xcode project is generated.
