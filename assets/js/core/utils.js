/* Small helpers every other module may use; this module imports none. */

export const $ = (id) => document.getElementById(id);
export const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
// The release, read from this module's own address (the import map in index.html adds ?v=…). Every
// file the page loads later carries it too, so after a release a browser never mixes old and new files.
export const VERSION = new URL(import.meta.url).searchParams.get("v");
export const versioned = (path) => (VERSION ? path + "?v=" + encodeURIComponent(VERSION) : path);
export const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
// Images in a statement are written ![alt](data/challenges/images/<file>); only that folder is accepted.
export const FIGURE = /!\[([^\]"]*)\]\((data\/challenges\/images\/[\w.-]+)\)\s*/g;
export const figure = (m, alt, src) => `<img class="figure" src="${versioned(src)}" alt="${esc(alt)}">`;

// 75 -> "1 min 15 s"
export function duration(seconds) {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
  if (!h && !m) return s + " s";
  return (h ? h + " h " : "") + m + " min " + String(s).padStart(2, "0") + " s";
}

// A button that acts on a second click within 3 seconds, showing `armedText` until then. A browser confirm() box would make the
// browser leave full-screen mode. Returns a function that takes the first click back.
export function confirmTwice(button, armedText, action) {
  const text = button.textContent;
  let timer = null;
  const disarm = () => { clearTimeout(timer); timer = null; button.textContent = text; };
  button.addEventListener("click", () => {
    if (timer) { disarm(); action(); return; }
    button.textContent = armedText;
    timer = setTimeout(disarm, 3000);
  });
  return disarm;
}

// localStorage and sessionStorage, which a private window can refuse
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
};
export const session = {
  get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} },
};
