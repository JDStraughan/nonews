// Capture real screenshots of the extension for the website and Chrome Web Store listing.
// Usage: node scripts/screenshots.mjs <outdir>
import puppeteer from "puppeteer-core";
import path from "node:path";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const ext = path.resolve(here, "../extension");
const out = path.resolve(process.argv[2] || "shots");
fs.mkdirSync(out, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: "new",
  enableExtensions: [ext],
  pipe: true,
  args: ["--window-size=1280,800", "--hide-scrollbars"],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sw = await (await browser.waitForTarget((t) => t.type() === "service_worker" && t.url().includes("background.js"))).worker();
const id = new URL(sw.url()).host;
await sleep(1200);
// Seed a realistic state for the screenshots.
await sw.evaluate(() => Promise.all([
  chrome.storage.local.set({ dodged: 1287 }),
  chrome.storage.sync.set({ allowlist: ["economist.com", "texastribune.org"], extra: ["reddit.com"] }),
]));
await sleep(800);

async function shoot(url, file, { w = 1280, h = 800, scheme = "light", full = false, scale = 1 } = {}) {
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: scheme }]);
  await page.setViewport({ width: w, height: h, deviceScaleFactor: scale });
  try { await page.goto(url, { waitUntil: "networkidle0", timeout: 20000 }); } catch {}
  await sleep(700);
  await page.screenshot({ path: path.join(out, file), fullPage: full });
  return page;
}

// Blocked page (navigated for real so it shows the redirected URL).
for (const scheme of ["light", "dark"]) {
  const p = await shoot("https://www.nytimes.com/", `blocked-${scheme}.png`, { scheme });
  await p.close();
}
await (await shoot(`chrome-extension://${id}/options.html`, "options-light.png")).close();
await (await shoot(`chrome-extension://${id}/popup.html`, "popup-light.png", { w: 340, h: 330, scale: 2 })).close();
await (await shoot(`chrome-extension://${id}/popup.html`, "popup-dark.png", { w: 340, h: 330, scale: 2, scheme: "dark" })).close();
await browser.close();
console.log("saved to", out, fs.readdirSync(out));
