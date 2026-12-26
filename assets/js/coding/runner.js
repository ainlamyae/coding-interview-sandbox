/* Runs the code: the Python worker, Run and Submit. */
import { keepFullscreen } from "../core/fullscreen.js";
import { state } from "../core/state.js";
import { $, versioned } from "../core/utils.js";
import { getCode } from "./editor.js";
import { showPane } from "./panes.js";
import { showResults, showTab } from "./results.js";

/* ---------- python worker ---------- */
let worker = null, readyPromise = null, onMsg = null;
const harnessText = fetch(versioned("assets/python/harness.py")).then((r) => { if (!r.ok) throw new Error("harness.py: HTTP " + r.status); return r.text(); });
export function startWorker() {
  if (worker) worker.terminate();
  $("pyStatus").textContent = "Loading Python…";
  worker = new Worker(versioned("assets/js/workers/pyodide-worker.js"));
  const w = worker;
  readyPromise = new Promise((resolve, reject) => {
    w.onmessage = (ev) => {
      if (ev.data.type === "ready") { $("pyStatus").textContent = ""; resolve(); }   // only loading and failure are shown
      else if (ev.data.type === "fatal") { $("pyStatus").textContent = "Python failed to load"; reject(new Error(ev.data.message)); }
      else if (onMsg) onMsg(ev.data);
    };
    w.onerror = (e) => { $("pyStatus").textContent = "Python failed to load"; reject(new Error(e.message || "worker error")); };
    harnessText.then((harness) => w.postMessage({ type: "init", harness }), reject);
  });
  readyPromise.catch(() => {});
}

/* Runs `code` on `cases` ({ args, expected }); the harness checks each answer as the challenge says.
   Resolves { compileError?, outcomes[], tle? } */
async function execute(code, cases) {
  await readyPromise;
  const w = worker, limit = state.problem.timeLimitMs || 5000;
  return new Promise((resolve) => {
    const outcomes = [];
    let timer = null;
    const arm = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        onMsg = null;
        startWorker();               // kill the stuck run, get a fresh interpreter
        resolve({ outcomes, tle: outcomes.length });
      }, limit);
    };
    onMsg = (m) => {
      if (m.type === "case") { outcomes[m.i] = { ...m.r, ms: m.ms }; arm(); }
      else if (m.type === "done") { clearTimeout(timer); onMsg = null; resolve({ outcomes }); }
      else if (m.type === "compile_error") { clearTimeout(timer); onMsg = null; resolve({ compileError: m.message, outcomes }); }
      else if (m.type === "fatal") { clearTimeout(timer); onMsg = null; resolve({ compileError: m.message, outcomes }); }
    };
    arm();
    const spec = { function: state.problem.function };
    for (const k of ["types", "inPlace", "design", "compare", "checker", "driver"]) if (state.problem[k] !== undefined) spec[k] = state.problem[k];
    w.postMessage({ type: "run", code, spec, cases });
  });
}

/* ---------- run / submit ---------- */
// Called with the outcome of every Submit; an assessment keeps them for its report.
let submitListener = null;
export function onSubmit(listener) { submitListener = listener; }

// Resolves to the outcome, or nothing when it did not run.
export async function run(mode) {
  if (!state.problem || state.problem.stub || busy) return;
  keepFullscreen();   // Run/Submit is a user gesture
  const cases = state.problem.testcases.filter((t) => mode === "submit" || !t.hidden);
  const code = getCode();   // as it is now, even if it is edited during the run
  setBusy(true);
  showTab("result");
  showPane("result");
  $("bottom").innerHTML = '<p class="hint">Running…</p>';
  let r;
  try { r = await execute(code, cases.map((c) => ({ args: c.args, expected: c.expected }))); }
  catch (e) { r = { compileError: "Could not start Python: " + e.message, outcomes: [] }; startWorker(); }

  const out = { mode, code, cases, outcomes: [], status: "Accepted", failIdx: -1, ms: 0 };
  if (r.compileError) { out.status = "Compile Error"; out.message = r.compileError; }
  else {
    cases.forEach((c, i) => {
      const o = r.outcomes[i];
      if (!o) { out.outcomes[i] = { state: i === r.tle ? "tle" : "skipped" }; return; }
      out.ms += o.ms;
      if (!o.ok) out.outcomes[i] = { state: "error", error: o.error, stdout: o.stdout };
      else out.outcomes[i] = { state: o.pass ? "pass" : "wrong", result: o.result, stdout: o.stdout };
    });
    const bad = out.outcomes.findIndex((o) => o.state !== "pass" && o.state !== "skipped");
    if (bad >= 0) {
      out.failIdx = bad;
      out.status = { wrong: "Wrong Answer", error: "Runtime Error", tle: "Time Limit Exceeded" }[out.outcomes[bad].state];
    }
  }
  setBusy(false);
  showResults(out);
  if (mode === "submit" && submitListener) submitListener(out);
  return out;
}
// Busy state is a class, not the disabled attribute: disabling the button that was just
// clicked takes focus away from it, which can make the browser leave full screen.
let busy = false;
function setBusy(b) { busy = b; $("runBtn").classList.toggle("busy", b); $("submitBtn").classList.toggle("busy", b); }
$("runBtn").onclick = () => run("run");
$("submitBtn").onclick = () => run("submit");
