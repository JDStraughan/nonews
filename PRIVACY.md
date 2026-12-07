# NoNews Privacy Policy

**NoNews collects nothing.** The NoNews Chrome extension runs entirely inside your browser. It has no servers, no accounts, no analytics and no ads, and it never sends the sites you visit anywhere.

*Effective November 28, 2026. Applies to NoNews version 1.0.0 and later. Also published at https://nonews.info/privacy.*

## What NoNews stores, and where

- **Your allow and block lists.** Saved with Chrome's sync storage, so they follow your Chrome profile across your devices. Google handles that sync under its own privacy policy; NoNews never receives it.
- **Your snooze timer and a count of headlines dodged.** Saved only on this computer.

That's all. NoNews doesn't store or send your browsing history, the pages you visit, or anything you type.

## How blocking works

NoNews gives Chrome a list of news domains using Chrome's `declarativeNetRequest` rules. Chrome compares each page you open against that list on your own machine. When a page matches, Chrome shows the NoNews blocked page, which is part of the extension itself, not a website. NoNews never sees the pages that don't match.

### In Safari

Safari's blocking rules can't handle a list this size, so the Safari version works differently. As each page starts to load, a small NoNews script in that tab asks NoNews's own background script, also on your Mac, whether the site is on the list. If it is, the tab switches to the NoNews blocked page. The address is checked and then forgotten: it never leaves your Mac, and NoNews doesn't read or change the page itself. In Safari, your allow and block lists are saved on this Mac.

## Permissions

- **declarativeNetRequest and access to websites:** lets Chrome redirect a listed news page to the NoNews blocked page. NoNews doesn't read or change the content of any site.
- **storage:** keeps your lists, snooze timer and counter.
- **alarms:** turns blocking back on when a snooze or a 10-minute pass ends.

## Children

NoNews doesn't collect personal information from anyone, including children under 13.

## Changes and contact

If this ever changes, this page and the extension's store listing will say so first. Questions? Open an [issue on GitHub](https://github.com/JDStraughan/nonews/issues).
