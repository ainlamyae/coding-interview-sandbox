/* The roadmap page's search box: the problems whose name or LeetCode number matches, from every
   category, in place of the map. The search is part of the address, so Back returns to it. */
import { PRACTICE } from "../core/catalog.js";
import { go, href, readAddress } from "../core/router.js";
import { $ } from "../core/utils.js";
import { countBy, drawFilter, drawList, withDifficulty } from "./problem-list.js";

const WAIT = 200;   // ms after the last key; browsers limit how often an address may change
const box = $("searchBox");

// "Pow(x, n)" is found by "pow x", "3Sum" by "3 sum", and problem 1863 by "18"
const words = (s) => s.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
function find(query) {
  const asked = words(query), joined = asked.join("");
  if (!joined) return [];
  // the exact number first, then names that start with the query, then the rest in list order
  const rank = (p) => (String(p.id) === joined ? 0 : words(p.title).join("").startsWith(joined) ? 1 : 2);
  return PRACTICE.problems.filter((p) => {
    const name = words(p.title).join("");
    return name.includes(joined) || asked.every((w) => name.includes(w)) || (/^\d+$/.test(joined) && String(p.id).startsWith(joined));
  }).map((p) => [rank(p), p]).sort((a, b) => a[0] - b[0]).map(([, p]) => p);
}

let shown = null;
export function showSearch(search, difficulty) {
  const query = search || "";
  if (box.value !== query) box.value = query;
  const searching = !!query.trim();
  $("roadmapView").hidden = searching;
  $("searchView").hidden = !searching;
  const key = query + "\n" + (difficulty || "");
  if (!searching || shown === key) { if (!searching) shown = null; return; }   // coming back keeps the scroll position
  shown = key;
  const found = find(query);
  drawFilter($("searchFilter"), difficulty, (d) => href("code-practice", { search: query, difficulty: d }));
  $("searchSummary").textContent = countBy(found);
  drawList($("searchList"), withDifficulty(found, difficulty), true);
}

let wait = null;
function search() {
  clearTimeout(wait);
  const { page, difficulty } = readAddress();
  if (page !== "code-practice") return;   // a problem was opened before the wait was over
  go(href("code-practice", { search: box.value, difficulty: box.value.trim() ? difficulty : null }), true);
}
box.addEventListener("input", () => { clearTimeout(wait); wait = setTimeout(search, WAIT); });
box.addEventListener("keydown", (e) => { if (e.key === "Enter") search(); });
