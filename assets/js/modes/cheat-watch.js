/* The cheat count of an assessment: every time the candidate leaves the window, and every try to
   copy, cut or paste anywhere on the page. Copy and paste are blocked as well as counted. The count
   is shown in the editor's bar and, with the time of each, in the report. What was copied or
   pasted is not kept, as it could be private. */
import { state } from "../core/state.js";
import { $, duration, store } from "../core/utils.js";

let started = 0;   // when the assessment's timer began; 0 before its coding page opens
const key = () => "cheats:" + state.challengeName;

// Since `start`: [{ at, kind, seconds? }]; kind is "left" (with the seconds away), "copy", "cut" or "paste".
export function cheatLog(start) {
  try { return JSON.parse(store.get(key()) || "[]").filter((e) => e.at >= start); } catch (e) { return []; }
}
const times = (n) => n + (n === 1 ? " time" : " times");
// "left the window 2 times (1 min 05 s), copy 1 time, paste 3 times"
export function cheatText(log) {
  const left = log.filter((e) => e.kind === "left");
  const parts = left.length ? [`left the window ${times(left.length)} (${duration(left.reduce((n, e) => n + e.seconds, 0))})`] : [];
  for (const kind of ["copy", "cut", "paste"]) {
    const n = log.filter((e) => e.kind === kind).length;
    if (n) parts.push(kind + " " + times(n));
  }
  return parts.join(", ");
}

function show() {
  const log = cheatLog(started), note = $("awayNote");
  note.hidden = !log.length;
  note.textContent = "Cheat count: " + log.length;
  note.title = cheatText(log);
}
function record(entry) {
  store.set(key(), JSON.stringify([...cheatLog(started), entry]));
  show();
}
// Called when the coding page of an assessment opens; `start` is when its timer began.
export function startCheatWatch(start) {
  started = start;
  show();
}

/* ---------- leaving the window ---------- */
// The page cannot see another screen, but it knows when this window stops being the active one
// (a click on another window or screen, another tab, minimizing).
let leftAt = 0;
function leave() { if (started && !leftAt) leftAt = Date.now(); }
function back() {
  if (!leftAt) return;
  record({ at: leftAt, kind: "left", seconds: Math.max(1, Math.round((Date.now() - leftAt) / 1000)) });
  leftAt = 0;
}
window.addEventListener("blur", leave);
window.addEventListener("focus", back);
document.addEventListener("visibilitychange", () => (document.hidden ? leave() : back()));

/* ---------- copy, cut and paste ---------- */
// Practice lets you copy and paste, as LeetCode does. Listening on the document before anything
// else sees the event covers the code, the problem, the results, and the browser's own menus.
let last = { kind: "", at: 0 };
function block(e, kind) {
  if (!state.assessing) return;
  e.preventDefault();
  e.stopPropagation();
  if (!kind || !started || e.repeat) return;
  const at = Date.now();
  // some browsers send the shortcut's own event as well: still one try
  if (kind !== last.kind || at - last.at > 300) record({ at, kind });
  last = { kind, at };
}
const EVENTS = { copy: "copy", cut: "cut", paste: "paste", drop: "paste", dragstart: null, contextmenu: null };
for (const type in EVENTS) document.addEventListener(type, (e) => block(e, EVENTS[type]), true);

const MAC = /Mac|iPhone|iPad/.test(navigator.platform);
document.addEventListener("keydown", (e) => {
  const k = (e.key || "").toLowerCase(), mod = MAC ? e.metaKey : e.ctrlKey && !e.altKey;
  // Ctrl/Cmd + C, X, V, and the old Ctrl+Insert, Shift+Insert, Shift+Delete.
  // Ctrl+Shift+C is not a copy (it opens the browser's tools); Ctrl+Shift+V is a paste.
  if (mod && k === "v") block(e, "paste");
  else if (mod && !e.shiftKey && k === "c") block(e, "copy");
  else if (mod && !e.shiftKey && k === "x") block(e, "cut");
  else if (k === "insert" && e.shiftKey) block(e, "paste");
  else if (k === "insert" && e.ctrlKey) block(e, "copy");
  else if (k === "delete" && e.shiftKey && !e.ctrlKey) block(e, "cut");
}, true);
