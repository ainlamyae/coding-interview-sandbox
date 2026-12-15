"use strict";
/* The marker board: a transparent sheet over the coding page, to draw on the problem.
   Marks that start on the problem text belong to it and scroll with it; the others stay where
   they are on the page. Each problem keeps its marks until the page is reloaded; Done hides
   them and Marker shows them again. */
const Board = (() => {
  const el = (id) => document.getElementById(id);
  const canvas = el("board"), tools = el("boardTools"), button = el("boardBtn"), desc = el("desc");
  const under = [desc, el("gv"), el("right")];   // what the board covers: all but the bar with its tools
  const ctx = canvas.getContext("2d");
  const sheets = new Map();   // problem name → { marks, past }; past holds the earlier lists of marks
  let sheet = { marks: [], past: [] };
  let tool = "red";           // a marker's color (a color name of styles.css), or "eraser"
  let drawing = null;         // while the pointer is down: { before, mark }
  const WIDTH = 3, REACH = 10;

  // where a mark's own (0, 0) is on the screen
  function origin(mark) {
    if (!mark.onText) return [0, 0];
    const r = desc.getBoundingClientRect();
    return [r.left, r.top - desc.scrollTop];
  }

  function draw() {
    const dpr = window.devicePixelRatio || 1, w = window.innerWidth, h = window.innerHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.lineWidth = WIDTH; ctx.lineCap = ctx.lineJoin = "round";
    const colors = getComputedStyle(document.documentElement), text = desc.getBoundingClientRect();
    for (const mark of sheet.marks) {
      const [ox, oy] = origin(mark);
      ctx.save();
      // text scrolled out of its pane takes its marks with it
      if (mark.onText) { ctx.beginPath(); ctx.rect(0, text.top, w, text.height); ctx.clip(); }
      ctx.strokeStyle = colors.getPropertyValue("--" + mark.color);
      ctx.beginPath();
      ctx.moveTo(mark.points[0][0] + ox, mark.points[0][1] + oy);
      // the 0.01 makes a single click a dot
      for (const [x, y] of mark.points) ctx.lineTo(x + ox + 0.01, y + oy);
      ctx.stroke();
      ctx.restore();
    }
    el("boardUndo").disabled = !sheet.past.length;
    el("boardClear").disabled = !sheet.marks.length;
  }

  // the distance from (x, y) to the line between a and b
  function distance(x, y, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / len)) : 0;
    return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy);
  }
  function touches(mark, x, y) {
    const [ox, oy] = origin(mark), p = mark.points;
    return p.some((b, i) => distance(x - ox, y - oy, p[Math.max(0, i - 1)], b) <= REACH);
  }

  function extend(e) {
    if (drawing.mark) {
      const [ox, oy] = origin(drawing.mark);
      drawing.mark.points.push([e.clientX - ox, e.clientY - oy]);
    } else {
      sheet.marks = sheet.marks.filter((m) => !touches(m, e.clientX, e.clientY));
    }
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drawing) return;
    canvas.setPointerCapture(e.pointerId);
    drawing = { id: e.pointerId, before: sheet.marks, mark: null };
    if (tool !== "eraser") {
      const r = desc.getBoundingClientRect();
      const onText = e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
      drawing.mark = { color: tool, onText, points: [] };
      sheet.marks = sheet.marks.concat(drawing.mark);
    }
    extend(e);
    draw();
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drawing || e.pointerId !== drawing.id) return;
    const steps = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (steps.length ? steps : [e]).forEach(extend);
    draw();
  });
  // one press of the pointer is one step for Undo, however many marks it erased
  function finish() {
    if (!drawing) return;
    if (sheet.marks.length !== drawing.before.length) sheet.past.push(drawing.before);
    drawing = null;
    draw();
  }
  ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) =>
    canvas.addEventListener(t, (e) => { if (drawing && e.pointerId === drawing.id) finish(); }));

  // the board covers the page, so it passes the mouse wheel on to the problem text
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    if (e.ctrlKey || e.clientX >= desc.getBoundingClientRect().right) return;
    desc.scrollTop += e.deltaMode === 1 ? e.deltaY * 20 : e.deltaY;
  }, { passive: false });
  canvas.addEventListener("contextmenu", (e) => e.preventDefault());

  function undo() {
    if (drawing || !sheet.past.length) return;
    sheet.marks = sheet.past.pop();
    draw();
  }
  function clear() {
    if (drawing || !sheet.marks.length) return;
    sheet.past.push(sheet.marks);
    sheet.marks = [];
    draw();
  }
  function choose(name) {
    tool = name;
    tools.querySelectorAll("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tool === name));
  }

  function show(on) {
    canvas.hidden = tools.hidden = !on;
    el("descTab").hidden = on;                    // its room goes to the tools
    el("problemBar").classList.toggle("drawing", on);
    button.setAttribute("aria-pressed", on);
    under.forEach((e) => { e.inert = on; });      // nothing under the board can be clicked or typed in
  }
  function open() {
    show(true);
    draw();
  }
  function close() {
    if (canvas.hidden) return;
    finish();
    show(false);
  }
  // the problem now shown: puts the board away and takes that problem's marks
  function use(name) {
    close();
    if (!sheets.has(name)) sheets.set(name, { marks: [], past: [] });
    sheet = sheets.get(name);
  }

  button.addEventListener("click", () => (canvas.hidden ? open() : close()));
  el("boardUndo").addEventListener("click", undo);
  el("boardClear").addEventListener("click", clear);
  el("boardDone").addEventListener("click", close);
  tools.querySelectorAll("[data-tool]").forEach((b) => b.addEventListener("click", () => choose(b.dataset.tool)));
  desc.addEventListener("scroll", () => { if (!canvas.hidden) draw(); });
  window.addEventListener("resize", () => { if (!canvas.hidden) draw(); });
  window.addEventListener("popstate", close);
  document.addEventListener("keydown", (e) => {
    if (canvas.hidden) return;
    if (e.key === "Escape") close();
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z") { e.preventDefault(); undo(); }
  });
  choose(tool);
  return { use, close };
})();
