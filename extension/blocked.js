import { hostOf, send, formatCount, ALLOW_MINUTES } from "./lib.js";

// The blocking rule appends the original URL (already URL-encoded) after "#".
const target = location.hash.slice(1);
const host = hostOf(target);
const $ = (id) => document.getElementById(id);
const status = (msg) => { $("status").textContent = msg; };

if (host) {
  const name = host.replace(/^www\./, "");
  $("site").textContent = name;
  $("options").href = `options.html#allow=${encodeURIComponent(name)}`;
  $("report").href = `https://github.com/JDStraughan/nonews/issues/new?title=${encodeURIComponent(`Wrongly blocked: ${name}`)}&body=${encodeURIComponent(`${name} isn't a news site. Why it shouldn't be blocked:\n\n`)}`;
  document.querySelectorAll(".site-inline").forEach((el) => { el.textContent = name; });
  document.title = `${name} blocked by NoNews`;
}

// Count this as a dodged headline (once per page load).
send("dodged").then((r) => {
  if (r?.dodged) $("dodged").textContent = `${formatCount(r.dodged)} ${r.dodged === 1 ? "headline" : "headlines"} dodged so far.`;
  // A quiet, local-only nudge once NoNews has clearly earned it.
  if (r?.dodged >= 25) $("share").hidden = false;
});

if (history.length > 1) $("back").hidden = false;
$("back").addEventListener("click", () => history.back());

$("close").addEventListener("click", async () => {
  const tab = await chrome.tabs.getCurrent();
  if (tab?.id) chrome.tabs.remove(tab.id);
  else window.close();
});

$("continue").addEventListener("click", async () => {
  if (!host) return status("There's no page to open.");
  const r = await send("allowOnce", { url: target });
  if (r?.error) return status(r.error);
  status(`Opening ${r.host} for ${ALLOW_MINUTES} minutes…`);
  location.replace(target);
});

$("snooze").addEventListener("click", async () => {
  const r = await send("snooze", { minutes: 15 });
  if (r?.error) return status(r.error);
  status("NoNews is snoozing for 15 minutes.");
  if (host) location.replace(target);
});
