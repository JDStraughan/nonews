// NoNews service worker.
// One dynamic declarativeNetRequest rule redirects top-level visits to listed news
// domains to the extension's own blocked.html. Nothing about your browsing is sent anywhere.

import { SNOOZE_ALARM, ALLOW_ALARM_PREFIX, BLOCK_RULE_ID, ALLOW_MINUTES, getSettings, getState, hostOf } from "./lib.js";

let blocklistCache = null;

async function loadBlocklist() {
  if (!blocklistCache) {
    const res = await fetch(chrome.runtime.getURL("data/blocklist.json"));
    blocklistCache = (await res.json()).domains;
  }
  return blocklistCache;
}

// Rebuild the single blocking rule from the bundled list plus the user's settings.
async function syncRules() {
  const [list, { allowlist, extra }, { snoozeUntil }] = await Promise.all([loadBlocklist(), getSettings(), getState()]);
  const existing = await chrome.declarativeNetRequest.getDynamicRules();
  const removeRuleIds = existing.map((r) => r.id);
  const snoozing = snoozeUntil > Date.now();
  const allow = new Set(allowlist);
  const domains = [...new Set([...list, ...extra])].filter((d) => !allow.has(d));
  const addRules = [];
  if (!snoozing && domains.length) {
    const rule = {
      id: BLOCK_RULE_ID,
      priority: 1,
      action: {
        type: "redirect",
        redirect: { regexSubstitution: chrome.runtime.getURL("blocked.html") + "#\\0" }
      },
      condition: {
        regexFilter: "^https?://.*",
        requestDomains: domains,
        resourceTypes: ["main_frame"]
      }
    };
    if (allowlist.length) rule.condition.excludedRequestDomains = allowlist;
    addRules.push(rule);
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

// Let one host through for a few minutes with a higher-priority session "allow" rule.
async function allowTemporarily(url) {
  const host = hostOf(url);
  if (!host) throw new Error("Not a web address");
  const rules = await chrome.declarativeNetRequest.getSessionRules();
  const existing = rules.find((r) => r.condition.requestDomains?.[0] === host);
  const id = existing ? existing.id : Math.max(1000, ...rules.map((r) => r.id)) + 1;
  await chrome.declarativeNetRequest.updateSessionRules({
    removeRuleIds: existing ? [id] : [],
    addRules: [{
      id,
      priority: 2,
      action: { type: "allow" },
      condition: { requestDomains: [host], resourceTypes: ["main_frame"] }
    }]
  });
  await chrome.alarms.create(ALLOW_ALARM_PREFIX + id, { delayInMinutes: ALLOW_MINUTES });
  return host;
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === SNOOZE_ALARM) {
    await chrome.storage.local.set({ snoozeUntil: 0 });
    await syncRules();
  } else if (alarm.name.startsWith(ALLOW_ALARM_PREFIX)) {
    const id = Number(alarm.name.slice(ALLOW_ALARM_PREFIX.length));
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: [id] });
  }
});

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
      const [{ snoozeUntil, dodged }, list, { allowlist, extra }] = await Promise.all([getState(), loadBlocklist(), getSettings()]);
      return { snoozeUntil, snoozing: snoozeUntil > Date.now(), dodged, listSize: list.length, allowlist, extra };
    },
    resync: () => syncRules()
  };
  const fn = handlers[msg?.type];
  if (!fn) return false;
  fn().then(reply, (err) => reply({ error: String(err?.message || err) }));
  return true;
});
