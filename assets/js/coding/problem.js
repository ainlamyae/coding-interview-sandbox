/* Loads a problem and shows it: description, editor, menus and test cases. */
import { problemLinks } from "../core/catalog.js";
import { practising, state } from "../core/state.js";
import { $, esc, FIGURE, figure, inline, versioned } from "../core/utils.js";
import { renderAskAi } from "./ask-ai.js";
import { Board } from "./board.js";
import { closeCheatSheet, renderCheatSheet } from "./cheat-sheet.js";
import { initEditor } from "./editor.js";
import { showPane } from "./panes.js";
import { clearResults, showTab } from "./results.js";
import { run } from "./runner.js";
import { renderSolutions } from "./solutions.js";

export async function loadProblem(name) {
  if (!/^[A-Za-z0-9_-]+$/.test(name || "")) throw new Error("invalid challenge name");
  state.challengeName = name;
  const res = await fetch(versioned("data/challenges/" + name + ".json"));
  if (!res.ok) {
    const e = new Error("data/challenges/" + name + ".json: HTTP " + res.status);
    e.notFound = res.status === 404;
    throw e;
  }
  state.problem = await res.json();
  showProblem();
}
// Shows state.problem: description, editor and test cases, starting over from the Testcase tab.
function showProblem() {
  clearResults();
  $("runBtn").disabled = $("submitBtn").disabled = !!state.problem.stub;
  Board.use(state.challengeName);
  renderDescription();
  state.solution = null;   // the editor starts with your own code
  initEditor(() => run("run"));
  renderMenus();
  showTab("cases");
  showPane("problem");
}
export function renderMenus() {
  renderSolutions();
  renderAskAi();
  renderCheatSheet();
}
// A practice problem with no challenge file: its name and links, an editor, and no tests.
export function loadStub(p) {
  state.challengeName = p.slug;
  state.problem = { stub: true, title: p.title, difficulty: p.difficulty, testcases: [],
        starterCode: "class Solution:\n    pass\n" };
  showProblem();
}
export function showLoadError(e) {
  closeCheatSheet();
  $("problemLinks").innerHTML = "";   // not the links of the problem shown before
  $("desc").innerHTML = `<p class="err">Could not load the challenge: ${esc(e.message)}</p>` +
    `<p class="hint">Opening index.html straight from disk is blocked by the browser. Serve the folder instead, e.g. <code>python -m http.server</code>, or use the github.io URL.</p>`;
}

export function renderDescription() {
  // one row: title and difficulty; the link buttons are in the bar above, beside the marker
  let h = `<div class="problem-head"><h1>${esc(state.problem.title)}</h1>`;
  if (state.problem.difficulty) h += `<span class="diff ${esc(state.problem.difficulty)}">${esc(state.problem.difficulty)}</span>`;
  // practice only: the problem's video, NeetCode page and LeetCode page; an assessment shows none
  $("problemLinks").innerHTML = practising() ? problemLinks(state.practiceProblem) : "";
  h += `</div>`;
  if (state.problem.stub) {
    h += `<p>This problem has no description or test cases here yet. Read it on LeetCode or NeetCode ` +
      `with the links above, then write and keep your solution in the editor.</p>`;
    $("desc").innerHTML = h;
    return;
  }
  h += state.problem.description.map((p) => `<p>${inline(p).replace(FIGURE, figure)}</p>`).join("");
  state.problem.examples.forEach((e, i) => {
    // an example's images are kept in its explanation and shown above its input, as on LeetCode
    const text = e.explanation || "";
    const figures = Array.from(text.matchAll(FIGURE), (m) => figure(...m)).join("");
    const explanation = text.replace(FIGURE, "");
    h += `<h3>Example ${i + 1}:</h3>${figures}<pre>Input: ${esc(e.input)}\nOutput: ${esc(e.output)}` +
         (explanation ? `\nExplanation: ${esc(explanation)}` : "") + `</pre>`;
  });
  h += `<h3>Constraints:</h3><ul>${state.problem.constraints.map((c) => `<li>${inline(c)}</li>`).join("")}</ul>`;
  if (state.problem.followUp) h += `<p style="margin-top:16px"><b>Follow up:</b> ${inline(state.problem.followUp)}</p>`;
  // practice only, each closed until it is clicked
  if (practising()) h += `<div class="hints">` + (state.problem.hints || []).map((hint, i) =>
    `<details><summary>Hint ${i + 1}</summary><p>${inline(hint)}</p></details>`).join("") + `</div>`;
  $("desc").innerHTML = h;
  $("desc").classList.toggle("locked", !practising());
}

/* ---------- in an assessment the problem text cannot be selected, copied or dragged ---------- */
["copy", "cut", "contextmenu", "dragstart", "selectstart"].forEach((t) =>
  $("left").addEventListener(t, (e) => { if (!practising()) e.preventDefault(); }));
