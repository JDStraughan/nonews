// Publish the Firefox build to addons.mozilla.org (listed channel) via the AMO v5 API.
// Credentials: WEB_EXT_API_KEY / WEB_EXT_API_SECRET from ~/.config/nonews/amo.env.
// Usage:
//   node scripts/amo-publish.mjs --listing      set name, summary, description, categories, URLs, icon, screenshots
//   node scripts/amo-publish.mjs --screenshots  upload only the missing screenshots
//   node scripts/amo-publish.mjs --publish      upload dist/nonews-firefox-<ver>.zip as a new listed version
//   node scripts/amo-publish.mjs --replace-screenshot <file>  swap one screenshot
//   node scripts/amo-publish.mjs --status       print listing status and versions
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API = "https://addons.mozilla.org/api/v5";
const GUID = "nonews@nonews.info";

const env = Object.fromEntries(
  fs.readFileSync(path.join(os.homedir(), ".config/nonews/amo.env"), "utf8")
    .split("\n").map((l) => l.trim().replace(/^export\s+/, "").match(/^(\w+)=["']?(.*?)["']?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
const KEY = env.WEB_EXT_API_KEY, SECRET = env.WEB_EXT_API_SECRET;
if (!KEY || !SECRET) throw new Error("missing AMO credentials");

const b64u = (b) => Buffer.from(b).toString("base64url");
function jwt() {
  const now = Math.floor(Date.now() / 1000);
  const head = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: KEY, jti: crypto.randomUUID(), iat: now, exp: now + 60 }));
  const sig = crypto.createHmac("sha256", SECRET).update(`${head}.${body}`).digest("base64url");
  return `${head}.${body}.${sig}`;
}
async function api(method, url, body) {
  const headers = { Authorization: `JWT ${jwt()}` };
  if (body && !(body instanceof FormData)) { headers["Content-Type"] = "application/json"; body = JSON.stringify(body); }
  const r = await fetch(url.startsWith("http") ? url : API + url, { method, headers, body });
  const text = await r.text();
  if (r.status === 429) {
    const wait = Number(text.match(/(\d+) seconds/)?.[1] ?? 30) + 2;
    console.log(`throttled; waiting ${wait}s`);
    await new Promise((res) => setTimeout(res, wait * 1000));
    return api(method, url, body instanceof FormData || body === undefined ? body : JSON.parse(body));
  }
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!r.ok) throw new Error(`${method} ${url} → ${r.status}: ${typeof data === "string" ? data.slice(0, 500) : JSON.stringify(data)}`);
  return data;
}
const fileForm = (field, file, extra = {}) => {
  const f = new FormData();
  f.append(field, new Blob([fs.readFileSync(file)]), path.basename(file));
  for (const [k, v] of Object.entries(extra)) f.append(k, v);
  return f;
};

const listing = fs.readFileSync(path.join(root, "store/listing.md"), "utf8");
const description = listing.split("**Description:**")[1].split("**Graphics**")[0].trim()
  .replace("NoNews uses Chrome's built-in blocking rules. Chrome checks", "NoNews uses Firefox's built-in blocking rules. Firefox checks")
  .replace("rebuilt from scratch in 2026 for Chrome, Edge, Brave, and other Chromium browsers.", "rebuilt from scratch in 2026 for Firefox, Chrome, Edge, Safari, and more.");
const metadata = {
  name: { "en-US": "NoNews: No News is Good News" },
  summary: { "en-US": "Blocks news sites so headlines don't ruin your day. Snooze anytime, allow the sites you trust. Private: nothing leaves your browser." },
  description: { "en-US": description },
  categories: ["privacy-security"],
  homepage: { "en-US": "https://nonews.info/" },
  support_url: { "en-US": "https://github.com/JDStraughan/nonews/issues" },
  is_experimental: false,
  slug: "nonews",
};

const version = JSON.parse(fs.readFileSync(path.join(root, "extension/manifest.json"), "utf8")).version;
const arg = process.argv[2];

if (arg === "--status") {
  const a = await api("GET", `/addons/addon/${GUID}/`);
  console.log({ slug: a.slug, status: a.status, url: a.url, current: a.current_version?.version, previews: a.previews?.length, icon: a.icon_url });
  const v = await api("GET", `/addons/addon/${GUID}/versions/?filter=all_with_unlisted`);
  for (const x of v.results) console.log(x.version, x.channel, x.file?.status);
} else if (arg === "--listing" || arg === "--screenshots") {
  if (arg === "--listing") {
    const a = await api("PATCH", `/addons/addon/${GUID}/`, metadata);
    console.log("metadata set:", a.slug);
    await api("PATCH", `/addons/addon/${GUID}/`, fileForm("icon", path.join(root, "store/icon-128.png")));
    console.log("icon set");
  }
  // AMO throttles uploads hard (a few per hour), so this resumes where it left off.
  const have = ((await api("GET", `/addons/addon/${GUID}/`)).previews || []).length;
  for (const [i, s] of ["screenshot-1-blocked.png", "screenshot-2-settings.png", "screenshot-3-snooze.png", "screenshot-4-dark.png"].entries()) {
    if (i < have) continue;
    await api("POST", `/addons/addon/${GUID}/previews/`, fileForm("image", path.join(root, "store", s), { position: String(i) }));
    console.log("preview", s);
  }
} else if (arg === "--replace-screenshot") {
  // Swap one listing screenshot for a regenerated file: --replace-screenshot store/screenshot-3-snooze.png
  const file = path.resolve(process.argv[3]);
  const names = ["screenshot-1-blocked.png", "screenshot-2-settings.png", "screenshot-3-snooze.png", "screenshot-4-dark.png"];
  const pos = names.indexOf(path.basename(file));
  if (pos < 0) throw new Error("not one of " + names.join(", "));
  const previews = (await api("GET", `/addons/addon/${GUID}/`)).previews || [];
  const old = previews.find((p) => p.position === pos) ?? previews[pos];
  await api("POST", `/addons/addon/${GUID}/previews/`, fileForm("image", file, { position: String(pos) }));
  if (old) await api("DELETE", `/addons/addon/${GUID}/previews/${old.id}/`);
  console.log("replaced", path.basename(file), old ? `(old preview ${old.id})` : "");
} else if (arg === "--publish") {
  const zip = path.join(root, `dist/nonews-firefox-${version}.zip`);
  let up = await api("POST", "/addons/upload/", fileForm("upload", zip, { channel: "listed" }));
  console.log("uploaded", up.uuid);
  for (let i = 0; i < 60 && !up.processed; i++) { await new Promise((r) => setTimeout(r, 3000)); up = await api("GET", `/addons/upload/${up.uuid}/`); }
  if (!up.valid) throw new Error("validation failed: " + JSON.stringify(up.validation?.messages?.filter((m) => m.type === "error") ?? up.validation));
  const warnings = up.validation?.messages?.filter((m) => m.type === "warning") ?? [];
  for (const w of warnings) console.log("warning:", w.message);
  const v = await api("POST", `/addons/addon/${GUID}/versions/`, {
    upload: up.uuid,
    license: process.env.AMO_LICENSE || "Unlicense",
    approval_notes: "Install, then visit nytimes.com: the declarativeNetRequest redirect rule sends it to the extension's own blocked.html. \"Open nytimes.com for 10 minutes\" adds a temporary session allow rule. No remote code, no content scripts, no data collection (data_collection_permissions: none). Source is not minified or transpiled; it is also at https://github.com/JDStraughan/nonews.",
    release_notes: { "en-US": "First public Firefox release: blocks 17,700+ news sites, with snooze, 10-minute passes, and an allow list." },
  });
  console.log("version", v.version, v.channel, v.file?.status);
} else {
  console.log("usage: --listing | --publish | --status");
}
