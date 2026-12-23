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
import { esc, versioned } from "./utils.js";

export let PRACTICE = { difficulties: [], links: [], ai: [], categories: [], problems: [] };

export async function loadPractice() {
  const get = async (path) => {
    const res = await fetch(versioned(path));
    if (!res.ok) throw new Error(path + ": HTTP " + res.status);
    return res.json();
  };
  const [manifest, categories] = await Promise.all([get("data/manifest.json"), get("data/categories.json")]);
  PRACTICE = { ...manifest, categories };
}

export const problemsIn = (category) => PRACTICE.problems.filter((p) => p.category === category.slug);
export const categoryBySlug = (slug) => PRACTICE.categories.find((c) => c.slug === slug);
export const categoryOf = (problem) => PRACTICE.categories.find((c) => c.slug === problem.category);
export const problemBySlug = (slug) => PRACTICE.problems.find((p) => p.slug === slug);
// a problem's name in an address: its id, or its slug when it has no challenge file yet
export const problemKey = (p) => (p.id != null ? String(p.id) : p.slug);
export const problemByKey = (key) => PRACTICE.problems.find((p) => problemKey(p) === key);

export async function listChallenges() {
  const res = await fetch(versioned("data/assessment.json"));
  if (!res.ok) throw new Error("data/assessment.json: HTTP " + res.status);
  return res.json();
}
// a challenge's title, as the manifest gives it; made from its slug if the manifest did not load
export const prettyName = (slug) => (problemBySlug(slug) || {}).title ||
  slug.split(/[-_]/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");

// An assessment's challenge is named in addresses by its id (the LeetCode number), as a practice
// problem is; inside the page it stays its name, the file name the wheel and the loader use.
// A name the manifest does not know is kept as it is.
export const challengeToKey = (name) => { const p = name && problemBySlug(name); return p ? problemKey(p) : name; };
export const keyToChallenge = (key) => { const p = key && problemByKey(key); return p ? p.slug : key; };

// a link's url for a problem: {field} replaced by that field, or null when the problem has none
const linkUrl = (l, p) => {
  let missing = false;
  const url = l.url.replace(/\{(\w+)\}/g, (_, k) => (p[k] != null ? encodeURIComponent(p[k]) : ((missing = true), "")));
  return missing ? null : url;
};
// a problem's link buttons, as the manifest's "links" lists them
export const problemLinks = (p) => PRACTICE.links.map((l) => [l, linkUrl(l, p)]).filter(([, url]) => url).map(([l, url]) =>
  `<a class="row-link" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(l.title)}" aria-label="${esc(l.title)}">${esc(l.icon)}</a>`).join("");
