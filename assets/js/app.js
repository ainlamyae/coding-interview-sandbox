"use strict";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
// The release, read from this script's own address (index.html loads app.js?v=…). Every file the
// page loads later carries it too, so after a release a browser never mixes old and new files.
const VERSION = new URL(document.currentScript.src).searchParams.get("v");
const versioned = (path) => (VERSION ? path + "?v=" + encodeURIComponent(VERSION) : path);
const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
// Images in a statement are written ![alt](data/challenges/images/<file>); only that folder is accepted.
const FIGURE = /!\[([^\]"]*)\]\((data\/challenges\/images\/[\w.-]+)\)\s*/g;
const figure = (m, alt, src) => `<img class="figure" src="${versioned(src)}" alt="${esc(alt)}">`;

let P = null;            // the loaded challenge (data/challenges/<name>.json)
let challengeName = "";
let editor = null;       // CodeMirror instance (or null → textarea fallback)
let results = null;      // last run: { mode, cases, outcomes, verdict, ... }
let selCase = 0;         // selected case in Testcase tab
let selResult = 0;       // selected case in Test Result tab
let activeTab = "cases";
const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};

/* ---------- problem ---------- */
let challengeReady = null;   // resolves when the assessment's challenge is loaded and shown
let preloaded = null;        // the challenge challengeReady is loading for an assessment

async function listChallenges() {
  const res = await fetch(versioned("data/assessment.json"));
  if (!res.ok) throw new Error("data/assessment.json: HTTP " + res.status);
  return res.json();
}
// a challenge's title, as the manifest gives it; made from its slug if the manifest did not load
const prettyName = (slug) => (problemBySlug(slug) || {}).title ||
  slug.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

async function loadProblem(name) {
  if (!/^[A-Za-z0-9_-]+$/.test(name || "")) throw new Error("invalid challenge name");
  challengeName = name;
  const res = await fetch(versioned("data/challenges/" + name + ".json"));
  if (!res.ok) {
    const e = new Error("data/challenges/" + name + ".json: HTTP " + res.status);
    e.notFound = res.status === 404;
    throw e;
  }
  P = await res.json();
  showProblem();
}
// Shows P: description, editor and test cases, starting over from the Testcase tab.
function showProblem() {
  results = null; selCase = 0; selResult = 0;
  $("runBtn").disabled = $("submitBtn").disabled = !!P.stub;
  Board.use(challengeName);
  renderDescription();
  solution = null;   // the editor starts with your own code
  initEditor();
  renderSolutions();
  showTab("cases");
}
// A practice problem with no challenge file: its name and links, an editor, and no tests.
function loadStub(p) {
  challengeName = p.slug;
  P = { stub: true, title: p.title, difficulty: p.difficulty, testcases: [],
        starterCode: "class Solution:\n    pass\n" };
  showProblem();
}
function showLoadError(e) {
  $("problemLinks").innerHTML = "";   // not the links of the problem shown before
  $("desc").innerHTML = `<p class="err">Could not load the challenge: ${esc(e.message)}</p>` +
    `<p class="hint">Opening index.html straight from disk is blocked by the browser. Serve the folder instead, e.g. <code>python -m http.server</code>, or use the github.io URL.</p>`;
}

function renderDescription() {
  // one row: title and difficulty; the link buttons are in the bar above, beside the marker
  let h = `<div class="problem-head"><h1>${esc(P.title)}</h1>`;
  if (P.difficulty) h += `<span class="diff ${esc(P.difficulty)}">${esc(P.difficulty)}</span>`;
  // practice only: the problem's video, NeetCode page and LeetCode page; an assessment shows none
  const p = practiceProblem && practiceProblem.slug === challengeName ? practiceProblem : null;
  $("problemLinks").innerHTML = p ? problemLinks(p) : "";
  h += `</div>`;
  if (P.stub) {
    h += `<p>This problem has no description or test cases here yet. Read it on LeetCode or NeetCode ` +
      `with the links above, then write and keep your solution in the editor.</p>`;
    $("desc").innerHTML = h;
    return;
  }
  h += P.description.map((p) => `<p>${inline(p).replace(FIGURE, figure)}</p>`).join("");
  P.examples.forEach((e, i) => {
    // an example's images are kept in its explanation and shown above its input, as on LeetCode
    const text = e.explanation || "";
    const figures = Array.from(text.matchAll(FIGURE), (m) => figure(...m)).join("");
    const explanation = text.replace(FIGURE, "");
    h += `<h3>Example ${i + 1}:</h3>${figures}<pre>Input: ${esc(e.input)}\nOutput: ${esc(e.output)}` +
         (explanation ? `\nExplanation: ${esc(explanation)}` : "") + `</pre>`;
  });
  h += `<h3>Constraints:</h3><ul>${P.constraints.map((c) => `<li>${inline(c)}</li>`).join("")}</ul>`;
  if (P.followUp) h += `<p style="margin-top:16px"><b>Follow up:</b> ${inline(P.followUp)}</p>`;
  $("desc").innerHTML = h;
}

/* ---------- editor ---------- */
function initEditor() {
  const saved = store.get("code:" + challengeName);
  const start = saved !== null ? saved : P.starterCode;
  const host = $("editorHost");
  // practice opens one problem after another in the same editor
  if (editor) { editor.setValue(start); editor.clearHistory(); return; }
  if ($("fallback")) { $("fallback").value = start; return; }
  if (window.CodeMirror) {
    editor = CodeMirror(host, {
      value: start, mode: "python", theme: "material-darker", lineNumbers: true,
      indentUnit: 4, matchBrackets: true,
      extraKeys: {
        Tab: (cm) => cm.somethingSelected() ? cm.indentSelection("add") : cm.replaceSelection("    ", "end"),
        "Shift-Tab": (cm) => cm.indentSelection("subtract"),
        "Ctrl-Enter": () => run("run"),
        "Cmd-Enter": () => run("run"),
      },
    });
    editor.on("change", () => saveCode(editor.getValue()));
    editor.on("changes", updateIndentGuides);
    updateIndentGuides(editor);
    lockClipboard(editor.getWrapperElement());
  } else {
    host.innerHTML = '<textarea id="fallback" spellcheck="false"></textarea>';
    const ta = $("fallback"); ta.value = start;
    ta.addEventListener("input", () => saveCode(ta.value));
    lockClipboard(ta);
  }
}
/* ---------- indent guides: a thin line at each indent level, like LeetCode ---------- */
// Each line gets the class "ig-N" (N = indent levels of 4 columns); the CSS draws N lines.
// A blank line takes the smaller indent of the nearest non-blank lines above and below,
// so the guides run unbroken through empty lines inside a block.
const IG_MAX = 12;
function updateIndentGuides(cm) {
  const n = cm.lineCount(), tab = cm.getOption("tabSize");
  const indent = new Array(n);           // columns, or -1 for a blank line
  for (let i = 0; i < n; i++) {
    const text = cm.getLine(i);
    if (!text.trim()) { indent[i] = -1; continue; }
    let col = 0;
    for (const ch of text) {
      if (ch === " ") col++;
      else if (ch === "\t") col += tab - (col % tab);
      else break;
    }
    indent[i] = col;
  }
  const levels = indent.map((c) => c > 0 ? Math.ceil(c / 4) : 0);
  for (let i = 0; i < n; i++) {
    if (indent[i] !== -1) continue;
    let up = i - 1, down = i + 1;
    while (up >= 0 && indent[up] === -1) up--;
    while (down < n && indent[down] === -1) down++;
    levels[i] = (up >= 0 && down < n) ? Math.min(levels[up], levels[down]) : 0;
  }
  cm.operation(() => {
    for (let i = 0; i < n; i++) {
      const want = levels[i] ? "ig-" + Math.min(levels[i], IG_MAX) : "";
      const info = cm.lineInfo(i);
      const have = ((info.textClass || "").match(/\big-\d+\b/) || [""])[0];
      if (have === want) continue;
      if (have) cm.removeLineClass(i, "text", have);
      if (want) cm.addLineClass(i, "text", want);
    }
  });
}

/* ---------- the code window blocks copy, cut and paste ---------- */
function lockClipboard(el) {
  // only during an assessment: practice lets you copy and paste, as LeetCode does
  const stop = (e) => { if (!assessing) return; e.preventDefault(); e.stopPropagation(); };
  ["copy", "cut", "paste", "drop", "dragstart", "contextmenu"].forEach((t) => el.addEventListener(t, stop, true));
  el.addEventListener("keydown", (e) => {
    const k = (e.key || "").toLowerCase();
    const mod = e.ctrlKey || e.metaKey;
    // Ctrl/Cmd + C, X, V, and the old Ctrl+Insert, Shift+Insert, Shift+Delete
    if ((mod && (k === "c" || k === "x" || k === "v" || k === "insert")) ||
        (e.shiftKey && (k === "insert" || k === "delete"))) stop(e);
  }, true);
}

const getCode = () => editor ? editor.getValue() : $("fallback").value;
const setCode = (v) => { if (editor) editor.setValue(v); else $("fallback").value = v; };

/* ---------- solutions: a menu in the editor's bar, in practice only ---------- */
// The challenge file's "solutions" can be opened in the editor, to read, change and run. Your own
// code is kept apart: it is not saved over while a solution is open, and "My code" brings it back.
let solution = null;   // the solution in the editor, or null for your own code
let myCode = "";       // your own code, while a solution is open
const saveCode = (v) => { if (!solution) store.set("code:" + challengeName, v); };
// the problem on the page is open in practice, not in an assessment
const practising = () => !!practiceProblem && practiceProblem.slug === challengeName;
const complexity = (s) => [s.time && "Time: " + s.time, s.space && "Space: " + s.space].filter(Boolean).join("\n");
function renderSolutions() {
  closeAi();
  $("aiBtn").hidden = !practising() || !(PRACTICE.ai || []).length;
  const el = $("solutionSelect");
  const list = practising() && P.solutions || [];
  el.hidden = !list.length;
  el.innerHTML = `<option value="">My code</option><optgroup label="Solutions">` + list.map((s, i) =>
    `<option value="${i}">${i + 1}. ${esc(s.name)}${s.note ? ` (${esc(s.note)})` : ""}</option>`).join("") + `</optgroup>`;
  list.forEach((s, i) => { el.options[i + 1].title = complexity(s); });
  el.value = solution ? String(list.indexOf(solution)) : "";
  el.title = solution ? solution.name + "\n" + complexity(solution) : "Show a solution in the editor; your own code is kept";
}
function openSolution(next) {
  if (next === solution) return;
  if (!solution) myCode = getCode();
  solution = next;   // before setCode, so a solution is never saved as your code
  setCode(next ? next.code : myCode);
  if (editor) { editor.clearHistory(); editor.scrollTo(0, 0); }
  disarmReset();
  renderSolutions();
}
$("solutionSelect").onchange = (e) => openSolution(e.target.value === "" ? null : P.solutions[+e.target.value]);

/* ---------- Ask AI: a menu of AI sites, in practice only ---------- */
// Each entry of the manifest's "ai" is a link to that site with the question in its address, so no
// API key is needed. The question is also copied, for the sites that take none from an address,
// for a question too long for one, and for a site that drops it, e.g. while signing in.
const ASK_MAX = 8000;   // longest address to send; servers refuse much longer ones
function aiQuestion() {
  const plain = (s) => s.replace(FIGURE, (m, alt) => (alt ? `[Image: ${alt}] ` : "")).replace(/\*\*([^*]+)\*\*/g, "$1");
  const code = getCode().trim(), number = practiceProblem.id ? ` (LeetCode ${practiceProblem.id})` : "";
  const parts = [`Problem: ${P.title}${number}, ${P.difficulty}`];
  if (!P.stub) {
    parts.push(P.description.map(plain).join("\n\n"));
    P.examples.forEach((e, i) => parts.push(`Example ${i + 1}:\nInput: ${e.input}\nOutput: ${e.output}`));
    parts.push("Constraints:\n" + P.constraints.map((c) => "- " + plain(c)).join("\n"));
  }
  const block = "```python\n" + code + "\n```";
  if (solution) parts.push(`A Python solution (${solution.name}):\n${block}`,
    "Explain step by step how this solution works, why it is correct, and its time and space complexity.");
  else if (!code || code === P.starterCode.trim()) parts.push(`Starter code:\n${block}`,
    "I have not started yet. Explain the problem and guide me to an approach with hints, without giving the full solution at first.");
  else parts.push(`My Python solution:\n${block}`,
    "Review my solution. Is it correct? Point out any bugs or missed edge cases, give its time and space complexity, and suggest how to improve it.");
  return parts.join("\n\n");
}
// Copies at once, before the new tab takes the focus, which navigator.clipboard would need to keep.
function copyText(text) {
  const ta = document.createElement("textarea"), focused = document.activeElement;
  ta.value = text;
  ta.style.cssText = "position:fixed;top:0;opacity:0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) {}
  ta.remove();
  if (focused) focused.focus({ preventScroll: true });
  return ok;
}
function openAi() {
  const menu = $("aiMenu"), question = aiQuestion();
  menu.innerHTML = PRACTICE.ai.map((a) => {
    const full = a.ask ? a.ask.replace("{prompt}", encodeURIComponent(question)) : "";
    const filled = full && full.length <= ASK_MAX;
    return `<a href="${esc(filled ? full : a.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(a.title)}</span>` +
      (filled ? "" : `<span class="hint">paste</span>`) + `</a>`;
  }).join("");
  menu.querySelectorAll("a").forEach((a) => {
    const copy = () => { copyText(question); setTimeout(closeAi); };
    a.addEventListener("click", copy);
    a.addEventListener("auxclick", (e) => { if (e.button === 1) copy(); });
  });
  menu.hidden = false;
  $("aiBtn").setAttribute("aria-expanded", "true");
  const r = $("aiBtn").getBoundingClientRect();
  menu.style.top = r.bottom + 6 + "px";
  menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + "px";
  menu.querySelector("a").focus();
}
function closeAi() {
  $("aiMenu").hidden = true;
  $("aiBtn").setAttribute("aria-expanded", "false");
}
$("aiBtn").onclick = () => ($("aiMenu").hidden ? openAi() : closeAi());
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#aiMenu, #aiBtn")) closeAi(); });
$("aiMenu").addEventListener("keydown", (e) => { if (e.key === "Escape") { closeAi(); $("aiBtn").focus(); } });
window.addEventListener("resize", closeAi);

// Reset asks for a second click on the button itself. A browser confirm() box would
// make the browser leave full-screen mode.
let resetTimer = null;
function disarmReset() { clearTimeout(resetTimer); resetTimer = null; $("resetBtn").textContent = "Reset"; }
$("resetBtn").onclick = () => {
  const btn = $("resetBtn");
  if (resetTimer) {
    disarmReset();
    setCode(solution ? solution.code : P.starterCode);
    return;
  }
  btn.textContent = "Click again to reset";
  resetTimer = setTimeout(disarmReset, 3000);
};

/* ---------- python worker ---------- */
let worker = null, readyPromise = null, onMsg = null;
const harnessText = fetch(versioned("assets/python/harness.py")).then((r) => { if (!r.ok) throw new Error("harness.py: HTTP " + r.status); return r.text(); });
function startWorker() {
  if (worker) worker.terminate();
  $("pyStatus").textContent = "Loading Python…";
  worker = new Worker(versioned("assets/js/pyodide-worker.js"));
  const w = worker;
  readyPromise = new Promise((resolve, reject) => {
    w.onmessage = (ev) => {
      if (ev.data.type === "ready") { $("pyStatus").textContent = "Python 3 ready"; resolve(); }
      else if (ev.data.type === "fatal") { $("pyStatus").textContent = "Python failed to load"; reject(new Error(ev.data.message)); }
      else if (onMsg) onMsg(ev.data);
    };
    w.onerror = (e) => { $("pyStatus").textContent = "Python failed to load"; reject(new Error(e.message || "worker error")); };
    harnessText.then((harness) => w.postMessage({ type: "init", harness }), reject);
  });
  readyPromise.catch(() => {});
}

/* Runs `cases` ({ args, expected }); the harness checks each answer as the challenge says.
   Resolves { compileError?, outcomes[], tle? } */
async function execute(cases) {
  await readyPromise;
  const w = worker, limit = P.timeLimitMs || 5000;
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
    const spec = { function: P.function };
    for (const k of ["types", "inPlace", "design", "compare", "checker", "driver"]) if (P[k] !== undefined) spec[k] = P[k];
    w.postMessage({ type: "run", code: getCode(), spec, cases });
  });
}

/* ---------- run / submit ---------- */

async function run(mode) {
  if (!P || P.stub || busy) return;
  // Run/Submit is a user gesture: use it to stay in (or get back to) full screen
  if (assessing && wasFullscreen) enterFullscreen();
  const cases = P.testcases.filter((t) => mode === "submit" || !t.hidden);
  setBusy(true);
  showTab("result");
  $("bottom").innerHTML = '<p class="hint">Running…</p>';
  let r;
  try { r = await execute(cases.map((c) => ({ args: c.args, expected: c.expected }))); }
  catch (e) { r = { compileError: "Could not start Python: " + e.message, outcomes: [] }; startWorker(); }

  const out = { mode, cases, outcomes: [], status: "Accepted", failIdx: -1, ms: 0 };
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
  results = out;
  selResult = out.failIdx >= 0 ? out.failIdx : 0;
  setBusy(false);
  renderBottom();
}
// Busy state is a class, not the disabled attribute: disabling the button that was just
// clicked takes focus away from it, which can make the browser leave full screen.
let busy = false;
function setBusy(b) { busy = b; $("runBtn").classList.toggle("busy", b); $("submitBtn").classList.toggle("busy", b); }
$("runBtn").onclick = () => run("run");
$("submitBtn").onclick = () => run("submit");

/* ---------- bottom panel ---------- */
function showTab(t) {
  activeTab = t;
  document.querySelectorAll("#resultPane .tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
  renderBottom();
}
document.querySelectorAll("#resultPane .tab").forEach((b) => b.onclick = () => showTab(b.dataset.tab));

function fmtArg(v) {
  const s = JSON.stringify(v);
  return s.length > 600 ? s.slice(0, 600) + " … (" + s.length + " chars)" : s;
}
function fmtInput(args) { return P.params.map((n, i) => `${n} =\n${fmtArg(args[i])}`).join("\n"); }
function inputBlocks(args) {
  return P.params.map((n, i) => `<div class="label">${esc(n)} =</div><div class="box">${esc(fmtArg(args[i]))}</div>`).join("");
}

function renderBottom() {
  if (!P) return;
  const el = $("bottom");
  if (P.stub) { el.innerHTML = '<p class="hint">No test cases for this problem yet.</p>'; return; }
  if (activeTab === "cases") {
    const vis = P.testcases.filter((t) => !t.hidden);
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
    if (o.state === "tle") h += `<div class="label">Output</div><div class="box err">Time Limit Exceeded (over ${(P.timeLimitMs || 5000) / 1000} s)</div>`;
    else if (o.state === "skipped") h += `<div class="label">Output</div><div class="box hint">Not run</div>`;
    else if (o.state === "error") h += `<div class="label">Error</div><div class="box err">${esc(o.error)}</div>`;
    else h += `<div class="label">Output</div><div class="box ${o.state === "pass" ? "" : "err"}">${esc(fmtArg(o.result))}</div>`;
    h += `<div class="label">Expected</div><div class="box">${esc(fmtArg(c.expected))}</div>`;
    if (o.stdout) h += `<div class="label">Stdout</div><div class="box">${esc(o.stdout)}</div>`;
  }
  el.innerHTML = h;
  el.querySelectorAll(".chip").forEach((c) => c.onclick = () => { selResult = +c.dataset.i; renderBottom(); });
}

/* ---------- resizable panes ---------- */
function drag(handle, onMove) {
  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.classList.add("drag");
    const move = (ev) => onMove(ev);
    const up = () => { handle.classList.remove("drag"); handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); if (editor) editor.refresh(); };
    handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", up);
  });
}
drag($("gv"), (e) => {
  const r = $("main").getBoundingClientRect();
  $("left").style.width = Math.max(240, Math.min(r.width - 340, e.clientX - r.left - 8)) + "px";
});
drag($("gh"), (e) => {
  const r = $("right").getBoundingClientRect();
  $("editorPane").style.height = Math.max(120, Math.min(r.height - 120, e.clientY - r.top)) + "px";
});

/* ---------- the problem text cannot be selected, copied or dragged ---------- */
["copy", "cut", "contextmenu", "dragstart", "selectstart"].forEach((t) =>
  $("left").addEventListener(t, (e) => e.preventDefault()));

/* ---------- leaving the window: counted and shown next to the Python status ---------- */
// The page cannot see another screen, but it knows when this window stops being the active one
// (a click on another window or screen, another tab, minimizing). Each time is counted and kept.
function startFocusWatch(start) {
  const key = "away:" + challengeName;
  let log = [];
  try { log = JSON.parse(store.get(key) || "[]").filter((e) => e.at >= start); } catch (e) {}
  const note = $("awayNote");
  let leftAt = 0;
  const fmt = (s) => s < 60 ? s + " s" : Math.floor(s / 60) + " min " + String(s % 60).padStart(2, "0") + " s";
  const show = () => {
    if (!log.length) return;
    const total = log.reduce((a, e) => a + e.seconds, 0);
    note.textContent = "Left window: " + log.length + (log.length === 1 ? " time, " : " times, ") + fmt(total) + " away in total";
    note.title = log.slice(-10).map((e) => new Date(e.at).toLocaleTimeString() + " (" + e.seconds + " s)").join("\n");
    note.hidden = false;
  };
  const leave = () => { if (!leftAt) leftAt = Date.now(); };
  const back = () => {
    if (!leftAt) return;
    const seconds = Math.max(1, Math.round((Date.now() - leftAt) / 1000));
    log.push({ at: leftAt, seconds });
    leftAt = 0;
    store.set(key, JSON.stringify(log));
    show();
  };
  window.addEventListener("blur", leave);
  window.addEventListener("focus", back);
  document.addEventListener("visibilitychange", () => (document.hidden ? leave() : back()));
  show();
}

/* ---------- timer: counts up from when the page opens; survives a reload ---------- */
// One clock for the page; each problem keeps its own start time under `key`, so a practice
// problem ("practice-start:<slug>") never shares a clock with an assessment ("start:<name>").
let timerStart = 0, timerTick = null;
function startTimer(key) {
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

/* ---------- rules gate: confirm, [wheel], then full screen and the coding page ---------- */
// Safari older than 16.4 only has the webkit-prefixed API, and iPhone Safari has none
const isFullscreen = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
// Returns a promise that resolves true if the page is (or becomes) full screen.
function enterFullscreen() {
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

/* ---------- keep the assessment in full screen ---------- */
// Safari on macOS can leave full screen while the page is in use (e.g. on Run or Submit).
// When that happens, ask again at once, silently, while the click still counts as a user gesture.
let assessing = false;       // set once the rules are confirmed
let wasFullscreen = false;   // full screen was entered at least once (iPhone Safari never does)
function onFullscreenChange() {
  if (isFullscreen()) { wasFullscreen = true; return; }
  if (!assessing || !wasFullscreen) return;
  enterFullscreen();
}
document.addEventListener("fullscreenchange", onFullscreenChange);
document.addEventListener("webkitfullscreenchange", onFullscreenChange);

/* ---------- assessment: the wheel and the agreement ---------- */
// The wheel's pick is kept for this tab, so neither Back nor a reload re-rolls the challenge;
// a new tab spins again.
const session = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
};
const keptPick = () => session.get("assessment-pick");

// Loads an assessment's challenge behind the rules, once.
function preload(name) {
  if (preloaded === name) return;
  preloaded = name;
  challengeReady = loadProblem(name);
  challengeReady.catch(() => {});
}

/* Step 3, the wheel: a page of its own. It spins once per tab; after that, and whenever the page
   is reached again with Back, Forward or a reload, it shows the wheel at rest on the pick.
   "Begin" opens the coding page. That click is on this page, which browsers need for two things:
   full screen, and keeping the page in the history (Chrome's Back skips pages nobody clicked on). */
async function pickWithWheel() {
  const names = await listChallenges();
  const buf = new Uint32Array(1); crypto.getRandomValues(buf);
  const target = buf[0] % names.length;
  pushAddress(href("code-selection"));
  showGate("code-selection");
  $("beginBtn").disabled = true;
  $("wheelResult").textContent = "";
  await spinWheel($("wheel"), names.map(prettyName), target, 4200);
  session.set("assessment-pick", names[target]);
  replaceAddress(href("code-selection", { challenge: names[target] }));
  wheelStopped(names[target]);
}
function wheelStopped(name) {
  $("wheelResult").textContent = prettyName(name);
  $("beginBtn").disabled = false;
  $("beginBtn").focus();
  preload(name);
}
// The wheel page again, for the pick this tab already made: at rest, without spinning.
async function showWheelAt(name) {
  let names = [];
  try { names = await listChallenges(); } catch (e) {}
  const target = names.indexOf(name);
  if (target < 0) return go(href("code-rules", { challenge: name }), true);
  showGate("code-selection", { challenge: name });
  await spinWheel($("wheel"), names.map(prettyName), target, 1);
  wheelStopped(name);
}

// The coding page, in full screen. Called from a click, so full screen is allowed.
async function beginAssessment() {
  assessing = true;   // from here, Back and Forward reload the page (see the popstate listener)
  practiceProblem = null;   // practice may have run in this tab first
  // ← Back opens the page before: the wheel, or the rules for a challenge named in the link
  const up = preloaded === keptPick() ? href("code-selection", { challenge: preloaded }) : href("code-rules", { challenge: preloaded });
  $("problemBack").hidden = false;
  $("problemBack").setAttribute("href", up);
  enterFullscreen();
  for (const k in PAGES) $(PAGES[k].box).hidden = true;
  try { await challengeReady; } catch (e) { showLoadError(e); }
  $("gate").remove();
  pushAddress(href("code-assessment", { challenge: preloaded }));
  // practice may have left this same problem open with a solution in the editor: back to the own code
  if (P) { openSolution(null); renderSolutions(); renderDescription(); document.title = P.title + " – Code Assessment – " + TITLE; startFocusWatch(startTimer("start:" + challengeName)); }
  if (editor) { editor.refresh(); editor.focus(); }
}

$("confirmBtn").onclick = async () => {
  $("confirmBtn").disabled = true;
  assessing = true;   // full screen waits for the coding page: "Begin", or below for a named challenge
  const named = readAddress().challenge;
  // a challenge the interviewer put in the link: no wheel
  if (named && named !== keptPick()) { preload(named); return beginAssessment(); }
  try {
    if (named) { pushAddress(href("code-selection", { challenge: named })); await showWheelAt(named); }   // this tab's pick
    else await pickWithWheel();
  } catch (e) { challengeReady = Promise.reject(e); beginAssessment(); }
};
$("beginBtn").onclick = () => { $("beginBtn").disabled = true; beginAssessment(); };

/* ======================================================================
   Pages and their addresses
   ======================================================================
   Both modes take four steps, and every step has an address of its own:

     code assessment  ?page=mode  ->  ?page=code-rules     ->  ?page=code-selection                ->  ?page=code-assessment&challenge=<id>
     code practice    ?page=mode  ->  ?page=code-practice  ->  ?page=code-category&category=<slug>  ->  ?page=code-problem&problem=<id>

   Every page of a mode starts with the mode's name, so another mode can add its own pages.

   Each step is a new history entry, so the browser's Back and Forward, the ← Back at the top left
   of every page, a reload, and a copied address all land on the same screen. render() is the one
   place that turns the address into a screen. An address it cannot show as it is, it rewrites in
   place to the nearest one it can: an unknown page opens the dial, an unknown category or problem
   the roadmap.

   An assessment cannot be resumed from an address alone, because full screen needs a click:
   ?page=code-selection&challenge=… shows the wheel at rest on this tab's pick, with "Begin"; any
   other selection or assessment address opens the rules, keeping the challenge. Back or Forward during an
   assessment reloads the page at that address. */

const TITLE = "Coding Interview Sandbox";
const HOME_TITLE = document.title;
// page -> its screen in the gate, its title, and the page its ← Back opens
const PAGES = {
  mode:     { box: "modeBox",     title: () => HOME_TITLE },
  "code-rules":     { box: "rules",       title: () => "Code Assessment Rules – " + TITLE,     up: () => href("mode") },
  "code-selection": { box: "wheelBox",    title: () => "Challenge Selection – " + TITLE,       up: () => href("code-rules") },
  "code-practice":  { box: "practiceBox", title: () => "Roadmap – Code Practice – " + TITLE,   up: () => href("mode") },
  "code-category":  { box: "categoryBox", title: (c) => c + " – Code Practice – " + TITLE,     up: () => href("code-practice") },
};

// An assessment's challenge is named in addresses by its id (the LeetCode number), as a practice
// problem is; inside the page it stays its name, the file name the wheel and the loader use.
// A name the manifest does not know is kept as it is.
const challengeToKey = (name) => { const p = name && problemBySlug(name); return p ? problemKey(p) : name; };
const keyToChallenge = (key) => { const p = key && problemByKey(key); return p ? p.slug : key; };
function href(page, params = {}) {
  const q = new URLSearchParams({ page });
  for (const k of ["category", "problem"]) if (params[k]) q.set(k, params[k]);
  if (params.challenge) q.set("challenge", challengeToKey(params.challenge));
  return "?" + q.toString();
}
function readAddress() {
  const q = new URLSearchParams(location.search);
  return { page: q.get("page"), category: q.get("category"), problem: q.get("problem"), challenge: keyToChallenge(q.get("challenge")) };
}
// A new history entry remembers the address it was opened from, for ← Back.
function pushAddress(url) {
  if (url !== location.search) history.pushState({ prev: location.search }, "", url + location.hash);
}
function replaceAddress(url) {
  if (url !== location.search) history.replaceState(history.state, "", url + location.hash);
}
// Opens an address as a new history entry (or in place of this one) and shows it.
function go(url, replace) {
  if (replace) replaceAddress(url); else pushAddress(url);
  render();
}
// ← Back: the browser's Back when this page was opened from `parent`, so both Backs leave the
// same history; after an address was opened directly, it opens `parent` as a new entry.
// During an assessment the pages before it are gone, so the page is loaded again at `parent`.
function backTo(parent) {
  if (!parent) parent = href("mode");   // a link with no address yet opens the start page
  if (history.state && history.state.prev === parent) history.back();   // during an assessment, popstate reloads
  else if (assessing) location.assign(parent);
  else go(parent);
}
// A plain left click on a link opens it here; Ctrl, Cmd, Shift or the middle button open it as
// the browser would, in a new tab or window.
const plainClick = (e) => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
document.addEventListener("click", (e) => {
  const a = e.target.closest && e.target.closest("a[data-nav]");
  if (!a || e.defaultPrevented || !plainClick(e)) return;
  e.preventDefault();
  go(a.getAttribute("href"));
});

// Every page's ← Back: a link to the page before, so it can also open in a new tab.
document.querySelectorAll(".gatebox .back").forEach((a) => a.addEventListener("click", (e) => {
  if (!plainClick(e)) return;
  e.preventDefault();
  backTo(a.getAttribute("href"));
}));

// Shows one screen of the gate, with its address, title and ← Back, and moves the focus to its title.
// The canonical address (and og:url): a practice page's own address, as sitemap.xml lists it;
// every other page, the mode dial and the assessment's steps, the site's home. A challenge in
// the assessment pool is also a practice problem, but its page is never indexed (noindex).
const SITE = document.querySelector('link[rel="canonical"]').href;
const ROBOTS = document.querySelector('meta[name="robots"]').content;
function setCanonical(indexed, hidden) {
  const url = indexed && !hidden ? SITE + location.search : SITE;
  document.querySelector('link[rel="canonical"]').href = url;
  document.querySelector('meta[property="og:url"]').content = url;
  document.querySelector('meta[name="robots"]').content = hidden ? "noindex, follow" : ROBOTS;
}

let shownPage = null;
function showGate(page, params, titleArg) {
  Board.close();
  replaceAddress(href(page, params));
  const box = $(PAGES[page].box);
  $("gate").hidden = false;
  for (const k in PAGES) $(PAGES[k].box).hidden = k !== page;
  document.title = PAGES[page].title(titleArg);
  setCanonical(page === "code-practice" || page === "code-category");
  const back = box.querySelector(".back");
  if (back) back.setAttribute("href", PAGES[page].up());
  if (shownPage !== null && shownPage !== page + location.search) {
    const h = box.querySelector("h2");
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  }
  shownPage = page + location.search;
}

function render() {
  const a = readAddress();
  switch (a.page) {
    case "mode":
      return showGate("mode");
    case "code-rules": {
      // the address names a challenge only when the link did; otherwise "I agree" spins the wheel
      if (a.challenge) preload(a.challenge);
      return showGate("code-rules", { challenge: a.challenge });
    }
    case "code-selection":   // the wheel at rest on this tab's pick; otherwise the rules come first
      if (a.challenge && a.challenge === keptPick()) return showWheelAt(a.challenge);
      return go(href("code-rules", { challenge: a.challenge }), true);
    case "code-assessment": {
      // An assessment's coding page needs a click (full screen). Reached by Forward or a reload,
      // it steps back to the wheel page before it, where "Begin" continues; otherwise the rules.
      const wheel = href("code-selection", { challenge: a.challenge });
      if (a.challenge && a.challenge === keptPick() && history.state && history.state.prev === wheel) return history.back();
      return go(href("code-rules", { challenge: a.challenge }), true);
    }
    case "code-practice":
      return showGate("code-practice");
    case "code-category": {
      const c = categoryBySlug(a.category);
      return c ? showCategory(c) : go(href("code-practice"), true);
    }
    case "code-problem": {
      const p = problemByKey(a.problem);
      return p ? showPracticeProblem(p) : go(href("code-practice"), true);
    }
    default:
      return go(href("mode"), true);
  }
}
// Back or Forward during an assessment reloads the page at that address, so full screen and the
// timer end cleanly; render() then opens what the address names.
window.addEventListener("popstate", () => { if (assessing) location.reload(); else render(); });

/* ---------- step 1: a rotary selector (Off, Code Assessment, Code Practice) ---------- */
const modeLabels = [...document.querySelectorAll(".dial-label")];
const dial = initDial($("knob"), modeLabels, [-60, 0, 60], (i) => {
  $("modeBtn").disabled = i === 0;   // Off chooses nothing
});
function chooseMode() {
  if (dial.value === 1) go(href("code-rules"));
  else if (dial.value === 2) go(href("code-practice"));
}
$("modeBtn").onclick = chooseMode;
$("knob").addEventListener("keydown", (e) => { if (e.key === "Enter") chooseMode(); });

/* ---------- practice: roadmap -> problem list -> coding, with no progress kept ---------- */
// Everything shown here comes from data/manifest.json and data/categories.json (see roadmap.js).

// a link's url for a problem: {field} replaced by that field, or null when the problem has none
const linkUrl = (l, p) => {
  let missing = false;
  const url = l.url.replace(/\{(\w+)\}/g, (_, k) => (p[k] != null ? encodeURIComponent(p[k]) : ((missing = true), "")));
  return missing ? null : url;
};
// a problem's link buttons, as the manifest's "links" lists them
const problemLinks = (p) => PRACTICE.links.map((l) => [l, linkUrl(l, p)]).filter(([, url]) => url).map(([l, url]) =>
  `<a class="row-link" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(l.title)}" aria-label="${esc(l.title)}">${esc(l.icon)}</a>`).join("");

// "22 problems · Easy 3 · Medium 18 · Hard 1", in the manifest's order of difficulties
const countBy = (list) => list.length + " problems · " + PRACTICE.difficulties
  .map((d) => d + " " + list.filter((p) => p.difficulty === d).length).join(" · ");

function drawPractice() {
  drawRoadmap($("roadmap"), (c) => href("code-category", { category: c.slug }));
}

let shownCategory = null;
function showCategory(c) {
  showGate("code-category", { category: c.slug }, c.name);
  if (shownCategory === c) return;   // coming back to it keeps its scroll position
  shownCategory = c;
  const list = problemsIn(c);
  $("categoryTitle").textContent = c.name;
  $("categorySummary").textContent = countBy(list);
  // the ledger's columns, less its progress: #, Problem, Difficulty, Duration and the links
  const table = $("problemList");
  table.innerHTML = `<thead><tr><th></th><th>Problem</th><th>Difficulty</th><th>Duration</th><th></th></tr></thead><tbody>` +
    list.map((p, i) =>
      `<tr><td class="hint">${i + 1}</td>` +
      `<td><a class="row-name" data-nav href="${href("code-problem", { problem: problemKey(p) })}">${esc(p.title)}</a></td>` +
      `<td class="diff ${esc(p.difficulty)}">${esc(p.difficulty)}</td><td>${p.minutes ? p.minutes + " min" : ""}</td>` +
      `<td><span class="links">${problemLinks(p)}</span></td></tr>`).join("") + `</tbody>`;
  // a click anywhere else on a row opens the problem, as its name does
  table.querySelectorAll("tbody tr").forEach((tr) => tr.addEventListener("click", (e) => {
    if (e.target.closest("a") || !plainClick(e)) return;
    go(tr.querySelector(".row-name").getAttribute("href"));
  }));
  table.closest(".problem-list").scrollTop = 0;
}

let practiceProblem = null;
async function showPracticeProblem(p) {
  replaceAddress(href("code-problem", { problem: problemKey(p) }));
  document.title = p.title + " – Code Practice – " + TITLE;
  setCanonical(true);
  listChallenges().then((pool) => { if (practiceProblem === p && pool.includes(p.slug)) setCanonical(true, true); }, () => {});
  $("gate").hidden = true;
  const up = categoryOf(p) ? href("code-category", { category: categoryOf(p).slug }) : href("code-practice");
  $("problemBack").hidden = false;
  $("problemBack").setAttribute("href", up);
  shownPage = "code-problem" + location.search;
  // the count-up timer, per problem; it keeps running across Back, Forward and reloads
  startTimer("practice-start:" + p.slug);
  if (practiceProblem === p) return;   // Back then Forward to the same problem keeps its results
  practiceProblem = p;
  preloaded = null;
  // data/challenges/<slug>.json; a problem without one yet shows its name and links only
  try { await loadProblem(p.slug); }
  catch (e) { if (practiceProblem !== p) return; if (e.notFound) loadStub(p); else showLoadError(e); }
  if (practiceProblem !== p) return;   // another problem was opened meanwhile
  if (editor) { editor.refresh(); editor.focus(); }
}
$("problemBack").addEventListener("click", (e) => {
  if (!plainClick(e)) return;
  e.preventDefault();
  backTo($("problemBack").getAttribute("href"));
});

/* ---------- start ---------- */
// The manifest comes first, so an address naming a category or problem can be shown. If it does
// not load, the dial and the assessment still work, and practice has no categories.
startWorker();
loadPractice().catch((e) => console.error(e)).then(() => { drawPractice(); render(); });
listChallenges().catch(() => {});   // warm the cache for the wheel
