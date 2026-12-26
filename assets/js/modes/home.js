/* The first page: a rotary selector (Off on the left, Code Assessment on top, Code Practice at the bottom). */
import { addRoutes, go, href } from "../core/router.js";
import { $ } from "../core/utils.js";
import { initDial } from "./dial.js";
import { showGate } from "./gate.js";

const modeLabels = [...document.querySelectorAll(".dial-label")];
const dial = initDial($("knob"), modeLabels, [-90, 0, 180], (i) => {
  $("modeBtn").disabled = i === 0;   // Off chooses nothing
});
function chooseMode() {
  if (dial.value === 1) go(href("code-rules"));
  else if (dial.value === 2) go(href("code-practice"));
}
$("modeBtn").onclick = chooseMode;
$("knob").addEventListener("keydown", (e) => { if (e.key === "Enter") chooseMode(); });

addRoutes({ mode: () => showGate("mode") });
