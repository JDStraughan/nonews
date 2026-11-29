// NoNews page guard (Safari build only; see package.py). Runs at document_start on
// every top-level page and asks the service worker whether this site is blocked; if
// so, it replaces the page with NoNews's blocked page.
//
// Safari makes this racy, so the guard is defensive:
// - It preloads the top address-bar suggestion in a hidden page while you type.
//   Swapping that preload out makes Safari discard it and load the site fresh on
//   Enter, so a hidden or prerendering page waits until it's actually shown.
// - A redirect fired while Safari is still swapping a preload in, or finishing an
//   address-bar navigation, can be silently dropped. So after a preload is shown we
//   wait a moment, and we keep retrying until the page really goes away.
// - Pages restored from the back/forward cache don't rerun content scripts, so
//   pageshow checks again.
const shown = () => document.visibilityState === "visible" && !document.prerendering;
const target = () => chrome.runtime.getURL("blocked.html") + "#" + location.href;
// Note this right away: a preload can be shown before the worker answers.
const preloaded = !shown();
let retrying = false;

function redirect() {
  location.replace(target());
  if (retrying) return;
  retrying = true;
  let tries = 0;
  // If the navigation goes through, this document (and the timer) is gone.
  const timer = setInterval(() => {
    if (++tries > 10) return clearInterval(timer);
    if (shown()) location.replace(target());
  }, 700);
}

function whenShown(delay) {
  if (shown()) return delay ? setTimeout(redirect, delay) : redirect();
  const onShow = () => {
    if (!shown()) return;
    document.removeEventListener("visibilitychange", onShow);
    document.removeEventListener("prerenderingchange", onShow);
    setTimeout(redirect, 600);
  };
  document.addEventListener("visibilitychange", onShow);
  document.addEventListener("prerenderingchange", onShow);
}

function check(delay) {
  chrome.runtime.sendMessage({ type: "check", url: location.href }).then((r) => {
    if (r?.block) whenShown(delay);
  }, () => {});
}

check(preloaded ? 600 : 0);
addEventListener("pageshow", (e) => { if (e.persisted) check(0); });
