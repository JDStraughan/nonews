# Chrome Web Store listing: NoNews 1.1.0

Paste these into the Chrome Web Store developer dashboard.

## Store listing

**Name** (from manifest): NoNews: No News is Good News

**Summary** (from manifest, max 132 chars):
Blocks 17,700+ news sites and shows a calm page instead. Snooze anytime, allow sites you trust. Nothing leaves your browser.

**Category:** Productivity → Workflow & Planning

**Language:** English

**Description:**

No news is good news.

NoNews blocks 17,700+ news sites so headlines can't hijack your day. Calmer mornings, less doomscrolling, and your attention back.

Click a link to a news site and you'll see a calm NoNews page instead of the headline, before a single article loads.

Still need to get through? You're always in control:
• Close the tab or go back
• Open just that site for 10 minutes
• Snooze NoNews for 15 minutes or an hour; it turns itself back on
• Always allow the few sources you trust
• Add the sites that still get to you

Private by design
NoNews uses Chrome's built-in blocking rules. Chrome checks each address against the list on your own computer. NoNews has no servers, no accounts, no analytics, and no ads, and it never sends your browsing anywhere. The blocked page is part of the extension, not a website.

What it doesn't block
Search, email, social media, Reddit, YouTube, Wikipedia, sports, or weather. Wondering about a specific site? Check it at https://nonews.info/check

Why
Inspired by Aaron Swartz's essay "I Hate the News." First released in 2013, rebuilt from scratch in 2026 for Chrome, Edge, Brave, and other Chromium browsers.

Free and open source: https://github.com/JDStraughan/nonews
Website: https://nonews.info

**Graphics** (in this folder):
- Store icon: `icon-128.png`
- Screenshots (1280×800): `screenshot-1-blocked.png`, `screenshot-2-settings.png`, `screenshot-3-snooze.png`, `screenshot-4-dark.png`
- Small promo tile (440×280): `promo-small-440x280.png`
- Marquee promo tile (1400×560): `promo-marquee-1400x560.png`

**Official URL / Homepage:** https://nonews.info/
**Support URL:** https://github.com/JDStraughan/nonews/issues

## Privacy practices tab

**Single purpose:**
NoNews blocks news websites: it shows a NoNews page instead when the user navigates to a site on its news list, with options to snooze or allow sites.

**Permission justifications:**
- `declarativeNetRequest`: Registers one blocking rule that redirects top-level navigations to listed news domains to the extension's own blocked.html page. Matching happens inside Chrome; the extension never reads the URLs.
- Host permission `*://*/*`: Required by Chrome for declarativeNetRequest *redirect* rules. Users can add any site to their own block list, so the rule must be able to match any domain. NoNews does not inject scripts, read page content or modify pages.
- `storage`: Saves the user's allow list and extra block list (sync storage), the snooze end time, active 10-minute passes, and a local count of blocked visits.
- `alarms`: Turns blocking back on when a snooze or a 10-minute "open this site" pass ends.

**Remote code:** No, I am not using remote code. All JavaScript is packaged in the extension.

**Data usage:** Check none of the data categories. NoNews does not collect or transmit any user data.
Certify all three statements:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://nonews.info/privacy

## Distribution
- Visibility: Public
- Regions: All regions
- Pricing: Free
