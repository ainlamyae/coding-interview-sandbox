/* The assessment's report: what happened, made when the candidate presses Finish, shown on a page
   of its own and downloaded as one HTML file. It is made in the candidate's browser, so it is not
   proof, and says so. */
import { onSubmit, run } from "../coding/runner.js";
import { addRoutes, href } from "../core/router.js";
import { state } from "../core/state.js";
import { $, confirmTwice, duration, esc, store } from "../core/utils.js";
import { cheatLog, cheatText } from "./cheat-watch.js";
import { showGate } from "./gate.js";

/* ---------- during the assessment ---------- */
let started = 0, finishing = false;
const logKey = () => "submits:" + state.challengeName;
function submits() {
  try { return JSON.parse(store.get(logKey()) || "[]").filter((s) => s.at >= started); } catch (e) { return []; }
}
const summary = (out) => ({ at: Date.now(), status: out.status, total: out.cases.length,
  passed: out.outcomes.filter((o) => o.state === "pass").length });

// Called when the coding page of an assessment opens; `start` is when its timer began.
export function startReport(start) {
  started = start;
  $("finishBtn").hidden = false;
  // finish() tests the final code itself, so that run is not one of the candidate's submissions
  onSubmit((out) => { if (!finishing) store.set(logKey(), JSON.stringify([...submits(), summary(out)])); });
}

async function finish() {
  const finished = Date.now(), cheats = cheatLog(started);   // before the last run, which is not their time
  finishing = true;
  const out = await run("submit");
  finishing = false;
  if (!out) return;   // another run is still going
  const id = reportId(finished);
  store.set(reportKey(state.challengeName, id), JSON.stringify({
    slug: state.challengeName, title: state.problem.title, difficulty: state.problem.difficulty,
    started, finished, cheats, submits: submits(), final: { ...summary(out), message: out.message || "" }, code: out.code,
  }));
  state.assessing = false;   // full screen may end now
  // a new page in place of the coding page, so neither Back nor the timer continues it
  location.replace(href("code-report", { challenge: state.challengeName, report: id }));
}
confirmTwice($("finishBtn"), "Confirm", finish);

/* ---------- the report ---------- */
// Every report has an address of its own, named by the time it was finished, e.g. 20261226-132530.
// It is kept in this browser under that name, so the address always shows that one report.
function reportId(at) {
  const d = new Date(at), pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
const reportKey = (slug, id) => "report:" + slug + ":" + id;
const time = (at) => new Date(at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
function reportHtml(r) {
  const since = (at) => duration(Math.max(0, Math.round((at - r.started) / 1000)));
  const row = (k, v) => `<tr><th>${k}</th><td>${v}</td></tr>`;
  const verdict = (s) => `<span class="verdict ${s.status === "Accepted" ? "ok" : "bad"}">${esc(s.status)}</span>`;
  const table = (head, rows) => `<table><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>` +
    rows.map((cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("") + `</tbody></table>`;
  const cheats = r.cheats || r.away.map((a) => ({ ...a, kind: "left" }));   // reports made before copy and paste were counted
  const what = (e) => (e.kind === "left" ? "Left the window for " + duration(e.seconds) : "Tried to " + e.kind);
  return `<h1>Coding Assessment Report</h1><table class="facts">` +
    row("Problem", `${esc(r.title)} (${esc(r.difficulty)})`) +
    row("Result", `${verdict(r.final)} ${r.final.passed} / ${r.final.total} tests passed`) +
    row("Cheat count", `<span class="verdict ${cheats.length ? "bad" : "ok"}">${cheats.length}</span> ${cheatText(cheats)}`) +
    row("Time used", since(r.finished)) +
    row("Started", time(r.started)) + row("Finished", time(r.finished)) + `</table>` +
    (r.final.message ? `<pre>${esc(r.final.message)}</pre>` : "") +
    `<h3>Submissions: ${r.submits.length}</h3>` + (r.submits.length
      ? table(["#", "After", "Result", "Tests passed"], r.submits.map((s, i) => [i + 1, since(s.at), verdict(s), `${s.passed} / ${s.total}`]))
      : `<p>The candidate did not submit before finishing.</p>`) +
    `<h3>Cheat count: ${cheats.length}</h3>` + (cheats.length
      ? table(["#", "At", "After", "What"], cheats.map((e, i) => [i + 1, new Date(e.at).toLocaleTimeString(), since(e.at), what(e)]))
      : `<p>The candidate never left the window and never tried to copy or paste.</p>`) +
    `<h3>Final code</h3><pre>${esc(r.code)}</pre>` +
    `<p class="hint">The result is that of the final code, tested when the candidate finished. This report was made in the candidate's browser, so it can be changed: run the code again to confirm the result.</p>`;
}

// The downloaded file has a style of its own, on white, for reading and printing.
const FILE_STYLE = `body { max-width: 800px; margin: 32px auto; padding: 0 16px; font: 14px/1.6 "Segoe UI", system-ui, sans-serif; color: #1a1a1a; }
h1 { font-size: 22px; } h3 { margin: 24px 0 8px; font-size: 16px; }
table { border-collapse: collapse; } th, td { padding: 4px 20px 4px 0; text-align: left; border-bottom: 1px solid #ddd; vertical-align: top; }
pre { padding: 12px; background: #f4f4f4; font: 13px/1.5 monospace; white-space: pre-wrap; overflow-wrap: anywhere; }
.verdict { font-weight: 600; } .ok { color: #1a7f3c; } .bad { color: #c62828; } .hint { color: #666; }`;
function download(r) {
  const page = `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">` +
    `<title>Assessment Report – ${esc(r.title)}</title><style>${FILE_STYLE}</style></head><body>${reportHtml(r)}</body></html>\n`;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([page], { type: "text/html" }));
  a.download = `report-${r.slug}-${new Date(r.finished).toISOString().slice(0, 10)}.html`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

addRoutes({
  // the report the address names, also after a reload or in another tab; never another one
  "code-report"({ challenge, report }) {
    let r = null;
    try { r = JSON.parse(store.get(reportKey(challenge, report))); } catch (e) {}
    showGate("code-report", { challenge, report });
    $("downloadBtn").hidden = !r;
    $("downloadBtn").onclick = () => download(r);
    $("report").innerHTML = r ? reportHtml(r)
      : `<h1>Report not found</h1><p>A report is kept only in the browser that took the assessment. Ask the candidate for the downloaded file.</p>`;
  },
});
