# NoNews (No News is Good News!)

A free, private Chrome extension that blocks news sites so headlines can't ruin your day. Inspired by [Aaron Swartz's "I Hate the News"](http://www.aaronsw.com/weblog/hatethenews). First released in 2013; rebuilt from scratch in 2026 for Manifest V3.

- **Install:** [Chrome Web Store](https://chromewebstore.google.com/detail/fnikidjfogfllkinoahanihoddalbhil)
- **Website:** [nonews.info](https://nonews.info/)

## What it does

- Blocks about 5,500 news sites. When you open one, you get a calm NoNews page instead of the headline.
- From the blocked page you can close the tab, go back, open just that site for 10 minutes, or snooze NoNews for 15 minutes.
- The toolbar popup can snooze for 15 minutes or an hour. NoNews turns itself back on.
- Settings let you always allow sites you trust, block extra sites, and check whether a site is blocked.
- **Private by design:** one Chrome `declarativeNetRequest` rule does the matching inside Chrome. The blocked page is part of the extension, and nothing is ever sent anywhere.

## Repository layout

| Path | What it is |
| --- | --- |
| `extension/` | The Manifest V3 extension (load this folder unpacked) |
| `data/core.txt` | Curated list of current major news outlets |
| `data/exclude.txt` | Domains never blocked (platforms, NGOs, sports, science and so on) |
| `scripts/build_blocklist.py` | Merges `core.txt` and the still-live legacy list into `extension/data/blocklist.json` |
| `scripts/check_domains.py` | Re-checks which legacy (2013) domains still resolve |
| `scripts/test-extension.mjs` | End-to-end tests in a throwaway Chrome profile (19 checks) |
| `scripts/screenshots.mjs` | Captures store and website screenshots |
| `site/` | nonews.info: a static site served by a Cloudflare Worker |
| `store/` | Chrome Web Store graphics and listing copy |
| `legacy/` | The original 2013 Manifest V2 extension, kept for history |

## Develop

```bash
# Rebuild the blocklist after editing data/*.txt
python3 scripts/build_blocklist.py

# Run the end-to-end tests (needs Node 20+ and Chrome)
npm install puppeteer-core@24
node scripts/test-extension.mjs

# Package for the Chrome Web Store
cd extension && zip -qr -X ../dist/nonews-$(jq -r .version manifest.json).zip . -x '.*'
```

To try it by hand, open `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select the `extension/` folder.

## Website

```bash
cd site && python3 build.py && npx wrangler@4 deploy
```

`build.py` fills in the shared header and footer, the blocklist size, the store URL and the extension version, then writes the Content-Security-Policy into `public/_headers`.

## Contributing

Found a news site that isn't blocked, or a site that's blocked but isn't news? Open an issue or a pull request that edits `data/core.txt` or `data/exclude.txt`.

## License

Public domain. Use at your own risk.
