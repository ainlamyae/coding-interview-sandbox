/* Pages and their addresses.

   Both modes are taken in steps, and every step has an address of its own:

     code assessment  ?page=mode  ->  ?page=code-rules     ->  ?page=code-selection                ->  ?page=code-assessment&challenge=<id>  ->  ?page=code-report&challenge=<id>&report=<time>
     code practice    ?page=mode  ->  ?page=code-practice  ->  ?page=code-category&category=<slug>  ->  ?page=code-problem&problem=<id>

   The roadmap also takes &search=<text>, and it and a category &difficulty=<name>: what they show.
   Every page of a mode starts with the mode's name, so another mode can add its own pages.

   Each step is a new history entry, so the browser's Back and Forward, the ‹ Back at the top left
   of every page, a reload, and a copied address all land on the same screen. render() is the one
   place that turns the address into a screen. An address it cannot show as it is, it rewrites in
   place to the nearest one it can: an unknown page opens the dial, an unknown category or problem
   the roadmap.

   An assessment cannot be resumed from an address alone, because full screen needs a click:
   ?page=code-selection&challenge=… shows the wheel at rest on this tab's pick, with "Begin"; any
   other selection or assessment address opens the rules, keeping the challenge. Back or Forward during an
   assessment reloads the page at that address. */
import { challengeToKey, keyToChallenge } from "./catalog.js";
import { state } from "./state.js";

export function href(page, params = {}) {
  const q = new URLSearchParams({ page });
  for (const k of ["category", "problem", "search", "difficulty"]) if (params[k]) q.set(k, params[k]);
  if (params.challenge) q.set("challenge", challengeToKey(params.challenge));
  if (params.report) q.set("report", params.report);
  return "?" + q.toString();
}
export function readAddress() {
  const q = new URLSearchParams(location.search);
  return { page: q.get("page"), category: q.get("category"), problem: q.get("problem"), search: q.get("search"),
    difficulty: q.get("difficulty"), challenge: keyToChallenge(q.get("challenge")), report: q.get("report") };
}
// A new history entry remembers the address it was opened from, for ‹ Back.
export function pushAddress(url) {
  if (url !== location.search) history.pushState({ prev: location.search }, "", url + location.hash);
}
export function replaceAddress(url) {
  if (url !== location.search) history.replaceState(history.state, "", url + location.hash);
}
// Opens an address as a new history entry (or in place of this one) and shows it.
export function go(url, replace) {
  if (replace) replaceAddress(url); else pushAddress(url);
  render();
}
// ‹ Back: the browser's Back when this page was opened from `parent`, so both Backs leave the
// same history; after an address was opened directly, it opens `parent` as a new entry.
// During an assessment the pages before it are gone, so the page is loaded again at `parent`.
export function backTo(parent) {
  if (!parent) parent = href("mode");   // a link with no address yet opens the start page
  if (history.state && history.state.prev === parent) history.back();   // during an assessment, popstate reloads
  else if (state.assessing) location.assign(parent);
  else go(parent);
}
// A plain left click on a link opens it here; Ctrl, Cmd, Shift or the middle button open it as
// the browser would, in a new tab or window.
export const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[data-nav]");
  if (!a || e.defaultPrevented || !plainClick(e)) return;
  e.preventDefault();
  go(a.getAttribute("href"));
});

// Each mode adds the pages it shows: page name -> function(address).
const routes = {};
export function addRoutes(pages) { Object.assign(routes, pages); }
export function render() {
  const address = readAddress();
  if (!Object.hasOwn(routes, address.page || "")) return go(href("mode"), true);
  return routes[address.page](address);
}
// Back or Forward during an assessment reloads the page at that address, so full screen and the
// timer end cleanly; render() then opens what the address names.
window.addEventListener("popstate", () => { if (state.assessing) location.reload(); else render(); });
