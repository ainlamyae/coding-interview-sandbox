/* The Python cheat sheet, in practice only: shown over the problem text while the button is on, so
   the editor stays usable. Its text is data/cheatsheet.json: [{ title, items: [[code, meaning]] }]. */
import { practising } from "../core/state.js";
import { $, esc, versioned } from "../core/utils.js";

const sheet = $("cheatSheet"), button = $("cheatBtn");
let loaded = false;

function show(on) {
  sheet.hidden = !on;
  $("desc").hidden = on;
  button.setAttribute("aria-pressed", on);
  $("descTab").classList.toggle("active", !on);   // a click on it goes back to the problem
}
async function load() {
  loaded = true;
  try {
    const res = await fetch(versioned("data/cheatsheet.json"));
    if (!res.ok) throw new Error("HTTP " + res.status);
    sheet.innerHTML = (await res.json()).map((s) => `<h3>${esc(s.title)}</h3><table>` +
      s.items.map(([code, meaning]) => `<tr><td><code>${esc(code)}</code></td><td>${esc(meaning)}</td></tr>`).join("") + `</table>`).join("");
  } catch (e) {
    loaded = false;   // the next click tries again
    sheet.innerHTML = `<p class="err">Could not load the cheat sheet: ${esc(e.message)}</p>`;
  }
}
function openCheatSheet() {
  if (!loaded) load();
  show(true);
}
export function closeCheatSheet() { if (!sheet.hidden) show(false); }

// For the problem now shown: put away, with its button in practice only.
export function renderCheatSheet() {
  closeCheatSheet();
  button.hidden = !practising();
}

button.addEventListener("click", () => (sheet.hidden ? openCheatSheet() : closeCheatSheet()));
$("descTab").addEventListener("click", closeCheatSheet);
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.target.closest("#aiMenu")) closeCheatSheet(); });
