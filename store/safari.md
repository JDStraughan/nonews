# Mac App Store listing: NoNews (Safari) 1.1.0

The Xcode project is `safari/NoNews`. `python3 scripts/package.py` copies the Safari build into it and sets the version. Upload with `scripts/safari-publish.sh`.

## Before the first upload (Jason)

1. **Renew the Apple Developer Program** (developer.apple.com → Account). It expired Oct 23, 2025. Accept any pending agreements.
2. **App Store Connect API key:** Users and Access → Integrations → App Store Connect API → Team Keys → "+", name `nonews-upload`, access **App Manager**. Download the `.p8` (it downloads only once) to `~/.config/nonews/`, then create `~/.config/nonews/asc.env` (mode 600):
   ```
   ASC_KEY_ID=<Key ID>
   ASC_ISSUER_ID=<Issuer ID, shown above the keys table>
   ASC_KEY_PATH=/Users/jasonstraughan/.config/nonews/AuthKey_<Key ID>.p8
   ```
3. **Create the app record:** Apps → "+" → New App.
   - Platform: **macOS**
   - Name: `NoNews: No News is Good News`
   - Primary language: English (U.S.)
   - Bundle ID: `info.nonews.NoNews` (if it isn't listed, the first `safari-publish.sh` run registers it; then come back)
   - SKU: `nonews-mac`
   - User access: Full access

## App information

- **Subtitle** (30 max): `Block news sites, stay calm`
- **Category:** Productivity (secondary: Utilities)
- **Content rights:** No third-party content.
- **Age rating:** answer "None" to everything → 4+
- **Privacy policy URL:** https://nonews.info/privacy
- **Pricing:** Free, all territories

## App Privacy

**Data Not Collected.** NoNews has no servers, no analytics, and no accounts.

## Version 1.1.0

- **Promotional text** (170 max): `Blocks 17,700+ news sites and shows a calm page instead. Snooze anytime, allow sites you trust. Nothing leaves your Mac.`
- **Keywords** (100 max): `news blocker,block news,focus,doomscrolling,distraction,headlines,productivity,calm,wellbeing`
- **Support URL:** https://github.com/JDStraughan/nonews/issues
- **Marketing URL:** https://nonews.info/
- **Copyright:** `Public domain`
- **Screenshots** (1280×800): `store/screenshot-1-blocked.png`, `screenshot-2-settings.png`, `screenshot-3-snooze.png`, `screenshot-4-dark.png`

**Description:**

No news is good news.

NoNews blocks 17,700+ news sites in Safari so headlines can't hijack your day. Calmer mornings, less doomscrolling, and your attention back.

Click a link to a news site and you'll see a calm NoNews page instead of the headline.

Still need to get through? You're always in control:
• Close the tab or go back
• Open just that site for 10 minutes
• Snooze NoNews for 15 minutes or an hour; it turns itself back on
• Always allow the few sources you trust
• Add the sites that still get to you

Private by design
NoNews checks each site against its list on your own Mac. It has no servers, no accounts, no analytics, and no ads, and it never sends your browsing anywhere. The blocked page is part of the extension, not a website.

Getting started
Open the NoNews app, turn on NoNews in Safari Settings → Extensions, and choose "Always Allow on Every Website" so it can block news sites wherever they show up.

What it doesn't block
Search, email, social media, Reddit, YouTube, Wikipedia, sports, or weather. Wondering about a specific site? Check it at https://nonews.info/check

Why
Inspired by Aaron Swartz's essay "I Hate the News." First released in 2013 and rebuilt from scratch in 2026. Also available for Chrome, Edge, Firefox, and other browsers.

Free and open source: https://github.com/JDStraughan/nonews

## App Review

- Sign-in required: **No**
- **Notes:**

> NoNews is a Safari web extension that blocks news websites. To test: open NoNews, click "Quit and Open Safari Settings", enable NoNews, and choose "Always Allow on Every Website". Then visit nytimes.com: the tab switches to NoNews's own blocked page. "Open nytimes.com for 10 minutes" lets it through; the toolbar button snoozes blocking.
>
> Why it needs access to every website: the list has 17,700+ domains, more than Safari's declarativeNetRequest rules accept, so a document_start content script (guard.js) asks the extension's background script whether the current site is listed and, if so, replaces the page with the extension's blocked.html. The check happens entirely on the Mac; the extension makes no network requests, collects no data, and never reads or modifies page content. Source: https://github.com/JDStraughan/nonews
