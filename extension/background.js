// NoNews service worker.
// One dynamic declarativeNetRequest rule redirects top-level visits to listed news
// domains to the extension's own blocked.html. Nothing about your browsing is sent anywhere.

import { SNOOZE_ALARM, ALLOW_ALARM_PREFIX, BLOCK_RULE_ID, ALLOW_MINUTES, getSettings, getState, hostOf } from "./lib.js";

let blocklistCache = null;

// The Safari build (marked by its guard.js content script; see package.py) blocks
// from inside the page instead of with declarativeNetRequest,
// which Safari can't do reliably for this list: it matches requestDomains against
// the current page (WebKit bug 289205), hangs on extensionPath redirects, and
// rejects ~18k per-domain redirect rules.
const NAV_BLOCKING = Boolean(chrome.runtime.getManifest().content_scripts);

async function loadBlocklist() {
  if (!blocklistCache) {
    const res = await fetch(chrome.runtime.getURL("data/blocklist.json"));
    blocklistCache = (await res.json()).domains;
  }
  return blocklistCache;
}

// Rebuild the single blocking rule from the bundled list plus the user's settings.
async function syncRules() {
  const [list, { allowlist, extra }, { snoozeUntil }, passes] = await Promise.all([loadBlocklist(), getSettings(), getState(), activePasses()]);
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  const snoozing = snoozeUntil > Date.now();
  const allow = new Set(allowlist);
  const passed = (d) => passes.some((h) => h === d || h.endsWith("." + d) || d.endsWith("." + h));
  const domains = [...new Set([...list, ...extra])].filter((d) => !allow.has(d) && !passed(d));
  const addRules = [];
  if (!snoozing && domains.length) {
    const target = chrome.runtime.getURL("blocked.html") + "#\\0";
    if (NAV_BLOCKING) {
      // No rules: guard.js asks shouldBlock() on every page load.
    } else {
      const rule = {
        id: BLOCK_RULE_ID,
        priority: 1,
        action: { type: "redirect", redirect: { regexSubstitution: target } },
        condition: { regexFilter: "^https?://.*", requestDomains: domains, resourceTypes: ["main_frame"] }
      };
      if (allowlist.length) rule.condition.excludedRequestDomains = allowlist;
      addRules.push(rule);
    }
  }
  await chrome.declarativeNetRequest.updateDynamicRules({ removeRuleIds, addRules });
  await updateBadge(snoozing);
  return { snoozing, count: domains.length };
}

async function updateBadge(snoozing) {
  await chrome.action.setBadgeBackgroundColor({ color: "#404040" });
  await chrome.action.setBadgeText({ text: snoozing ? "zz" : "" });
  await chrome.action.setTitle({ title: snoozing ? "NoNews is snoozing" : "NoNews is on" });
}

async function snooze(minutes) {
  const snoozeUntil = Date.now() + minutes * 60_000;
  await chrome.storage.local.set({ snoozeUntil });
  await chrome.alarms.create(SNOOZE_ALARM, { when: snoozeUntil });
  await syncRules();
  return snoozeUntil;
}

async function endSnooze() {
  await chrome.storage.local.set({ snoozeUntil: 0 });
  await chrome.alarms.clear(SNOOZE_ALARM);
  await syncRules();
}

// 10-minute passes live in storage as { host: expiresAt } and are left out of the
// block rules by syncRules(). (A higher-priority "allow" rule would be simpler, but
// Safari doesn't reliably honor DNR rule priority.)
async function activePasses() {
  const { passes = {} } = await chrome.storage.local.get("passes");
  const now = Date.now();
  return Object.keys(passes).filter((h) => passes[h] > now);
}

async function allowTemporarily(url) {
  const host = hostOf(url)?.replace(/^www\./, "");
  if (!host) throw new Error("Not a web address");
  const { passes = {} } = await chrome.storage.local.get("passes");
  passes[host] = Date.now() + ALLOW_MINUTES * 60_000;
  await chrome.storage.local.set({ passes });
  await chrome.alarms.create(ALLOW_ALARM_PREFIX + host, { delayInMinutes: ALLOW_MINUTES });
  await syncRules();
  return host;
}

// Alarms don't reliably wake the worker in every browser (Safari in particular), so
// timers are also enforced by reconcile(), which runs whenever the worker wakes:
// it ends an expired snooze or 10-minute pass and restores blocking if the rules
// have gone missing.
async function isBlocking() {
  if (NAV_BLOCKING) return true;
  return (await chrome.declarativeNetRequest.getDynamicRules()).length > 0;
}

let reconciling = null;
function reconcile() {
  reconciling ??= (async () => {
    const now = Date.now();
    const { snoozeUntil = 0, passes = {} } = await chrome.storage.local.get(["snoozeUntil", "passes"]);
    let resync = false;
    const expired = Object.keys(passes).filter((h) => !(passes[h] > now));
    if (expired.length) {
      for (const h of expired) delete passes[h];
      await chrome.storage.local.set({ passes });
      resync = true;
    }
    if (snoozeUntil && snoozeUntil <= now) {
      await chrome.storage.local.set({ snoozeUntil: 0 });
      resync = true;
    } else if (snoozeUntil <= now && !(await isBlocking())) {
      resync = true;
    }
    if (!resync) return false;
    const { count } = await syncRules();
    return count > 0;
  })().finally(() => { reconciling = null; });
  return reconciling;
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === SNOOZE_ALARM || alarm.name.startsWith(ALLOW_ALARM_PREFIX)) await reconcile();
});

// A page load wakes the worker. If reconcile() had to restore blocking, reload the
// tab so the restored rule applies to it.
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (info.status !== "loading") return;
  if (await reconcile()) chrome.tabs.reload(tabId).catch(() => {});
});

reconcile();

// A plain goodbye page on uninstall: no parameters, nothing about the user.
try { chrome.runtime.setUninstallURL?.("https://nonews.info/goodbye"); } catch {}

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  await syncRules();
  if (reason === "install") {
    chrome.tabs.create({ url: "https://nonews.info/welcome" });
  }
});

chrome.runtime.onStartup.addListener(syncRules);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "sync" && (changes.allowlist || changes.extra)) syncRules();
});

// Page-guard blocking (Safari build). Everything is read fresh from storage, so it
// works right after the worker wakes and doesn't depend on alarms having fired.
let blockSet = null;
async function shouldBlock(url) {
  const host = hostOf(url).replace(/^www\./, "");
  if (!host) return false;
  const [{ allowlist, extra }, { snoozeUntil }, passes] = await Promise.all([getSettings(), getState(), activePasses()]);
  if (snoozeUntil > Date.now()) return false;
  blockSet ??= new Set(await loadBlocklist());
  const listed = (d) => blockSet.has(d) || extra.includes(d);
  const exempt = (d) => allowlist.includes(d) || passes.includes(d);
  // Walk from the full host up to its registrable parts: news.google.com, google.com.
  const parts = host.split(".");
  let blocked = false;
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join(".");
    if (exempt(d)) return false;
    if (listed(d)) blocked = true;
  }
  return blocked;
}

chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  const handlers = {
    snooze: () => snooze(Math.min(Math.max(Number(msg.minutes) || 15, 1), 24 * 60)).then((until) => ({ until })),
    endSnooze: () => endSnooze().then(() => ({ ok: true })),
    allowOnce: () => allowTemporarily(msg.url).then((host) => ({ host, minutes: ALLOW_MINUTES })),
    dodged: async () => {
      const { dodged = 0 } = await chrome.storage.local.get("dodged");
      await chrome.storage.local.set({ dodged: dodged + 1 });
      return { dodged: dodged + 1 };
    },
    status: async () => {
      await reconcile();
      const [{ snoozeUntil, dodged }, list, { allowlist, extra }] = await Promise.all([getState(), loadBlocklist(), getSettings()]);
      return { snoozeUntil, snoozing: snoozeUntil > Date.now(), dodged, listSize: list.length, allowlist, extra };
    },
    resync: () => syncRules(),
    check: async () => ({ block: NAV_BLOCKING && (await shouldBlock(msg.url)) })
  };
  const fn = handlers[msg?.type];
  if (!fn) return false;
  fn().then(reply, (err) => reply({ error: String(err?.message || err) }));
  return true;
});
