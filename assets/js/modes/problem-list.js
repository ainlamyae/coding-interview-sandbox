/* A table of problems and the difficulty buttons above it, for a category and for search results. */
import { categoryOf, PRACTICE, problemKey, problemLinks } from "../core/catalog.js";
import { go, href, plainClick } from "../core/router.js";
import { esc } from "../core/utils.js";

// "22 problems · Easy 3 · Medium 18 · Hard 1", in the manifest's order of difficulties
export const countBy = (list) => list.length + (list.length === 1 ? " problem" : " problems") + " · " + PRACTICE.difficulties
  .map((d) => d + " " + list.filter((p) => p.difficulty === d).length).join(" · ");
// a difficulty named in an address, or null for all of them
export const knownDifficulty = (d) => (PRACTICE.difficulties.includes(d) ? d : null);
export const withDifficulty = (list, d) => (d ? list.filter((p) => p.difficulty === d) : list);

// All, Easy, Medium, Hard; hrefOf(difficulty) is the address each opens, in place of this one.
export function drawFilter(bar, chosen, hrefOf) {
  bar.innerHTML = [null, ...PRACTICE.difficulties].map((d) =>
    `<button class="chip" data-difficulty="${esc(d || "")}" aria-pressed="${d === chosen}">${esc(d || "All")}</button>`).join("");
  bar.querySelectorAll(".chip").forEach((b) => b.addEventListener("click", () => {
    const d = b.dataset.difficulty;
    go(hrefOf(d || null), true);
    bar.querySelector(`[data-difficulty="${d}"]`).focus();   // the buttons were drawn again
  }));
}

// The columns: #, Problem, Difficulty, Duration and the links. Search results come from every
// category, so they show it, and their # is the LeetCode number that can be searched for.
export function drawList(table, list, isSearch) {
  table.innerHTML = `<thead><tr><th></th><th>Problem</th>${isSearch ? "<th>Category</th>" : ""}<th>Difficulty</th><th>Duration</th><th></th></tr></thead><tbody>` +
    list.map((p, i) =>
      `<tr><td class="number hint">${isSearch ? p.id ?? "" : i + 1}</td>` +
      `<td class="name"><a class="row-name" data-nav href="${href("code-problem", { problem: problemKey(p) })}">${esc(p.title)}</a></td>` +
      (isSearch ? `<td class="category hint">${esc((categoryOf(p) || {}).name || "")}</td>` : "") +
      `<td class="diff ${esc(p.difficulty)}">${esc(p.difficulty)}</td><td class="minutes">${p.minutes ? p.minutes + " min" : ""}</td>` +
      `<td><span class="links">${problemLinks(p)}</span></td></tr>`).join("") + `</tbody>`;
  if (!list.length) table.innerHTML = `<tbody><tr class="none"><td class="hint">No problem found.</td></tr></tbody>`;
  // a click anywhere else on a row opens the problem, as its name does
  table.querySelectorAll("tbody tr:not(.none)").forEach((tr) => tr.addEventListener("click", (e) => {
    if (e.target.closest("a") || !plainClick(e)) return;
    go(tr.querySelector(".row-name").getAttribute("href"));
  }));
  table.closest(".problem-list").scrollTop = 0;
}
