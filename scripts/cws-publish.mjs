#!/usr/bin/env node
// Upload the Chrome package to the Chrome Web Store, and optionally submit it for review.
//
//   node scripts/cws-publish.mjs            # upload dist/nonews-chrome-<version>.zip as a draft
//   node scripts/cws-publish.mjs --publish  # upload, then submit for review
//   node scripts/cws-publish.mjs --submit   # submit the already-uploaded draft for review
//   node scripts/cws-publish.mjs --status   # show the item's current state
//
// Credentials come from ~/.config/nonews/cws.env (see scripts/cws-auth.mjs). The store
// listing text and screenshots aren't in the API; edit those in the dashboard.
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ITEM = "fnikidjfogfllkinoahanihoddalbhil";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));

const envFile = join(homedir(), ".config", "nonews", "cws.env");
if (!existsSync(envFile)) {
  console.error(`No credentials at ${envFile}. Run: node scripts/cws-auth.mjs <client_secret.json>`);
  process.exit(1);
}
const env = Object.fromEntries(
  readFileSync(envFile, "utf8").split("\n").filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]),
);

async function token() {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.CWS_CLIENT_ID,
      client_secret: env.CWS_CLIENT_SECRET,
      refresh_token: env.CWS_REFRESH_TOKEN,
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!j.access_token) throw new Error(`Couldn't get an access token (${j.error || r.status}). Re-run cws-auth.mjs.`);
  return j.access_token;
}

const API = "https://www.googleapis.com/chromewebstore/v1.1/items";
const UPLOAD = "https://www.googleapis.com/upload/chromewebstore/v1.1/items";

const auth = { authorization: `Bearer ${await token()}`, "x-goog-api-version": "2" };

if (args.has("--status")) {
  const r = await fetch(`${API}/${ITEM}?projection=DRAFT`, { headers: auth });
  console.log(JSON.stringify(await r.json(), null, 2));
  process.exit(0);
}

async function submit(version) {
  const r = await fetch(`${API}/${ITEM}/publish`, { method: "POST", headers: { ...auth, "content-length": "0" } });
  const j = await r.json();
  const ok = (j.status || []).every((s) => s === "OK" || s === "ITEM_PENDING_REVIEW");
  console.log(ok ? `Submitted ${version} for review: ${(j.status || []).join(", ")}` : `Publish response: ${JSON.stringify(j, null, 2)}`);
  if (!ok) process.exit(1);
}

const version = JSON.parse(readFileSync(join(root, "extension/manifest.json"), "utf8")).version;
if (args.has("--submit")) { await submit(version); process.exit(0); }
const zip = join(root, "dist", `nonews-chrome-${version}.zip`);
if (!existsSync(zip)) {
  console.error(`Missing ${zip}. Run: python3 scripts/package.py`);
  process.exit(1);
}

console.log(`Uploading ${zip}…`);
let r = await fetch(`${UPLOAD}/${ITEM}`, { method: "PUT", headers: auth, body: readFileSync(zip) });
let j = await r.json();
for (let i = 0; j.uploadState === "IN_PROGRESS" && i < 20; i++) {
  await new Promise((res) => setTimeout(res, 3000));
  j = await (await fetch(`${API}/${ITEM}?projection=DRAFT`, { headers: auth })).json();
}
// The status endpoint reports the draft's version rather than an upload state once it's done.
const landed = j.uploadState === "SUCCESS" || (j.uploadState !== "FAILURE" && j.crxVersion === version);
if (!landed) {
  console.error("Upload failed:", JSON.stringify(j.itemError || j.error || j, null, 2));
  process.exit(1);
}
console.log(`Uploaded ${version} as a draft.`);

if (args.has("--publish")) await submit(version);
