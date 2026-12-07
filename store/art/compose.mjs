// Rebuild store/screenshot-3-snooze.png from a fresh popup capture.
// Usage: node scripts/screenshots.mjs store/art/shots && node store/art/compose.mjs
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
fs.copyFileSync(path.join(here, "shots/popup-light.png"), path.join(here, "popup-light.png"));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", headless: true, args: ["--allow-file-access-from-files"] });
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto("file://" + path.join(here, "snooze.html"));
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(here, "../screenshot-3-snooze.png") });
await browser.close();
fs.rmSync(path.join(here, "popup-light.png"));
console.log("wrote store/screenshot-3-snooze.png");
