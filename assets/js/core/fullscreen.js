/* Full screen, and keeping an assessment in it. */
import { state } from "./state.js";

// Safari older than 16.4 only has the webkit-prefixed API, and iPhone Safari has none
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// Returns a promise that resolves true if the page is (or becomes) full screen.
export function enterFullscreen() {
  const el = document.documentElement;
  if (isFullscreen()) return Promise.resolve(true);
  const fn = el.requestFullscreen || el.webkitRequestFullscreen;
  if (!fn) return Promise.resolve(false);
  try {
    const p = fn.call(el);
    if (p && p.then) return p.then(() => true, () => false);
  } catch (e) { return Promise.resolve(false); }
  return Promise.resolve(true);   // old webkit API returns nothing
}

// Safari on macOS can leave full screen while the page is in use (e.g. on Run or Submit).
// When that happens, ask again at once, silently, while the click still counts as a user gesture.
let wasFullscreen = false;   // full screen was entered at least once (iPhone Safari never does)
// Called from a click during an assessment, to stay in (or get back to) full screen.
export function keepFullscreen() {
  if (state.assessing && wasFullscreen) enterFullscreen();
}
function onFullscreenChange() {
  if (isFullscreen()) { wasFullscreen = true; return; }
  if (!state.assessing || !wasFullscreen) return;
  enterFullscreen();
}
document.addEventListener("fullscreenchange", onFullscreenChange);
document.addEventListener("webkitfullscreenchange", onFullscreenChange);
