// End-to-end test of the unpacked extension in a throwaway Chrome profile.
// Usage: node scripts/test-extension.mjs   (needs puppeteer-core; set CHROME_PATH if Chrome isn't in /Applications)
import puppeteer from "puppeteer-core";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ext = process.env.NONEWS_EXT ? path.resolve(process.env.NONEWS_EXT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../extension");
const shots = process.env.SHOTS || "";
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
  enableExtensions: [ext],
  pipe: true,
  args: ["--window-size=1280,800"],
});
const results = [];
const check = (name, ok, extra = "") => { results.push({ name, ok, extra }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };

try {
  const swTarget = await browser.waitForTarget((t) => t.type() === "service_worker" && t.url().includes("background.js"), { timeout: 15000 });
  const extId = new URL(swTarget.url()).host;
  const sw = await swTarget.worker();
  check("service worker running", !!sw, extId);
  await new Promise((r) => setTimeout(r, 1500));
  // The Safari build (NONEWS_EXT=dist/safari) blocks via its guard.js content script, with no rules.
  const NAV = await sw.evaluate(() => Boolean(chrome.runtime.getManifest().content_scripts));
  if (NAV) {
    const n = await sw.evaluate(async () => (await chrome.declarativeNetRequest.getDynamicRules()).length);
    check("blocking rule installed", n === 0, "page-guard mode, " + n + " rules");
  } else {
    const rules = await sw.evaluate(() => chrome.declarativeNetRequest.getDynamicRules());
    check("blocking rule installed", rules.length === 1 && rules[0].condition.requestDomains.length > 5000, `${rules[0]?.condition.requestDomains.length} domains`);
  }
  const BLOCKED = "/blocked.html#";

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  // bringToFront: the Safari build's guard waits until a page is visible before blocking it.
  const visit = async (url) => { await page.bringToFront(); try { await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 }); } catch (e) { /* redirects can abort */ } await new Promise((r) => setTimeout(r, 800)); return page.url(); };

  let u = await visit("https://www.nytimes.com/section/politics?x=1#top");
  check("news site redirected to blocked page", u.startsWith(`chrome-extension://${extId}/blocked.html#https://www.nytimes.com/section/politics?x=1`), u.slice(0, 110));
  const site = await page.$eval("#site", (e) => e.textContent);
  check("blocked page names the site", site === "nytimes.com", site);
  if (shots) await page.screenshot({ path: `${shots}/blocked-1280.png` });
  const links = await page.evaluate(() => ({ allow: document.getElementById("options").getAttribute("href"), report: document.getElementById("report").href }));
  check("allow link carries the site", links.allow === "options.html#allow=nytimes.com", links.allow);
  check("report link prefills the issue", links.report.includes("Wrongly%20blocked%3A%20nytimes.com"));
  const pre = await browser.newPage();
  await pre.goto(`chrome-extension://${extId}/options.html#allow=nytimes.com`);
  await new Promise((r) => setTimeout(r, 500));
  check("settings prefill the allow form", (await pre.$eval('form[data-list="allowlist"] input', (e) => e.value)) === "nytimes.com");
  await pre.close();

  u = await visit("https://news.google.com/");
  check("subdomain rule (news.google.com) blocked", u.includes(BLOCKED));
  u = await visit("https://www.google.com/");
  check("google.com not blocked", u.startsWith("https://www.google.com"), u.slice(0, 60));
  u = await visit("https://en.wikipedia.org/wiki/Aaron_Swartz");
  check("wikipedia not blocked", u.startsWith("https://en.wikipedia.org"));

  // Continue to one site for 10 minutes.
  await visit("https://www.cnn.com/");
  await page.click("#continue");
  await new Promise((r) => setTimeout(r, 3000));
  check("continue-once opens the site", page.url().startsWith("https://www.cnn.com"), page.url().slice(0, 60));
  u = await visit("https://www.foxnews.com/");
  check("other sites still blocked after continue-once", u.includes(BLOCKED));

  // Snooze.
  await page.click("#snooze");
  await new Promise((r) => setTimeout(r, 3000));
  check("snooze opens the site", page.url().startsWith("https://www.foxnews.com"), page.url().slice(0, 60));
  u = await visit("https://www.bbc.com/news");
  check("everything open while snoozing", u.startsWith("https://www.bbc.com"));

  // Popup shows snoozing, wake up.
  const popup = await browser.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await new Promise((r) => setTimeout(r, 600));
  check("popup shows snoozing", (await popup.$eval("#state-text", (e) => e.textContent)) === "Snoozing");
  if (shots) { await popup.setViewport({ width: 340, height: 330 }); await popup.screenshot({ path: `${shots}/popup-snoozing.png` }); }
  await popup.click("#wake");
  await new Promise((r) => setTimeout(r, 800));
  check("popup back on after wake", (await popup.$eval("#state-text", (e) => e.textContent)) === "On");
  if (shots) await popup.screenshot({ path: `${shots}/popup-on.png` });
  u = await visit("https://www.bbc.com/news");
  check("blocking resumes after wake", u.includes(BLOCKED));

  // Options: allow list and extra list.
  const opt = await browser.newPage();
  await opt.setViewport({ width: 1280, height: 800 });
  await opt.goto(`chrome-extension://${extId}/options.html`);
  await new Promise((r) => setTimeout(r, 600));
  await opt.type('form[data-list="allowlist"] input', "https://www.theguardian.com/uk");
  await opt.click('form[data-list="allowlist"] button');
  await opt.type('form[data-list="extra"] input', "reddit.com");
  await opt.click('form[data-list="extra"] button');
  await new Promise((r) => setTimeout(r, 1500));
  const allowItems = await opt.$$eval('ul[data-list="allowlist"] li span', (els) => els.map((e) => e.textContent));
  check("allow list normalizes and saves", allowItems.includes("theguardian.com"), JSON.stringify(allowItems));
  await opt.type("#check-input", "nytimes.com");
  await opt.click('#check-form button');
  await new Promise((r) => setTimeout(r, 400));
  check("checker reports blocked", (await opt.$eval("#check-msg", (e) => e.textContent)).includes("is blocked"));
  if (shots) await opt.screenshot({ path: `${shots}/options-1280.png`, fullPage: true });
  u = await visit("https://www.theguardian.com/international");
  check("allow-listed site opens", u.startsWith("https://www.theguardian.com"), u.slice(0, 60));
  u = await visit("https://www.reddit.com/");
  check("extra-blocked site is blocked", u.includes(BLOCKED), u.slice(0, 80));
  const dodged = await sw.evaluate(() => chrome.storage.local.get("dodged"));
  check("dodged counter increments", dodged.dodged >= 5, String(dodged.dodged));
} catch (e) {
  check("unexpected error", false, e.stack);
} finally {
  await browser.close();
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}
