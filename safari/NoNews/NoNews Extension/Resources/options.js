import { normalizeDomain, getSettings, send, formatCount } from "./lib.js";

let blocklist = null;
async function list() {
  if (!blocklist) blocklist = new Set((await (await fetch("data/blocklist.json")).json()).domains);
  return blocklist;
}

// Is `domain` (or one of its parents) in `set`? Returns the matching entry.
function match(domain, set) {
  const parts = domain.split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join(".");
    if (set.has(d)) return d;
  }
  return null;
}

async function render() {
  const settings = await getSettings();
  for (const key of ["allowlist", "extra"]) {
    const ul = document.querySelector(`ul[data-list="${key}"]`);
    ul.replaceChildren();
    const items = [...settings[key]].sort();
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "empty";
      li.textContent = "Nothing here yet.";
      ul.append(li);
    }
    for (const d of items) {
      const li = document.createElement("li");
      const name = document.createElement("span");
      name.textContent = d;
      const rm = document.createElement("button");
      rm.className = "link-btn";
      rm.type = "button";
      rm.textContent = "Remove";
      rm.setAttribute("aria-label", `Remove ${d}`);
      rm.addEventListener("click", async () => {
        const s = await getSettings();
        await chrome.storage.sync.set({ [key]: s[key].filter((x) => x !== d) });
        render();
      });
      li.append(name, rm);
      ul.append(li);
    }
  }
  const s = await send("status");
  document.getElementById("size").textContent = formatCount(s?.listSize ?? 0);
  document.getElementById("dodged").textContent = formatCount(s?.dodged ?? 0);
}

document.querySelectorAll("form[data-list]").forEach((form) => {
  const key = form.dataset.list;
  const other = key === "allowlist" ? "extra" : "allowlist";
  const msg = form.nextElementSibling;
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = form.querySelector("input");
    const d = normalizeDomain(input.value);
    if (!d) { msg.textContent = "That doesn’t look like a website. Try something like example.com."; return; }
    const s = await getSettings();
    if (s[key].includes(d)) { msg.textContent = `${d} is already on this list.`; return; }
    if (key === "extra" && s[key].length >= 1000) { msg.textContent = "That’s the limit of 1,000 extra sites."; return; }
    await chrome.storage.sync.set({ [key]: [...s[key], d], [other]: s[other].filter((x) => x !== d) });
    msg.textContent = key === "allowlist" ? `${d} will always be allowed.` : `${d} will be blocked.`;
    input.value = "";
    render();
  });
});

document.getElementById("check-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const out = document.getElementById("check-msg");
  const d = normalizeDomain(document.getElementById("check-input").value);
  if (!d) { out.textContent = "Enter a website like example.com."; return; }
  const s = await getSettings();
  const allowed = match(d, new Set(s.allowlist));
  const blocked = match(d, await list()) || match(d, new Set(s.extra));
  if (allowed) out.textContent = `${d} is allowed (on your allow list as ${allowed}).`;
  else if (blocked) out.textContent = `${d} is blocked${blocked !== d ? ` (via ${blocked})` : ""}.`;
  else out.textContent = `${d} is not blocked.`;
});

document.getElementById("version").textContent = chrome.runtime.getManifest().version;
render();
