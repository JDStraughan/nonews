# NoNews launch kit

Drafts for launch posts. Every claim here is checkable: the list size comes from `extension/data/blocklist.json`, and the privacy claims match the code. Never seed reviews or upvotes.

Suggested order: Show HN on a Tuesday or Wednesday morning (US Central), Product Hunt the following week, then Reddit spaced a few days apart. Fix Your Mondays gets it the next issue after the store listing is live.

## Show HN

**Title:** Show HN: NoNews, a news blocker I built in 2013 and rebuilt for Manifest V3

**URL:** https://nonews.info/

**First comment:**

> I built NoNews in 2013 after reading Aaron Swartz's "I Hate the News." It ran for years until Chrome retired Manifest V2 and the listing disappeared. This is a ground-up rebuild.
>
> How it works: one declarativeNetRequest rule with ~17,800 `requestDomains` redirects top-level navigations to a page inside the extension. The browser does the matching; the extension never sees URLs that don't match. No content scripts in the Chrome build, no servers, no analytics.
>
> The list is built from a hand-curated core, Wikidata (CC0) news outlets, and the UT1 "press" category (CC BY-SA), DNS-checked, minus platforms, sports, and weather. It's published at nonews.info/blocklist.txt if you want it for something else.
>
> Escape hatches matter more than the list: you can open one site for 10 minutes or snooze everything for 15 minutes, and it turns itself back on.
>
> Safari was the hard part: DNR redirects to an extension page hang there, so the Safari build uses a document_start guard instead. Happy to talk about that.
>
> Source: https://github.com/JDStraughan/nonews

## Product Hunt

- **Name:** NoNews
- **Tagline (60):** Block 17,700+ news sites. Get your attention back.
- **Description (260):** NoNews is a free, private browser extension that blocks news sites and shows a calm page instead of the headline. Open one site for 10 minutes or snooze when you need to. No accounts, no tracking, open source. First built in 2013, rebuilt for 2026.
- **Topics:** Productivity, Chrome Extensions, Privacy, Open Source
- **Maker comment:** Short version of the Show HN comment, plus your own "why" in a sentence or two (fill in from your coaching work; don't use a line you haven't lived).

## Reddit

Read each sub's self-promotion rules first. Post as a person, answer every comment, don't cross-post the same day.

- **r/nosurf / r/digitalminimalism:** "I rebuilt the news blocker I made in 2013 after reading Aaron Swartz's 'I Hate the News.' It's free, has no account, and shows a calm page instead of the headline. Feedback welcome, especially on what it shouldn't block."
- **r/chrome_extensions:** technical angle: one DNR rule, 17,800 domains, how the list is built.
- **r/productivity:** the escape-hatch design: why "open for 10 minutes" works better than a hard block.

## Fix Your Mondays (newsletter feature)

**Headline:** The fastest way to fix your Monday morning
**Body:** Before you open email, you open the news. Ten minutes later, your morning belongs to someone else. I built a free tool for this years ago and just rebuilt it: NoNews blocks news sites and shows a calm page instead. Try it for one week. nonews.info

## Directories

- AlternativeTo: list as an alternative to BlockSite, LeechBlock, and News Feed Eradicator.
- GitHub repo: set topics (`chrome-extension`, `news-blocker`, `digital-wellbeing`, `doomscrolling`, `manifest-v3`) and the website field.
