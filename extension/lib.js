// Shared helpers for NoNews extension pages and the service worker.

export const SNOOZE_ALARM = "nonews-snooze-end";
export const ALLOW_ALARM_PREFIX = "nonews-allow:";
export const BLOCK_RULE_ID = 1;
export const ALLOW_MINUTES = 10;

// Normalize user input like "https://www.NYTimes.com/section/x" to "nytimes.com".
export function normalizeDomain(input) {
  let s = String(input || "").trim().toLowerCase();
  if (!s) return "";
  if (!/^[a-z]+:\/\//.test(s)) s = "http://" + s;
  let host;
  try {
    host = new URL(s).hostname;
  } catch {
    return "";
  }
  host = host.replace(/^www\./, "").replace(/\.$/, "");
  if (!/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/.test(host)) return "";
  return host;
}

export function hostOf(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? u.hostname : "";
  } catch {
    return "";
  }
}

export async function getSettings() {
  const { allowlist = [], extra = [] } = await chrome.storage.sync.get(["allowlist", "extra"]);
  return { allowlist, extra };
}

export async function getState() {
  const { snoozeUntil = 0, dodged = 0 } = await chrome.storage.local.get(["snoozeUntil", "dodged"]);
  return { snoozeUntil, dodged };
}

export function send(type, payload = {}) {
  return chrome.runtime.sendMessage({ type, ...payload });
}

export function formatTime(ms) {
  return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function formatCount(n) {
  return new Intl.NumberFormat().format(n);
}
