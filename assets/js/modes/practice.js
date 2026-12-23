/* Practice: roadmap -> problem list -> coding, with no progress kept. Everything shown here
   comes from data/manifest.json and data/categories.json (see core/catalog.js). */
import { focusEditor } from "../coding/editor.js";
import { loadProblem, loadStub, showLoadError } from "../coding/problem.js";
import { startTimer } from "../coding/timer.js";
import { categoryBySlug, categoryOf, listChallenges, PRACTICE, problemByKey, problemKey, problemsIn } from "../core/catalog.js";
import { addRoutes, go, href, replaceAddress } from "../core/router.js";
import { state } from "../core/state.js";
import { $, esc } from "../core/utils.js";
import { hideGate, setCanonical, showGate, TITLE } from "./gate.js";
import { countBy, drawFilter, drawList, knownDifficulty, withDifficulty } from "./problem-list.js";
import { drawRoadmap } from "./roadmap.js";
import { showSearch } from "./search.js";

export function drawPractice() {
  const hrefOf = (c) => href("code-category", { category: c.slug });
  drawRoadmap($("roadmap"), hrefOf);
  // the same categories as a list, which a phone shows instead of the map
  $("roadmapList").innerHTML = PRACTICE.categories.map((c) =>
    `<a data-nav href="${esc(hrefOf(c))}">${esc(c.name)}<span class="hint">${problemsIn(c).length} problems</span></a>`).join("");
}

let shownList = null;
function showCategory(c, difficulty) {
  showGate("code-category", { category: c.slug, difficulty }, c.name);
  const key = c.slug + "\n" + (difficulty || "");
  if (shownList === key) return;   // coming back to it keeps its scroll position
  shownList = key;
  const list = problemsIn(c);
  $("categoryTitle").textContent = c.name;
  $("categorySummary").textContent = countBy(list);
  drawFilter($("categoryFilter"), difficulty, (d) => href("code-category", { category: c.slug, difficulty: d }));
  drawList($("problemList"), withDifficulty(list, difficulty));
}

async function showPracticeProblem(p) {
  replaceAddress(href("code-problem", { problem: problemKey(p) }));
  document.title = p.title + " – Code Practice – " + TITLE;
  setCanonical(true);
  listChallenges().then((pool) => { if (state.practiceProblem === p && pool.includes(p.slug)) setCanonical(true, true); }, () => {});
  hideGate();
  // ← Back: the list or search results it was opened from; after a direct link, its category
  const from = history.state && history.state.prev;
  const up = /^\?page=code-(practice|category)\b/.test(from || "") ? from
    : categoryOf(p) ? href("code-category", { category: categoryOf(p).slug }) : href("code-practice");
  $("problemBack").hidden = false;
  $("problemBack").setAttribute("href", up);
  // the count-up timer, per problem; it keeps running across Back, Forward and reloads
  startTimer("practice-start:" + p.slug);
  if (state.practiceProblem === p) return;   // Back then Forward to the same problem keeps its results
  state.practiceProblem = p;
  state.preloaded = null;
  // data/challenges/<slug>.json; a problem without one yet shows its name and links only
  try { await loadProblem(p.slug); }
  catch (e) { if (state.practiceProblem !== p) return; if (e.notFound) loadStub(p); else showLoadError(e); }
  if (state.practiceProblem !== p) return;   // another problem was opened meanwhile
  focusEditor();
}

addRoutes({
  "code-practice"({ search, difficulty }) {
    difficulty = search ? knownDifficulty(difficulty) : null;
    showGate("code-practice", { search, difficulty });
    showSearch(search, difficulty);
  },
  "code-category"({ category, difficulty }) {
    const c = categoryBySlug(category);
    return c ? showCategory(c, knownDifficulty(difficulty)) : go(href("code-practice"), true);
  },
  "code-problem"({ problem }) {
    const p = problemByKey(problem);
    return p ? showPracticeProblem(p) : go(href("code-practice"), true);
  },
});
