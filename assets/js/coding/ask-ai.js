/* The "Ask AI" menu: AI sites, opened with a question about the problem, in practice only. */
import { PRACTICE } from "../core/catalog.js";
import { practising, state } from "../core/state.js";
import { $, esc, FIGURE } from "../core/utils.js";
import { getCode } from "./editor.js";

// Each entry of the manifest's "ai" is a link to that site with the question in its address, so no
// API key is needed. The question is also copied, for the sites that take none from an address,
// for a question too long for one, and for a site that drops it, e.g. while signing in.
const ASK_MAX = 8000;   // longest address to send; servers refuse much longer ones
function aiQuestion() {
  const plain = (s) => s.replace(FIGURE, (m, alt) => (alt ? `[Image: ${alt}] ` : "")).replace(/\*\*([^*]+)\*\*/g, "$1");
  const code = getCode().trim(), number = state.practiceProblem.id ? ` (LeetCode ${state.practiceProblem.id})` : "";
  const parts = [`Problem: ${state.problem.title}${number}, ${state.problem.difficulty}`];
  if (!state.problem.stub) {
    parts.push(state.problem.description.map(plain).join("\n\n"));
    state.problem.examples.forEach((e, i) => parts.push(`Example ${i + 1}:\nInput: ${e.input}\nOutput: ${e.output}`));
    parts.push("Constraints:\n" + state.problem.constraints.map((c) => "- " + plain(c)).join("\n"));
  }
  const block = "```python\n" + code + "\n```";
  if (state.solution) parts.push(`A Python solution (${state.solution.name}):\n${block}`,
    "Explain step by step how this solution works, why it is correct, and its time and space complexity.");
  else if (!code || code === state.problem.starterCode.trim()) parts.push(`Starter code:\n${block}`,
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
function openAskAi() {
  const menu = $("aiMenu"), question = aiQuestion();
  menu.innerHTML = PRACTICE.ai.map((a) => {
    const full = a.ask ? a.ask.replace("{prompt}", encodeURIComponent(question)) : "";
    const filled = full && full.length <= ASK_MAX;
    return `<a href="${esc(filled ? full : a.url)}" target="_blank" rel="noopener noreferrer"><span>${esc(a.title)}</span>` +
      (filled ? "" : `<span class="hint">paste</span>`) + `</a>`;
  }).join("");
  menu.querySelectorAll("a").forEach((a) => {
    const copy = () => { copyText(question); setTimeout(closeAskAi); };
    a.addEventListener("click", copy);
    a.addEventListener("auxclick", (e) => { if (e.button === 1) copy(); });
  });
  menu.hidden = false;
  $("aiBtn").setAttribute("aria-expanded", "true");
  const r = $("aiBtn").getBoundingClientRect();
  // below the button, or above it on a phone, where the button is at the bottom
  const below = r.bottom + 6 + menu.offsetHeight <= innerHeight;
  menu.style.top = (below ? r.bottom + 6 : Math.max(8, r.top - 6 - menu.offsetHeight)) + "px";
  menu.style.left = Math.max(8, Math.min(r.left, innerWidth - menu.offsetWidth - 8)) + "px";
  menu.querySelector("a").focus();
}
export function closeAskAi() {
  $("aiMenu").hidden = true;
  $("aiBtn").setAttribute("aria-expanded", "false");
}
$("aiBtn").onclick = () => ($("aiMenu").hidden ? openAskAi() : closeAskAi());
document.addEventListener("pointerdown", (e) => { if (!e.target.closest("#aiMenu, #aiBtn")) closeAskAi(); });
$("aiMenu").addEventListener("keydown", (e) => { if (e.key === "Escape") { closeAskAi(); $("aiBtn").focus(); } });
window.addEventListener("resize", closeAskAi);

// For the problem now shown: the button, in practice, when the manifest lists any site.
export function renderAskAi() {
  closeAskAi();
  $("aiBtn").hidden = !practising() || !(PRACTICE.ai || []).length;
}
