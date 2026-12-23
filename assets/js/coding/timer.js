/* The timer counts up from when the page opens, and survives a reload. */
import { $, store } from "../core/utils.js";

// One clock for the page; each problem keeps its own start time under `key`, so a practice
// problem ("practice-start:<slug>") never shares a clock with an assessment ("start:<name>").
let timerStart = 0, timerTick = null;
export function startTimer(key) {
  let start = Number(store.get(key));
  // no saved start, or one older than 12 hours (an earlier session): begin now
  if (!start || Date.now() - start > 12 * 3600 * 1000 || start > Date.now()) {
    start = Date.now();
    store.set(key, String(start));
  }
  timerStart = start;
  const el = $("timer"), pad = (n) => String(n).padStart(2, "0");
  const tick = () => {
    const s = Math.max(0, Math.floor((Date.now() - timerStart) / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    el.textContent = (h ? h + ":" + pad(m) : pad(m)) + ":" + pad(s % 60);
  };
  tick();
  if (!timerTick) timerTick = setInterval(tick, 1000);
  return start;
}
