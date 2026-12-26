/* Assessment: the rules, the wheel, and the coding page in full screen. */
import { focusEditor } from "../coding/editor.js";
import { loadProblem, renderDescription, renderMenus, showLoadError } from "../coding/problem.js";
import { openSolution } from "../coding/solutions.js";
import { startTimer } from "../coding/timer.js";
import { listChallenges, prettyName } from "../core/catalog.js";
import { enterFullscreen } from "../core/fullscreen.js";
import { addRoutes, go, href, pushAddress, readAddress, replaceAddress } from "../core/router.js";
import { state } from "../core/state.js";
import { $, session } from "../core/utils.js";
import { startCheatWatch } from "./cheat-watch.js";
import { hideGatePages, removeGate, showGate, TITLE } from "./gate.js";
import { startReport } from "./report.js";
import { spinWheel } from "./wheel.js";

let challengeReady = null;   // resolves when the assessment's challenge is loaded and shown

// The wheel's pick is kept for this tab, so neither Back nor a reload re-rolls the challenge;
// a new tab spins again.
const keptPick = () => session.get("assessment-pick");
// Loads an assessment's challenge behind the rules, once.
function preload(name) {
  if (state.preloaded === name) return;
  state.preloaded = name;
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
  state.assessing = true;   // from here, Back and Forward reload the page (see the popstate listener)
  state.practiceProblem = null;   // practice may have run in this tab first
  // ‹ Back opens the page before: the wheel, or the rules for a challenge named in the link
  const up = state.preloaded === keptPick() ? href("code-selection", { challenge: state.preloaded }) : href("code-rules", { challenge: state.preloaded });
  $("problemBack").hidden = false;
  $("problemBack").setAttribute("href", up);
  enterFullscreen();
  hideGatePages();
  try { await challengeReady; } catch (e) { showLoadError(e); }
  removeGate();
  pushAddress(href("code-assessment", { challenge: state.preloaded }));
  // practice may have left this same problem open with a solution in the editor: back to the own code
  if (state.problem) {
    openSolution(null); renderMenus(); renderDescription();
    document.title = state.problem.title + " – Code Assessment – " + TITLE;
    const start = startTimer("start:" + state.challengeName);
    startCheatWatch(start);
    startReport(start);
  }
  focusEditor();
}

$("confirmBtn").onclick = async () => {
  $("confirmBtn").disabled = true;
  state.assessing = true;   // full screen waits for the coding page: "Begin", or below for a named challenge
  const named = readAddress().challenge;
  // a challenge the interviewer put in the link: no wheel
  if (named && named !== keptPick()) { preload(named); return beginAssessment(); }
  try {
    if (named) { pushAddress(href("code-selection", { challenge: named })); await showWheelAt(named); }   // this tab's pick
    else await pickWithWheel();
  } catch (e) { challengeReady = Promise.reject(e); beginAssessment(); }
};
$("beginBtn").onclick = () => { $("beginBtn").disabled = true; beginAssessment(); };

addRoutes({
  "code-rules"({ challenge }) {
    // the address names a challenge only when the link did; otherwise "I agree" spins the wheel
    if (challenge) preload(challenge);
    return showGate("code-rules", { challenge });
  },
  // the wheel at rest on this tab's pick; otherwise the rules come first
  "code-selection"({ challenge }) {
    if (challenge && challenge === keptPick()) return showWheelAt(challenge);
    return go(href("code-rules", { challenge }), true);
  },
  // An assessment's coding page needs a click (full screen). Reached by Forward or a reload,
  // it steps back to the wheel page before it, where "Begin" continues; otherwise the rules.
  "code-assessment"({ challenge }) {
    const wheel = href("code-selection", { challenge });
    if (challenge && challenge === keptPick() && history.state && history.state.prev === wheel) return history.back();
    return go(href("code-rules", { challenge }), true);
  },
});
