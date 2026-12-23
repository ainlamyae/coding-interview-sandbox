/* The panes: resized by dragging the gaps between them; on a phone, shown one at a time. */
import { $ } from "../core/utils.js";
import { refreshEditor } from "./editor.js";

function drag(handle, onMove) {
  handle.addEventListener("pointerdown", (e) => {
    e.preventDefault(); handle.setPointerCapture(e.pointerId); handle.classList.add("drag");
    const move = (ev) => onMove(ev);
    const up = () => { handle.classList.remove("drag"); handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", up); refreshEditor(); };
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

// A phone shows one pane, "problem", "code" or "result", which the tabs at its top choose; a wide
// screen shows all three and ignores this (see "phone" in styles.css).
export function showPane(name) {
  $("main").dataset.pane = name;
  document.querySelectorAll("#phoneTabs .tab").forEach((b) => {
    b.classList.toggle("active", b.dataset.pane === name);
    b.setAttribute("aria-pressed", b.dataset.pane === name);
  });
  if (name === "code") refreshEditor();   // it could not measure itself while hidden
}
document.querySelectorAll("#phoneTabs .tab").forEach((b) => b.addEventListener("click", () => showPane(b.dataset.pane)));
