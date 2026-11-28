// End-to-end test of the Firefox build in a throwaway Firefox profile (WebDriver BiDi).
// Usage: python3 scripts/package.py && node scripts/test-firefox.mjs
import puppeteer from "puppeteer-core";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ext = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../dist/firefox");
const shots = process.env.SHOTS || "";
const browser = await puppeteer.launch({
  browser: "firefox",
  executablePath: process.env.FIREFOX_PATH || "/Applications/Firefox.app/Contents/MacOS/firefox",
  headless: true,
  env: { ...process.env, MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
  extraPrefsFirefox: { "extensions.manifestV3.enabled": true, "xpinstall.signatures.required": false },
});
const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  " + extra : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  const id = await browser.installExtension(ext);
  check("extension installed", !!id, id);
  await sleep(2500);
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  const href = async (p = page) => { for (let i = 0; i < 8; i++) { try { return await p.evaluate(() => location.href); } catch { await sleep(500); } } return p.url(); };
  const visit = async (url) => { try { await page.goto(url, { waitUntil: "domcontentloaded", timeout: 25000 }); } catch {} await sleep(1500); return href(); };

  let u = await visit("https://www.nytimes.com/section/politics");
  const blocked = u.startsWith("moz-extension://") && u.includes("/blocked.html#https://www.nytimes.com/section/politics");
  check("news site redirected to blocked page", blocked, u.slice(0, 100));
  const base = blocked ? u.slice(0, u.indexOf("/blocked.html")) : null;
  console.log("extension base", base);
  if (blocked) { let n = ""; for (let i = 0; i < 6 && n !== "nytimes.com"; i++) { try { n = await page.$eval("#site", (e) => e.textContent); } catch { await sleep(500); } } check("blocked page names the site", n === "nytimes.com", n); }
  if (shots && blocked) await page.screenshot({ path: `${shots}/firefox-blocked.png` });

  u = await visit("https://news.google.com/");
  check("subdomain rule blocked", u.includes("/blocked.html#"));
  u = await visit("https://en.wikipedia.org/wiki/Aaron_Swartz");
  check("wikipedia not blocked", u.startsWith("https://en.wikipedia.org"));

  await visit("https://www.cnn.com/");
  await page.click("#continue");
  await sleep(4000);
  const cur = () => href();
  check("continue-once opens the site", (await cur()).startsWith("https://www.cnn.com"));
  u = await visit("https://www.foxnews.com/");
  check("other sites still blocked", u.includes("/blocked.html#"));
  await page.click("#snooze");
  await sleep(4000);
  check("snooze opens the site", (await cur()).startsWith("https://www.foxnews.com"));
  u = await visit("https://www.bbc.com/news");
  check("everything open while snoozing", u.startsWith("https://www.bbc.com"));

  if (base) {
    const popup = await browser.newPage();
    try { await popup.goto(`${base}/popup.html`, { waitUntil: "domcontentloaded", timeout: 8000 }); } catch {}
    await sleep(800);
    check("popup shows snoozing", (await popup.$eval("#state-text", (e) => e.textContent)) === "Snoozing");
    check("host permission granted (no prompt shown)", await popup.$eval("#perm", (e) => e.hidden));
    await popup.click("#wake");
    await sleep(1000);
    check("popup back on after wake", (await popup.$eval("#state-text", (e) => e.textContent)) === "On");
    if (shots) { await popup.setViewport({ width: 340, height: 330 }); await popup.screenshot({ path: `${shots}/firefox-popup.png` }); }
    u = await visit("https://www.bbc.com/news");
    check("blocking resumes after wake", u.includes("/blocked.html#"));

    const opt = await browser.newPage();
    try { await opt.goto(`${base}/options.html`, { waitUntil: "domcontentloaded", timeout: 8000 }); } catch {}
    await sleep(800);
    await opt.type('form[data-list="allowlist"] input', "theguardian.com");
    await opt.click('form[data-list="allowlist"] button');
    await sleep(1500);
    u = await visit("https://www.theguardian.com/international");
    check("allow-listed site opens", u.startsWith("https://www.theguardian.com"), u.slice(0, 60));
  }
} catch (e) {
  check("unexpected error", false, e.stack);
} finally {
  await browser.close();
  const failed = results.filter((r) => !r).length;
  console.log(`\n${results.length - failed}/${results.length} passed`);
  process.exit(failed ? 1 : 0);
}
