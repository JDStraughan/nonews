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
}

document.querySelectorAll("[data-min]").forEach((b) =>
  b.addEventListener("click", async () => { await send("snooze", { minutes: Number(b.dataset.min) }); render(); })
);
$("wake").addEventListener("click", async () => { await send("endSnooze"); render(); });

render();
