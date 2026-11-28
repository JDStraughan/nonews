import { send, formatTime, formatCount } from "./lib.js";

const $ = (id) => document.getElementById(id);

async function render() {
  const s = await send("status");
  if (!s || s.error) return;
  $("root").classList.toggle("snoozing", s.snoozing);
  $("state-text").textContent = s.snoozing ? "Snoozing" : "On";
  $("state-sub").textContent = s.snoozing
    ? `News sites are open until ${formatTime(s.snoozeUntil)}.`
    : "News sites are blocked.";
  $("snooze-row").hidden = s.snoozing;
  $("wake").hidden = !s.snoozing;
  $("dodged").textContent = formatCount(s.dodged);
  $("size").textContent = formatCount(s.listSize + s.extra.length);
  // Firefox and Safari let people withhold site access; blocking can't redirect without it.
  const granted = await chrome.permissions.contains({ origins: HOSTS });
  $("perm").hidden = granted;
  $("state-sub").hidden = !granted;
  if (!granted) $("state-text").textContent = "Paused";
}

const HOSTS = chrome.runtime.getManifest().host_permissions || ["*://*/*"];
$("grant").addEventListener("click", async () => {
  // Must be called directly from the click for the browser to show its prompt.
  const ok = await chrome.permissions.request({ origins: HOSTS });
  if (ok) await send("resync");
  render();
});

document.querySelectorAll("[data-min]").forEach((b) =>
  b.addEventListener("click", async () => { await send("snooze", { minutes: Number(b.dataset.min) }); render(); })
);
$("wake").addEventListener("click", async () => { await send("endSnooze"); render(); });

render();
