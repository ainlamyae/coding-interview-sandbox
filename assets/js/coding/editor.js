/* The code editor: CodeMirror, or a plain text area when it did not load. */
import { state } from "../core/state.js";
import { $, store } from "../core/utils.js";

let editor = null;       // CodeMirror instance (or null → textarea fallback)
export function initEditor(onRun) {
  const saved = store.get("code:" + state.challengeName);
  const start = saved !== null ? saved : state.problem.starterCode;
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
        "Ctrl-Enter": onRun,
        "Cmd-Enter": onRun,
      },
    });
    editor.on("change", () => saveCode(editor.getValue()));
    editor.on("changes", updateIndentGuides);
    updateIndentGuides(editor);
  } else {
    host.innerHTML = '<textarea id="fallback" spellcheck="false"></textarea>';
    const ta = $("fallback"); ta.value = start;
    ta.addEventListener("input", () => saveCode(ta.value));
  }
}

const saveCode = (v) => { if (!state.solution) store.set("code:" + state.challengeName, v); };
export const getCode = () => editor ? editor.getValue() : $("fallback").value;
export const setCode = (v) => { if (editor) editor.setValue(v); else $("fallback").value = v; };
export function startAtTop() {   // after other code was put in: no undo back into the code before it
  if (editor) { editor.clearHistory(); editor.scrollTo(0, 0); }
}
export function refreshEditor() { if (editor) editor.refresh(); }
export function focusEditor() { if (editor) { editor.refresh(); editor.focus(); } }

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
