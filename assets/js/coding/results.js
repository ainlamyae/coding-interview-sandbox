/* The Testcase and Test Result tabs. */
import { state } from "../core/state.js";
import { $, esc } from "../core/utils.js";

let results = null;      // last run: { mode, cases, outcomes, verdict, ... }
let selCase = 0;         // selected case in Testcase tab
let selResult = 0;       // selected case in Test Result tab
let activeTab = "cases";

export function clearResults() { results = null; selCase = 0; selResult = 0; }
export function showResults(run) {
  results = run;
  selResult = run.failIdx >= 0 ? run.failIdx : 0;
  renderBottom();
}
export function showTab(t) {
  activeTab = t;
  document.querySelectorAll("#resultPane .tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  renderBottom();
}
document.querySelectorAll("#resultPane .tab").forEach((b) => b.onclick = () => showTab(b.dataset.tab));

function fmtArg(v) {
  const s = JSON.stringify(v);
  return s.length > 600 ? s.slice(0, 600) + " … (" + s.length + " chars)" : s;
}
function inputBlocks(args) {
  return state.problem.params.map((n, i) => `<div class="label">${esc(n)} =</div><div class="box">${esc(fmtArg(args[i]))}</div>`).join("");
}

function renderBottom() {
  if (!state.problem) return;
  const el = $("bottom");
  if (state.problem.stub) { el.innerHTML = '<p class="hint">No test cases for this problem yet.</p>'; return; }
  if (activeTab === "cases") {
    const vis = state.problem.testcases.filter((t) => !t.hidden);
    selCase = Math.min(selCase, vis.length - 1);
    el.innerHTML =
      `<div class="casebar">${vis.map((_, i) => `<button class="chip ${i === selCase ? "active" : ""}" data-i="${i}">Case ${i + 1}</button>`).join("")}</div>` +
      inputBlocks(vis[selCase].args) +
      `<p class="hint" style="margin-top:14px">Run tests these cases. Submit also runs hidden cases.</p>`;
    el.querySelectorAll(".chip").forEach((c) => c.onclick = () => { selCase = +c.dataset.i; renderBottom(); });
    return;
  }
  if (!results) { el.innerHTML = '<p class="hint">You must run your code first.</p>'; return; }
  const r = results, total = r.cases.length;
  const passed = r.outcomes.filter((o) => o.state === "pass").length;
  const ok = r.status === "Accepted";
  let h = `<div class="verdict ${ok ? "ok" : "bad"}">${r.status}</div>`;
  if (r.status === "Compile Error") {
    el.innerHTML = h + `<div class="box err">${esc(r.message)}</div>`;
    return;
  }
  h += `<div class="sub">${r.mode === "submit" ? `${passed} / ${total} testcases passed` : `${passed} / ${total} sample cases passed`}` +
       (ok ? ` · Runtime: ${Math.round(r.ms)} ms` : "") + `</div>`;
  if (r.mode === "run") {
    h += `<div class="casebar">${r.outcomes.map((o, i) =>
      `<button class="chip ${i === selResult ? "active" : ""}" data-i="${i}"><span class="dot ${o.state === "pass" ? "pass" : "fail"}"></span>Case ${i + 1}</button>`).join("")}</div>`;
  }
  const i = r.mode === "run" ? selResult : r.failIdx;
  if (i >= 0) {
    const o = r.outcomes[i], c = r.cases[i];
    if (r.mode === "submit") h += `<div class="sub">Failed on testcase ${i + 1}${c.hidden ? " (hidden)" : ""}</div>`;
    h += inputBlocks(c.args);
    if (o.state === "tle") h += `<div class="label">Output</div><div class="box err">Time Limit Exceeded (over ${(state.problem.timeLimitMs || 5000) / 1000} s)</div>`;
    else if (o.state === "skipped") h += `<div class="label">Output</div><div class="box hint">Not run</div>`;
    else if (o.state === "error") h += `<div class="label">Error</div><div class="box err">${esc(o.error)}</div>`;
    else h += `<div class="label">Output</div><div class="box ${o.state === "pass" ? "" : "err"}">${esc(fmtArg(o.result))}</div>`;
    h += `<div class="label">Expected</div><div class="box">${esc(fmtArg(c.expected))}</div>`;
    if (o.stdout) h += `<div class="label">Stdout</div><div class="box">${esc(o.stdout)}</div>`;
  }
  el.innerHTML = h;
  el.querySelectorAll(".chip").forEach((c) => c.onclick = () => { selResult = +c.dataset.i; renderBottom(); });
}
