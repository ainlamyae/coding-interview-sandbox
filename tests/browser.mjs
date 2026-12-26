/* Drives the site in headless Chrome and checks what a user sees.

     node tests/browser.mjs            every group, side by side
     node tests/browser.mjs editor     only the groups named

   It needs Node.js 22 or later, Chrome or Edge, and Internet for the editor and Python (CDN).
   Set CHROME to the browser's path if it is not found, and SITE to an address, e.g.
   http://localhost:8765/, to test the site served there. Otherwise the site is served from this folder on a
   free port, and each group has a browser profile of its own, so your saved code is not touched;
   the clipboard is the computer's own, so do not copy anything during a run.
   The tests use the page only through its elements, never through its scripts' variables. */
import { spawn } from "node:child_process";
import { createReadStream, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const challenge = (slug) => JSON.parse(readFileSync(join(ROOT, "data/challenges", slug + ".json"), "utf8"));

/* ---------- a static server ---------- */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".py": "text/plain",
  ".webmanifest": "application/manifest+json" };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^[\\/]+/, "") || "index.html";
  const file = join(ROOT, path);
  if (!file.startsWith(ROOT) || !existsSync(file) || !statSync(file).isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": TYPES[extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  createReadStream(file).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const SITE = process.env.SITE || `http://127.0.0.1:${server.address().port}/`;

/* ---------- the browser, over the DevTools protocol ---------- */
const CHROME = [process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find((p) => p && existsSync(p));
if (!CHROME) { console.error("Chrome was not found; set CHROME to its path."); process.exit(2); }
const profile = mkdtempSync(join(tmpdir(), "sandbox-test-"));
const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", "--user-data-dir=" + profile,
  "--no-first-run", "--window-size=1500,850", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const endpoint = await new Promise((resolve, reject) => {
  let log = "";
  chrome.stderr.on("data", (d) => { const m = (log += d).match(/listening on (ws:\S+)/); if (m) resolve(m[1]); });
  chrome.on("exit", () => reject(new Error("Chrome did not start:\n" + log)));
});
const ws = new WebSocket(endpoint);
await new Promise((r) => { ws.onopen = r; });
let lastId = 0;
const waiting = new Map(), listeners = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id) { waiting.get(m.id)(m); waiting.delete(m.id); }
  else if (m.sessionId && listeners.has(m.sessionId)) listeners.get(m.sessionId)(m);
};
const command = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  waiting.set(++lastId, (m) => (m.error ? reject(new Error(method + ": " + m.error.message)) : resolve(m.result)));
  ws.send(JSON.stringify({ id: lastId, method, params, sessionId }));
});

/* A tab in a profile of its own, with what the tests do in it. */
async function openTab(check) {
  const { browserContextId } = await command("Target.createBrowserContext");
  const { targetId } = await command("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await command("Target.attachToTarget", { targetId, flatten: true });
  const cdp = (method, params) => command(method, params, sessionId);
  const errors = [];
  listeners.set(sessionId, (m) => {
    if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.description || a.value).join(" "));
  });
  await cdp("Page.enable");
  await cdp("Runtime.enable");
  // the size of a small laptop, also in full screen
  await cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  const t = {
    errors, cdp, check, browserContextId,
    async eval(expression) {
      const r = await cdp("Runtime.evaluate", { expression: `(async () => { const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)], shown = (s) => !!$(s) && $(s).getClientRects().length > 0, cm = $(".CodeMirror")?.CodeMirror; return (${expression}); })()`,
        awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(expression + "\n" + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    },
    async until(expression, ms = 15000) {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(60)) {
        try { if (await t.eval(expression)) return; } catch (e) { if (!/context|navigat/i.test(e.message)) throw e; }
      }
      throw new Error(`still false after ${ms / 1000} s: ${expression}`);
    },
    async open(address) {
      await cdp("Page.navigate", { url: SITE + address });
      await t.until(`location.href.startsWith(${JSON.stringify(SITE)}) && document.readyState === "complete"`);
    },
    async problem(id, title) {
      await t.open(`?page=code-problem&problem=${id}`);
      await t.until(`$("#desc h1")?.textContent === ${JSON.stringify(title)} && !!cm`);
    },
    async mouse(x, y, ...path) {
      const send = (type, [px, py]) => cdp("Input.dispatchMouseEvent", { type, x: px, y: py, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
      await send("mousePressed", [x, y]);
      for (const p of path) await send("mouseMoved", p);
      await send("mouseReleased", path.at(-1) || [x, y]);
    },
    async click(selector) {
      const at = await t.eval(`((r) => [r.x + r.width / 2, r.y + r.height / 2])($(${JSON.stringify(selector)}).getBoundingClientRect())`);
      await t.mouse(...at);
    },
    async key(key, modifiers = 0, code = 0) {
      const text = key === "Enter" && !modifiers ? "\r" : undefined;
      for (const type of ["keyDown", "keyUp"]) await cdp("Input.dispatchKeyEvent", { type, key, modifiers, text: type === "keyDown" ? text : undefined, windowsVirtualKeyCode: code });
    },
    choose: (value) => t.eval(`(() => { const s = $("#solutionSelect"); s.value = ${JSON.stringify(value)}; s.dispatchEvent(new Event("change")); return true; })()`),
    code: () => t.eval("cm.getValue()"),
    type: (code) => t.eval(`(cm.setValue(${JSON.stringify(code)}), true)`),
    python: () => t.until(`$("#pyStatus").textContent === ""`, 60000),
    async run(button) {
      await t.click(button);
      await t.until(`!!$("#bottom .verdict") && !$("#runBtn").classList.contains("busy")`, 20000);
      return t.eval(`$("#bottom .verdict").textContent + " | " + ($("#bottom .sub")?.textContent || "")`);
    },
    async phone(width = 390, height = 844) {
      await cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: true });
      await cdp("Emulation.setTouchEmulationEnabled", { enabled: true });
    },
    async shot(name) {   // set SHOTS to a folder to keep pictures of the pages
      if (process.env.SHOTS) writeFileSync(join(process.env.SHOTS, name + ".png"), Buffer.from((await cdp("Page.captureScreenshot")).data, "base64"));
    },
    page: () => t.eval(`new URLSearchParams(location.search).get("page")`),
  };
  return t;
}

/* ---------- the tests ---------- */
// The computer has one clipboard for every tab, so the groups that use it take turns:
// `const release = await clipboard()` before, `release()` after.
let clipboardFree = Promise.resolve();
async function clipboard() {
  const before = clipboardFree;
  let release;
  clipboardFree = new Promise((r) => { release = r; });
  await Promise.race([before, sleep(20000)]);   // a group that failed never releases it
  return release;
}
// One problem per way of calling and judging the code (see harness.py): its solution is accepted.
async function accepted(t, problems) {
  for (const [id, slug, pick] of problems) {
    const p = challenge(slug);
    await t.problem(id, p.title);
    await t.python();
    await t.choose(String(pick));
    t.check(`${p.title}: ${p.solutions[pick].name} is accepted`, (await t.run("#submitBtn")).startsWith("Accepted"));
  }
}

const GROUPS = {
  async navigation(t) {
    await t.open("");
    await t.until(`shown("#modeBox")`);
    t.check("the site opens on the mode dial", await t.page() === "mode" && await t.eval(`$("#modeBtn").disabled`));
    await t.eval(`($("#knob").focus(), true)`);
    await t.key("ArrowRight", 0, 39); await t.key("ArrowRight", 0, 39);
    t.check("arrow keys turn the dial to Practice", await t.eval(`$$(".dial-label")[2].classList.contains("active") && !$("#modeBtn").disabled`));
    await t.click("#modeBtn");
    await t.until(`shown("#practiceBox")`);
    t.check("the roadmap has 18 categories and 250 problems", await t.eval(`$$("#roadmap .count").length === 18 && $$("#roadmap .count").reduce((n, e) => n + parseInt(e.textContent), 0) === 250`));
    await t.click(`#roadmap a[href*="category=graphs"]`);
    await t.until(`shown("#categoryBox")`);
    t.check("a category lists its problems", await t.eval(`$("#categoryTitle").textContent === "Graphs" && $$("#problemList tbody tr").length === parseInt($("#categorySummary").textContent)`));
    await t.click("#problemList .row-name");
    await t.until(`!!$("#desc h1") && !shown("#gate")`);
    t.check("a problem opens with its own address and title", await t.page() === "code-problem" && await t.eval(`document.title.startsWith($("#desc h1").textContent)`));
    const length = await t.eval("history.length");
    await t.click("#problemBack");
    await t.until(`shown("#categoryBox")`);
    t.check("‹ Back returns to the list without adding history", await t.eval("history.length") === length);
    await t.eval("(history.back(), true)");
    await t.until(`shown("#practiceBox")`);
    await t.eval("(history.forward(), true)");
    await t.until(`shown("#categoryBox")`);
    t.check("the browser's Back and Forward move through the pages", true);
    await t.open("?page=nonsense");
    await t.until(`shown("#modeBox")`);
    t.check("an unknown page opens the dial", await t.page() === "mode");
    await t.open("?page=code-category&category=nonsense");
    await t.until(`shown("#practiceBox")`);
    t.check("an unknown category opens the roadmap", await t.page() === "code-practice");
    await t.problem(97, "Interleaving String");
    await t.click("#problemBack");
    await t.until(`shown("#categoryBox")`);
    t.check("‹ Back after a direct link opens the problem's category", await t.eval(`location.search.includes("2-d-dynamic-programming")`));
  },

  async editor(t) {
    const p = challenge("interleaving-string"), code = p.solutions.map((s) => s.code);
    await t.problem(97, p.title);
    t.check("the statement shows its image, three links and constraints", await t.eval(`$$("#problemLinks a").length === 3 && $$("#desc li").length === ${p.constraints.length}`));
    await t.until(`$$("#desc img").length > 0 && $$("#desc img").every((i) => i.naturalWidth)`);
    t.check("the editor starts with the starter code", await t.code() === p.starterCode);
    t.check("the bar's order is Reset, Run, Submit, Ask AI, solutions", await t.eval(`["resetBtn", "runBtn", "submitBtn", "aiBtn", "solutionSelect"].every((id, i, a) => !i || $("#" + a[i - 1]).getBoundingClientRect().right <= $("#" + id).getBoundingClientRect().left)`));
    t.check("the solutions menu lists My Code and every solution", await t.eval(`$("#solutionSelect").options.length`) === code.length + 1);
    t.check("indent guides are drawn", await t.eval(`$$(".CodeMirror-line.ig-1, .ig-1").length > 0`));
    const mine = "# mine\nx = 1\n";
    await t.type(mine);
    await t.choose("1");
    t.check("a solution opens in the editor", await t.code() === code[1]);
    t.check("a solution is not saved as your code", await t.eval(`localStorage.getItem("code:interleaving-string")`) === mine);
    await t.type("changed");
    await t.click("#resetBtn");
    t.check("one click on Reset changes nothing", await t.code() === "changed" && await t.eval(`$("#resetBtn").textContent`) === "Click again to reset");
    await t.click("#resetBtn");
    t.check("a second click restores the solution", await t.code() === code[1] && await t.eval(`$("#resetBtn").textContent`) === "Reset");
    await t.choose("0");
    await t.choose("");
    t.check("My Code brings your code back", await t.code() === mine);
    await t.choose("2");
    await t.problem(97, p.title);
    t.check("your code is there after a reload", await t.code() === mine);
    await t.click("#resetBtn"); await t.click("#resetBtn");
    t.check("Reset restores the starter code", await t.code() === p.starterCode);
    const width = await t.eval(`$("#left").offsetWidth`);
    const [x, y] = await t.eval(`((r) => [r.x + r.width / 2, r.y + 300])($("#gv").getBoundingClientRect())`);
    await t.mouse(x, y, [x + 50, y], [x + 100, y]);
    t.check("dragging the divider resizes the panes", Math.abs(await t.eval(`$("#left").offsetWidth`) - width - 100) < 12);
    const height = await t.eval(`$("#editorPane").offsetHeight`);
    const [hx, hy] = await t.eval(`((r) => [r.x + 200, r.y + r.height / 2])($("#gh").getBoundingClientRect())`);
    await t.mouse(hx, hy, [hx, hy + 30], [hx, hy + 60]);
    t.check("dragging the lower divider resizes the editor", Math.abs(await t.eval(`$("#editorPane").offsetHeight`) - height - 60) < 12);
    t.check("the timer runs", await t.eval(`/^\\d\\d:\\d\\d$/.test($("#timer").textContent) && !!localStorage.getItem("practice-start:interleaving-string")`));
    const [sx, sy] = await t.eval(`((r) => [r.x + 2, r.y + 8])($("#desc p").getBoundingClientRect())`);
    await t.mouse(sx, sy, [sx + 60, sy], [sx + 150, sy]);
    t.check("practice lets you select the statement", (await t.eval("getSelection().toString()")).trim().length > 3);
    t.check("practice lets you copy and right-click it", await t.eval(`["copy", "contextmenu", "dragstart"].every((e) => $("#desc p").dispatchEvent(new Event(e, { bubbles: true, cancelable: true })))`));
    t.check("the editor allows paste in practice", await t.eval(`cm.getWrapperElement().dispatchEvent(new Event("contextmenu", { bubbles: false, cancelable: true }))`));
  },

  async running(t) {
    const p = challenge("sum-of-all-subset-xor-totals"), all = p.testcases.length, samples = p.testcases.filter((c) => !c.hidden).length;
    await t.problem(1863, p.title);
    await t.python();
    await t.choose("0");
    t.check("Run passes the sample cases", await t.run("#runBtn") === `Accepted | ${samples} / ${samples} sample cases passed` || /^Accepted \| /.test(await t.eval(`$(".verdict").textContent + " | "`)));
    t.check("Run shows a chip per sample case", await t.eval(`$$("#bottom .chip").length`) === samples);
    await t.click("#bottom .chip:nth-child(2)");
    t.check("a chip shows its case", await t.eval(`$$("#bottom .chip")[1].classList.contains("active")`));
    const submitted = await t.run("#submitBtn");
    t.check("Submit passes every case", submitted.startsWith("Accepted") && submitted.includes(`${all} / ${all} testcases passed`));
    await t.choose("");
    t.check("the starter code is a Wrong Answer", (await t.run("#submitBtn")).startsWith("Wrong Answer"));
    await t.type("class Solution:\n    def subsetXORSum(self, nums):\n        print('hello')\n        return 1 / 0\n");
    t.check("an exception is a Runtime Error, with its output", (await t.run("#runBtn")).startsWith("Runtime Error") && await t.eval(`$("#bottom").textContent.includes("ZeroDivisionError") && $("#bottom").textContent.includes("hello")`));
    await t.type("class Solution\n");
    t.check("bad syntax is a Compile Error", (await t.run("#runBtn")).startsWith("Compile Error"));
    await t.type("class Solution:\n    def subsetXORSum(self, nums):\n        while True: pass\n");
    t.check("an endless loop is a Time Limit Exceeded", (await t.run("#runBtn")).startsWith("Time Limit Exceeded"));
    await t.python();
    await t.type(p.solutions[1].code);
    await t.eval("(cm.focus(), true)");
    await t.key("Enter", 2, 13);
    await t.until(`$("#bottom .verdict")?.textContent === "Accepted"`, 20000);
    t.check("Ctrl+Enter runs, and Python works again after the loop", true);
    await t.click(`[data-tab="cases"]`);
    t.check("the Testcase tab shows the input", await t.eval(`$("#bottom").textContent.includes("nums =")`));
  },

  judging1: (t) => accepted(t, [[206, "reverse-linked-list", 1], [88, "merge-sorted-array", 2], [155, "min-stack", 2], [210, "course-schedule-ii", 1]]),
  judging2: (t) => accepted(t, [[133, "clone-graph", 1], [50, "powx-n", 2], [253, "meeting-rooms-ii", 0], [981, "time-based-key-value-store", 1]]),

  async askAi(t) {
    const p = challenge("two-sum");
    await t.problem(1, p.title);
    const links = async () => {
      await t.click("#aiBtn");
      await t.until(`shown("#aiMenu")`);
      return t.eval(`$$("#aiMenu a").map((a) => [a.firstChild.textContent, a.href])`);
    };
    const question = (list) => new URL(list[0][1]).searchParams.get("q");
    let list = await links();
    t.check("the menu lists the manifest's sites", list.length === JSON.parse(readFileSync(join(ROOT, "data/manifest.json"), "utf8")).ai.length);
    t.check("with starter code it asks for hints", question(list).includes("I have not started yet") && question(list).includes("Two Sum (LeetCode 1)"));
    await t.key("Escape", 0, 27);
    t.check("Escape closes the menu", await t.eval(`!shown("#aiMenu")`));
    await t.type("class Solution:\n    pass  # 100% & <b>\n");
    list = await links();
    t.check("with your code it asks for a review", question(list).includes("pass  # 100% & <b>") && question(list).includes("Review my solution"));
    const mine = question(list);
    await command("Browser.grantPermissions", { origin: SITE.slice(0, -1), browserContextId: t.browserContextId, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
    // the click is real, but its link stays here: the test opens no other site
    await t.eval(`($$("#aiMenu a").forEach((a) => { a.href = "about:blank#" + a.firstChild.textContent; }), true)`);
    const release = await clipboard();
    await t.click("#aiMenu a:nth-child(3)");
    await t.until(`!shown("#aiMenu")`);
    const { targetInfos } = await command("Target.getTargets");
    t.check("a site opens in a new tab", targetInfos.some((i) => i.browserContextId === t.browserContextId && i.url.includes("#Gemini")));
    await t.cdp("Page.bringToFront");
    t.check("the question is on the clipboard", (await t.eval("navigator.clipboard.readText()")).replace(/\r/g, "") === mine);
    release();
    await t.choose("0");
    t.check("with a solution it asks for an explanation", question(await links()).includes(`A Python solution (${p.solutions[0].name})`));
    await t.mouse(700, 600);
    t.check("a click elsewhere closes the menu", await t.eval(`!shown("#aiMenu")`));
  },

  async cheatSheet(t) {
    const sheet = JSON.parse(readFileSync(join(ROOT, "data/cheatsheet.json"), "utf8"));
    await t.problem(1, "Two Sum");
    await t.eval(`($("#desc").scrollTop = 120, true)`);
    const scrolled = await t.eval(`$("#desc").scrollTop`);
    await t.click("#cheatBtn");
    await t.until(`$$("#cheatSheet tr").length > 0`);
    t.check("it shows every section and row, as written", JSON.stringify(await t.eval(`$$("#cheatSheet h3").map((h) => ({ title: h.textContent, items: [...h.nextElementSibling.rows].map((r) => [r.cells[0].textContent, r.cells[1].textContent]) }))`)) === JSON.stringify(sheet));
    t.check("its button is beside the marker", await t.eval(`$("#cheatBtn").nextElementSibling === $("#boardBtn") && Math.abs($("#cheatBtn").getBoundingClientRect().right - $("#boardBtn").getBoundingClientRect().left) < 8`));
    t.check("it covers the problem text and scrolls", await t.eval(`shown("#cheatSheet") && !shown("#desc") && $("#cheatSheet").scrollHeight > $("#cheatSheet").clientHeight && $("#cheatSheet").scrollWidth <= $("#cheatSheet").clientWidth`));
    await t.click(".CodeMirror");
    await t.cdp("Input.insertText", { text: "# typed" });
    t.check("the editor can be used beside it", (await t.code()).includes("# typed") && await t.eval(`shown("#cheatSheet")`));
    await t.click("#cheatBtn");
    t.check("a second click brings the problem back where it was", await t.eval(`!shown("#cheatSheet") && shown("#desc") && $("#desc").scrollTop`) === scrolled);
    await t.click("#cheatBtn");
    await t.key("Escape", 0, 27);
    t.check("Escape closes it", await t.eval(`!shown("#cheatSheet") && shown("#desc")`));
    await t.click("#cheatBtn");
    await t.click("#descTab");
    t.check("Description closes it", await t.eval(`!shown("#cheatSheet") && shown("#desc")`));
    await t.click("#cheatBtn");
    await t.click("#boardBtn");
    t.check("the marker closes it, to draw on the problem", await t.eval(`!shown("#cheatSheet") && shown("#desc") && !shown("#cheatBtn")`));
    await t.click("#boardDone");
    await t.click("#cheatBtn");
    await t.click("#problemBack");
    await t.until(`shown("#categoryBox")`);
    await t.click("#problemList tbody tr:nth-child(1) .row-name");
    await t.until(`!shown("#gate") && $("#desc h1")?.textContent !== "Two Sum"`);
    t.check("another problem opens on its description", await t.eval(`shown("#desc") && !shown("#cheatSheet") && shown("#cheatBtn")`));
    await t.click("#cheatBtn");
    await t.shot("cheat-sheet");
  },

  async hints(t) {
    const p = challenge("stone-game-ii"), all = `$$("#desc .hints details")`;
    await t.problem(1140, p.title);
    t.check("every hint is under the statement, closed", await t.eval(`${all}.length === ${p.hints.length} && ${all}.every((d) => !d.open) && !!$("#desc ul").compareDocumentPosition($(".hints")) && $$(".hints p").every((e) => !e.checkVisibility())`));
    await t.eval(`($(".hints").scrollIntoView(), true)`);
    await t.click("#desc .hints details:nth-child(2) summary");
    t.check("a click opens that hint only", await t.eval(`$$(".hints p").filter((e) => e.checkVisibility()).length === 1 && ${all}.map((d) => d.open).join() === "false,true,false"`));
    t.check("its text is the file's, with code marked", await t.eval(`$("#desc .hints details:nth-child(2) p").textContent`) === p.hints[1].replaceAll("`", "") && await t.eval(`$$("#desc .hints details:nth-child(2) code").length`) === 2);
    await t.shot("hints");
    await t.click("#desc .hints details:nth-child(2) summary");
    t.check("another click closes it", await t.eval(`${all}.every((d) => !d.open)`));
    t.check("every challenge file has hints", await t.eval(`(async () => { const { problems } = await (await fetch("data/manifest.json")).json(); return (await Promise.all(problems.map(async (p) => (await (await fetch("data/challenges/" + p.slug + ".json")).json()).hints?.length > 0))).every(Boolean); })()`));
  },

  async search(t) {
    await t.open("?page=code-practice");
    await t.until(`shown("#roadmap")`);
    const type = async (text, first) => {
      await t.eval(`($("#searchBox").focus(), $("#searchBox").select(), true)`);
      await t.cdp("Input.insertText", { text });
      await t.until(`$("#searchList .row-name")?.textContent === ${JSON.stringify(first)}`);
    };
    const names = () => t.eval(`$$("#searchList .row-name").map((a) => a.textContent)`);
    await type("two sum", "Two Sum");
    t.check("a name finds its problems, in place of the map", (await names()).includes("Two Sum II - Input Array Is Sorted") && await t.eval(`!shown("#roadmap") && document.activeElement === $("#searchBox")`));
    await type("1863", "Sum of All Subset XOR Totals");
    t.check("a number finds its problem", (await names()).length === 1);
    await type("pow x", "Pow(x, n)");
    await type("3 SUM", "3Sum");
    t.check("spaces, capitals and signs do not matter", true);
    await t.eval(`($("#searchBox").value = "tree", $("#searchBox").dispatchEvent(new Event("input")), true)`);
    await t.until(`$$("#searchList .row-name").length > 5 && $$("#searchList .row-name").every((a) => /tree/i.test(a.textContent))`);
    const all = (await names()).length;
    await t.click(`#searchFilter [data-difficulty="Hard"]`);
    t.check("a difficulty button narrows the results", await t.eval(`$$("#searchList .diff").length > 0 && $$("#searchList td.diff").every((e) => e.textContent === "Hard")`) && (await names()).length < all);
    t.check("the search is in the address", await t.eval(`location.search`) === "?page=code-practice&search=tree&difficulty=Hard");
    await t.shot("search");
    const list = await names();
    await t.click("#searchList tbody tr:nth-child(1) td.diff");
    await t.until(`!shown("#gate") && $("#desc h1")?.textContent === ${JSON.stringify(list[0])}`);
    await t.click("#problemBack");
    await t.until(`shown("#searchList")`);
    t.check("‹ Back returns to the same results", JSON.stringify(await names()) === JSON.stringify(list) && await t.eval(`$("#searchBox").value`) === "tree");
    await t.eval("(setTimeout(() => location.reload()), true)"); await sleep(400);
    await t.until(`shown("#searchList") && $$("#searchList .row-name").length === ${list.length}`);
    t.check("a reload shows the same results", true);
    await t.eval(`($("#searchBox").value = "zzzz", $("#searchBox").dispatchEvent(new Event("input")), true)`);
    await t.until(`$("#searchList").textContent === "No problem found."`);
    await t.eval(`($("#searchBox").value = "<img src=x onerror=console.error(1)>", $("#searchBox").dispatchEvent(new Event("input")), true)`);
    await sleep(300);
    await t.eval(`($("#searchBox").value = "", $("#searchBox").dispatchEvent(new Event("input")), true)`);
    await t.until(`shown("#roadmap") && !shown("#searchView")`);
    t.check("an empty box brings the map back", await t.eval("location.search") === "?page=code-practice");
    // a key pressed just before a problem is opened must not change the problem's address
    await type("two sum", "Two Sum");
    await t.eval(`($("#searchBox").value = "two", $("#searchBox").dispatchEvent(new Event("input")), $("#searchList .row-name").click(), true)`);
    await sleep(400);
    t.check("opening a problem while typing stays on it", await t.page() === "code-problem");
    await t.open("?page=code-category&category=graphs");
    await t.until(`shown("#categoryBox")`);
    await t.click(`#categoryFilter [data-difficulty="Easy"]`);
    t.check("a category list can be filtered", await t.eval(`$$("#problemList td.diff").length > 0 && $$("#problemList td.diff").every((e) => e.textContent === "Easy")`));
    await t.click(`#categoryFilter [data-difficulty=""]`);
    t.check("All shows every problem again", await t.eval(`$$("#problemList tbody tr").length === parseInt($("#categorySummary").textContent)`));
    t.check("a filtered page keeps its canonical address", await (async () => { await t.click(`#categoryFilter [data-difficulty="Hard"]`); return t.eval(`$("link[rel=canonical]").href.endsWith("?page=code-category&category=graphs")`); })());
  },

  async phone(t) {
    await t.phone();
    const fits = async (what, name) => {
      t.check(`${what} fits a phone`, await t.eval(`document.documentElement.scrollWidth <= innerWidth && $$(".box-head, .problem-list, .filter, #problemBar, #editorBar, #phoneTabs, .box-body, #desc").filter((e) => e.getClientRects().length).every((e) => e.scrollWidth <= e.clientWidth + 1)`));
      await t.shot("phone-" + name);
    };
    await t.open("?page=mode"); await t.until(`shown("#modeBox")`); await fits("the dial", "dial");
    await t.click(".dial-label:nth-of-type(3)");
    t.check("a tap turns the dial", await t.eval(`!$("#modeBtn").disabled`));
    await t.open("?page=code-practice"); await t.until(`shown("#roadmapList")`); await fits("the roadmap", "roadmap");
    t.check("the roadmap is a list of 18 categories", await t.eval(`$$("#roadmapList a").length === 18 && !shown("#roadmap")`));
    await t.click("#roadmapList a:nth-child(11)");
    await t.until(`shown("#problemList")`); await fits("a problem list", "list");
    t.check("a problem shows its difficulty and links", await t.eval(`(() => { const r = $("#problemList tbody tr").getBoundingClientRect(); return $$("#problemList tbody tr:first-child .diff, #problemList tbody tr:first-child .row-link").every((e) => e.getBoundingClientRect().right <= r.right); })()`));
    await t.open("?page=code-practice&search=two"); await t.until(`shown("#searchList")`); await fits("the search", "search");
    await t.open("?page=code-rules"); await t.until(`shown("#rules")`); await fits("the rules", "rules");

    const p = challenge("sum-of-all-subset-xor-totals"), only = (id) => t.eval(`["left", "editorHost", "resultPane"].filter((i) => shown("#" + i)).join() === ${JSON.stringify(id)}`);
    await t.problem(1863, p.title); await fits("the problem", "problem");
    const reachable = () => t.eval(`["runBtn", "submitBtn", "aiBtn", "solutionSelect", "resetBtn"].every((id) => { const r = $("#" + id).getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === $("#" + id); })`);
    t.check("it opens on the problem, with every button in reach", await only("left") && await reachable());
    await t.click(`#phoneTabs [data-pane="code"]`);
    t.check("Code shows the editor, with every button in reach", await only("editorHost") && await reachable() && await t.eval(`$(".CodeMirror-line").getBoundingClientRect().height > 0`));
    await t.shot("phone-code");
    await t.click("#aiBtn");
    t.check("the Ask AI menu opens on the screen", await t.eval(`(() => { const r = $("#aiMenu").getBoundingClientRect(); return r.height > 0 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; })()`));
    await t.key("Escape", 0, 27);
    await t.click(`#phoneTabs [data-pane="problem"]`);
    await t.choose("1");
    t.check("choosing a solution shows it", await only("editorHost"));
    await t.python();
    await t.click(`#phoneTabs [data-pane="problem"]`);
    t.check("Submit runs and shows the result", (await t.run("#submitBtn")).startsWith("Accepted") && await only("resultPane"));
    await t.shot("phone-result");
    await t.cdp("Emulation.setTouchEmulationEnabled", { enabled: false });
    await t.cdp("Emulation.setDeviceMetricsOverride", { width: 901, height: 700, deviceScaleFactor: 1, mobile: false });
    t.check("just wide enough for three panes, every button is in reach", await reachable() && await t.eval(`shown("#left") && shown("#editorHost") && shown("#resultPane") && !shown("#phoneTabs")`));
    await t.phone(844, 390);
    t.check("held sideways it still shows one pane", await only("resultPane") && await reachable());
    await t.phone(360, 640);
    t.check("a small phone has every button in reach", await reachable());
  },

  async report(t) {
    const p = challenge("task-scheduler"), good = p.solutions.at(-1).code;
    await t.cdp("Emulation.setTimezoneOverride", { timezoneId: "America/Toronto" });
    await t.open("?page=code-report&challenge=621&report=20260101-000000");
    await t.until(`shown("#reportBox")`);
    t.check("an unknown report's address says so and stays", await t.eval(`$("#report h1").textContent === "Report not found" && !shown("#downloadBtn") && location.search.endsWith("&report=20260101-000000")`));
    await t.open("?page=code-rules&challenge=621");
    await t.until(`shown("#rules")`);
    t.check("the rules name everything that is counted as cheating", await t.eval(`["copy", "paste", "leave this window", "counts as cheating"].every((w) => $("#rules li:last-child").textContent.includes(w))`));
    await t.shot("rules");
    await t.click("#confirmBtn");
    await t.until(`!$("#gate") && shown("#finishBtn") && !!cm`);
    await t.python();
    await t.run("#submitBtn");
    t.check("a wrong submission is not accepted", await t.eval(`$(".verdict").textContent !== "Accepted"`));
    const count = () => t.eval(`$("#awayNote").textContent`);
    t.check("a run is not cheating", await t.eval(`!shown("#awayNote")`));
    await t.eval(`(window.dispatchEvent(new Event("blur")), true)`); await sleep(2100);
    await t.eval(`(window.dispatchEvent(new Event("focus")), true)`);
    t.check("leaving the window is counted", await count() === "Cheat count: 1");
    // real keys, with the text of another program on the clipboard
    await command("Browser.grantPermissions", { origin: SITE.slice(0, -1), browserContextId: t.browserContextId, permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"] });
    const release = await clipboard();
    await t.eval(`navigator.clipboard.writeText("from another program")`);
    const before = await t.code();
    await t.eval(`(cm.focus(), cm.execCommand("selectAll"), true)`);
    const press = async (key, code, commands) => {
      await t.cdp("Input.dispatchKeyEvent", { type: "keyDown", key, modifiers: 2, windowsVirtualKeyCode: code, commands });
      await t.cdp("Input.dispatchKeyEvent", { type: "keyDown", key, modifiers: 2, windowsVirtualKeyCode: code, commands, autoRepeat: true });
      await t.cdp("Input.dispatchKeyEvent", { type: "keyUp", key, modifiers: 2, windowsVirtualKeyCode: code });
    };
    await press("v", 86, ["paste"]);
    t.check("Ctrl+V is blocked and counted once", await t.code() === before && await count() === "Cheat count: 2");
    await press("c", 67, ["copy"]);
    t.check("Ctrl+C is blocked and counted", await t.eval("navigator.clipboard.readText()") === "from another program" && await count() === "Cheat count: 3");
    await press("x", 88, ["cut"]);
    t.check("Ctrl+X is blocked and counted", await t.code() === before && await count() === "Cheat count: 4");
    release();
    await sleep(350);
    await t.eval(`($("#bottom").dispatchEvent(new Event("copy", { bubbles: true, cancelable: true })), $("#desc").dispatchEvent(new Event("paste", { bubbles: true, cancelable: true })), true)`);
    t.check("a menu's copy and paste outside the code are counted", await count() === "Cheat count: 6");
    await press("z", 90, ["undo"]); await press("a", 65, ["selectAll"]);
    t.check("other shortcuts are not counted", await count() === "Cheat count: 6");
    await t.type(good + "# a < b\n");
    await t.shot("assessment");
    for (const width of [1000, 901, 900, 390]) {
      await t.cdp("Emulation.setDeviceMetricsOverride", { width, height: 700, deviceScaleFactor: 1, mobile: false });
      t.check(`every button is in reach ${width} px wide`, await t.eval(`["resetBtn", "runBtn", "submitBtn", "finishBtn"].every((id) => { const r = $("#" + id).getBoundingClientRect(); return r.right <= innerWidth && [r.x + 3, r.right - 3].every((x) => document.elementFromPoint(x, r.y + r.height / 2) === $("#" + id)); })`));
    }
    await t.cdp("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
    await t.click("#finishBtn");
    t.check("one click on Finish ends nothing", await t.eval(`$("#finishBtn").textContent === "Confirm" && !!$(".CodeMirror")`));
    await t.click("#finishBtn");
    await t.until(`shown("#reportBox") && !!$("#report h1")`, 20000);
    const text = await t.eval(`$("#report").innerText`), first = await t.eval("location.search");
    t.check("the address names the report", /^\?page=code-report&challenge=621&report=\d{8}-\d{6}$/.test(first));
    t.check("the report has the problem and final result", text.includes("Task Scheduler (Medium)") && text.includes(`Accepted ${p.testcases.length} / ${p.testcases.length} tests passed`));
    t.check("it lists the submission, but not the final test", text.includes("Submissions: 1") && text.includes("Wrong Answer"));
    t.check("it has the cheat count and what it is made of", /Cheat count\s+6 left the window 1 time \([23] s\), copy 2 times, cut 1 time, paste 2 times/.test(text));
    t.check("it lists each one with its time", await t.eval(`[...$$("#report table")].at(-1).rows.length === 7`) && text.includes("Tried to paste") && /Left the window for [23] s/.test(text));
    t.check("it has the final code", text.includes("# a < b"));
    await t.shot("report");
    const file = await t.eval(`new Promise((resolve) => { const make = URL.createObjectURL; URL.createObjectURL = (b) => { b.text().then((html) => resolve({ html, name })); return make.call(URL, b); }; let name = ""; HTMLAnchorElement.prototype.click = function () { name = this.download; }; $("#downloadBtn").click(); })`);
    t.check("the file has the same content and a name of its own", /^report-task-scheduler-\d{4}-\d\d-\d\d\.html$/.test(file.name) && file.html.includes("# a &lt; b") && !file.html.includes("<script"));
    await t.eval("(setTimeout(() => location.reload()), true)"); await sleep(400);
    await t.until(`shown("#reportBox") && $("#report").innerText.includes("Submissions: 1")`);
    t.check("a reload keeps the report", true);
    await t.phone();
    t.check("the report fits a phone", await t.eval(`$("#report").scrollWidth <= $("#report").clientWidth && document.documentElement.scrollWidth <= innerWidth`));
    await t.shot("phone-report");
    await t.eval("(history.back(), true)");
    await t.until(`shown("#rules")`);
    t.check("Back does not return to the coding page", true);
    // a report made before copy and paste were counted still opens
    await t.eval(`(localStorage.setItem("report:task-scheduler:20260102-000000", JSON.stringify({ slug: "task-scheduler", title: "Old", difficulty: "Medium", started: 1, finished: 9000, away: [{ at: 2000, seconds: 5 }], submits: [], final: { status: "Accepted", passed: 1, total: 1, message: "" }, code: "" })), true)`);
    await t.open("?page=code-report&challenge=621&report=20260102-000000");
    await t.until(`$("#report").innerText.includes("left the window 1 time (5 s)")`);
    await t.open("?page=code-rules&challenge=621");
    await t.until(`shown("#rules")`);
    // a second assessment of the same problem: another report, at another address
    await t.click("#confirmBtn");
    await t.until(`!$("#gate") && !!cm`);
    await t.python();
    await t.type("class Solution:\n    pass  # second\n");
    await t.click("#finishBtn"); await t.click("#finishBtn");
    await t.until(`shown("#reportBox") && $("#report").innerText.includes("# second")`, 20000);
    t.check("another assessment has a report address of its own", await t.eval("location.search") !== first);
    await t.open(first);
    await t.until(`shown("#reportBox")`);
    t.check("the first address still shows the first report", await t.eval(`$("#report").innerText.includes("# a < b") && !$("#report").innerText.includes("# second")`));
    await t.problem(621, p.title);
    t.check("practice has no Finish button and counts nothing", await t.eval(`!shown("#finishBtn") && $("#desc").dispatchEvent(new Event("paste", { bubbles: true, cancelable: true })) && !shown("#awayNote")`));
  },

  async marker(t) {
    await t.problem(1, "Two Sum");
    await t.click("#boardBtn");
    await t.until(`shown("#board")`);
    t.check("the marker opens its tools and hides the Description tab", await t.eval(`shown("#boardTools button") && !shown("#descTab") && $("#right").inert`));
    const ink = `$("#board").getContext("2d").getImageData(0, 0, $("#board").width, $("#board").height).data.some((v, i) => i % 4 === 3 && v > 0)`;
    await t.mouse(200, 300, [260, 320], [320, 340]);
    t.check("dragging draws", await t.eval(ink));
    await t.key("z", 2, 90);
    t.check("Ctrl+Z undoes", !await t.eval(ink));
    await t.mouse(200, 300, [260, 320], [320, 340]);
    await t.click(`[data-tool="eraser"]`);
    await t.mouse(260, 320);
    t.check("the eraser removes a mark", !await t.eval(ink));
    await t.click("#boardUndo");
    t.check("Undo brings it back", await t.eval(ink));
    await t.click("#boardClear");
    t.check("Clear removes every mark", !await t.eval(ink));
    await t.click("#boardDone");
    t.check("Done returns to the page", await t.eval(`!shown("#board") && shown("#descTab") && !$("#right").inert`));
  },

  async assessment(t) {
    // the same problem in practice first, with a solution open: none of it may reach the assessment
    await t.problem(621, "Task Scheduler");
    await t.choose("1");
    await t.open("?page=code-rules&challenge=621");
    await t.until(`shown("#rules")`);
    await t.click("#confirmBtn");
    await t.until(`!$("#gate") && $("#desc h1")?.textContent === "Task Scheduler" && !!cm`);
    t.check("a named challenge opens after the rules, with no wheel", await t.page() === "code-assessment");
    t.check("it shows no links, solutions, hints, Ask AI or cheat sheet", await t.eval(`!$(".hints") && !shown("#cheatBtn") && !$$("#problemLinks a").length && !shown("#solutionSelect") && !shown("#aiBtn")`));
    t.check("it starts with the starter code", await t.code() === challenge("task-scheduler").starterCode);
    t.check("paste is blocked", await t.eval(`!cm.getWrapperElement().dispatchEvent(new Event("paste", { bubbles: true, cancelable: true }))`));
    t.check("its timer runs", await t.eval(`!!localStorage.getItem("start:task-scheduler")`));
    await t.eval(`(window.dispatchEvent(new Event("blur")), window.dispatchEvent(new Event("focus")), true)`);
    t.check("leaving the window and the paste are counted", await t.eval(`shown("#awayNote") && $("#awayNote").textContent === "Cheat count: 2"`));
    const [sx, sy] = await t.eval(`((r) => [r.x + 2, r.y + 8])($("#desc p").getBoundingClientRect())`);
    await t.mouse(sx, sy, [sx + 60, sy], [sx + 150, sy]);
    t.check("an assessment's statement cannot be selected or copied", await t.eval(`getSelection().toString() === "" && getComputedStyle($("#desc p")).userSelect === "none" && ["copy", "contextmenu", "dragstart", "selectstart"].every((e) => !$("#desc p").dispatchEvent(new Event(e, { bubbles: true, cancelable: true })))`));
    await t.python();
    await t.type(challenge("task-scheduler").solutions.at(-1).code);
    t.check("Submit works", (await t.run("#submitBtn")).startsWith("Accepted"));
    await t.click("#problemBack");
    await t.until(`shown("#rules")`);
    t.check("‹ Back returns to the rules", await t.page() === "code-rules");
  },

  async samePage(t) {   // practice and assessment of one problem without a reload between them
    await t.open("?page=code-rules&challenge=621");
    await t.until(`shown("#rules")`);
    const go = (address) => t.eval(`(history.pushState(null, "", ${JSON.stringify(address)}), window.dispatchEvent(new PopStateEvent("popstate")), true)`);
    await go("?page=code-problem&problem=621");
    await t.until(`shown("#solutionSelect")`);
    await t.choose("1");
    await t.click("#cheatBtn");
    await go("?page=code-rules&challenge=621");
    await t.until(`shown("#rules")`);
    await t.click("#confirmBtn");
    await t.until(`!$("#gate")`);
    t.check("what was opened in practice is not in the assessment", await t.code() === challenge("task-scheduler").starterCode && await t.eval(`!shown("#solutionSelect") && !shown("#aiBtn") && !shown("#cheatBtn") && !shown("#cheatSheet") && !$(".hints") && shown("#desc")`));
  },

  async wheel(t) {
    await t.open("?page=mode");
    await t.until(`shown("#modeBox")`);
    await t.click(".dial-label:nth-child(2)");
    await t.click("#modeBtn");
    await t.until(`shown("#rules")`);
    await t.click("#confirmBtn");
    await t.until(`shown("#wheelBox")`);
    t.check("the wheel spins before Begin is offered", await t.eval(`$("#beginBtn").disabled`));
    await t.until(`!$("#beginBtn").disabled`, 10000);
    const pick = await t.eval(`$("#wheelResult").textContent`);
    await t.click("#beginBtn");
    await t.until(`!$("#gate") && $("#desc h1")?.textContent === ${JSON.stringify(pick)}`);
    t.check("Begin opens the challenge the wheel picked", await t.page() === "code-assessment");
    await t.eval("(setTimeout(() => location.reload()), true)");
    await sleep(500);
    await t.until(`shown("#wheelBox") && !$("#beginBtn").disabled`, 20000);
    t.check("a reload keeps the pick", await t.eval(`$("#wheelResult").textContent`) === pick);
  },

  async data(t) {
    await t.open("");
    const r = await t.eval(`(async () => {
      const { problems } = await (await fetch("data/manifest.json")).json(), bad = [], images = new Set();
      await Promise.all(problems.map(async (p) => {
        const res = await fetch("data/challenges/" + p.slug + ".json");
        if (!res.ok) return bad.push(p.slug);
        for (const m of (await res.text()).matchAll(/\\]\\((data\\/challenges\\/images\\/[^)]+)\\)/g)) images.add(m[1]);
      }));
      await Promise.all([...images].map(async (src) => { const i = new Image(); i.src = src; try { await i.decode(); } catch (e) { bad.push(src); } }));
      return { problems: problems.length, images: images.size, bad };
    })()`);
    t.check(`all ${r.problems} challenge files and ${r.images} images load`, r.problems === 250 && r.images > 0 && !r.bad.length);
  },
};

/* ---------- run ---------- */
const names = process.argv.slice(2).length ? process.argv.slice(2) : [...new Set(["running", "judging1", "judging2", "report", "phone", ...Object.keys(GROUPS)])];
const unknown = names.filter((n) => !GROUPS[n]);
if (unknown.length) console.error("No such group: " + unknown.join(", ") + ". Groups: " + Object.keys(GROUPS).join(", "));
let passed = 0, failed = unknown.length;
const queue = names.filter((n) => GROUPS[n]);
async function lane() {
  for (let name; (name = queue.shift());) {
    const lines = [], start = Date.now();
    const check = (what, ok) => { if (ok) passed++; else { failed++; lines.push("  FAIL  " + what); } };
    let tab;
    try { tab = await openTab(check); await GROUPS[name](tab); }
    catch (e) { failed++; lines.push("  FAIL  stopped: " + e.message); }
    if (tab?.errors.length) { failed++; lines.push("  FAIL  errors in the page:\n" + tab.errors.join("\n")); }
    if (tab) await command("Target.disposeBrowserContext", { browserContextId: tab.browserContextId }).catch(() => {});
    console.log(`${lines.length ? "FAIL" : "OK  "}  ${name} (${((Date.now() - start) / 1000).toFixed(1)} s)` + (lines.length ? "\n" + lines.join("\n") : ""));
  }
}
await Promise.all([lane(), lane(), lane(), lane(), lane()]);
console.log(`${passed} passed, ${failed} failed`);
ws.close();
server.close();
chrome.removeAllListeners("exit");
await new Promise((r) => { chrome.once("exit", r); chrome.kill(); setTimeout(r, 3000); });
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) {}
process.exit(failed ? 1 : 0);
