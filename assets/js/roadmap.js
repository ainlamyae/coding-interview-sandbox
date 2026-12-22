/* The practice pages' data, so a problem, a category or a link button is added there with no
   code change (python -I tools/validate.py --data checks them):
     data/manifest.json    { difficulties, links, ai, problems }
       difficulties: their order in the summaries
       links:        [{ key, icon, title, url }]: each problem's buttons; url is filled in from the
                     problem's fields, e.g. {slug}
       ai:           [{ key, title, url, ask }]: the sites of the "Ask AI" menu; ask is the address
                     that takes the question as {prompt}, left out when the site has none
       problems:     [{ id, slug, title, category, difficulty, minutes, youtube }], in list order;
                     id is the LeetCode number, which names the problem in its page's address
     data/categories.json  [{ name, slug, x, y, after }]: the roadmap's boxes, x and y their
                     place on the map, after the slugs of the categories they follow */
let PRACTICE = { difficulties: [], links: [], ai: [], categories: [], problems: [] };

async function loadPractice() {
  const get = async (path) => {
    const res = await fetch(versioned(path));   // versioned: see app.js
    if (!res.ok) throw new Error(path + ": HTTP " + res.status);
    return res.json();
  };
  const [manifest, categories] = await Promise.all([get("data/manifest.json"), get("data/categories.json")]);
  PRACTICE = { ...manifest, categories };
}

const problemsIn = (category) => PRACTICE.problems.filter((p) => p.category === category.slug);
const categoryBySlug = (slug) => PRACTICE.categories.find((c) => c.slug === slug);
const categoryOf = (problem) => PRACTICE.categories.find((c) => c.slug === problem.category);
const problemBySlug = (slug) => PRACTICE.problems.find((p) => p.slug === slug);
// a problem's name in an address: its id, or its slug when it has no challenge file yet
const problemKey = (p) => (p.id != null ? String(p.id) : p.slug);
const problemByKey = (key) => PRACTICE.problems.find((p) => problemKey(p) === key);

/* Draws the map into `svg`: a box per category with its name and problem count, and a curve
   from each category to the ones that follow it. Each box is a link to hrefOf(category), so it
   opens with a click or Enter, and in a new tab with Ctrl or the middle button.
   Sizes are in the map's own units. */
function drawRoadmap(svg, hrefOf) {
  const ns = "http://www.w3.org/2000/svg";
  const make = (tag, attrs, parent) => {
    const el = document.createElementNS(ns, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    parent.appendChild(el);
    return el;
  };
  const cats = PRACTICE.categories;
  svg.innerHTML = "";
  if (!cats.length) return;
  const W = 210, W_LONG = 254, H = 56, SQUASH = 0.55, PAD = 10, RX = 12;
  const width = (c) => (c.name.length > 21 ? W_LONG : W);
  const bySlug = Object.fromEntries(cats.map((c) => [c.slug, c]));
  const at = (c) => ({ x: c.x, y: c.y * SQUASH });
  const pts = cats.map(at);
  const minX = Math.min(...pts.map((p) => p.x)) - W_LONG / 2 - PAD;
  const minY = Math.min(...pts.map((p) => p.y)) - H / 2 - PAD;
  const maxX = Math.max(...pts.map((p) => p.x)) + W_LONG / 2 + PAD;
  const maxY = Math.max(...pts.map((p) => p.y)) + H / 2 + PAD;
  svg.setAttribute("viewBox", `${minX} ${minY} ${maxX - minX} ${maxY - minY}`);

  for (const c of cats) {
    const to = at(c);
    for (const slug of c.after || []) {
      if (!bySlug[slug]) continue;
      const from = at(bySlug[slug]), y1 = from.y + H / 2, y2 = to.y - H / 2, mid = (y1 + y2) / 2;
      make("path", { d: `M${from.x} ${y1} C${from.x} ${mid} ${to.x} ${mid} ${to.x} ${y2}` }, svg);
    }
  }
  for (const c of cats) {
    const { x, y } = at(c), w = width(c), n = problemsIn(c).length;
    const a = make("a", { href: hrefOf(c), "data-nav": "", "aria-label": `${c.name}: ${n} problems` }, svg);
    make("rect", { x: x - w / 2, y: y - H / 2, width: w, height: H, rx: RX }, a);
    make("text", { x, y: y - 4 }, a).textContent = c.name;
    make("text", { class: "count", x, y: y + 18 }, a).textContent = `${n} problems`;
  }
}
