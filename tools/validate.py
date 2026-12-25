"""Checks the challenges and the practice data before they are published.

    python -I tools/validate.py data/challenges/<slug>.json path/to/reference.py [path/to/wrong.py ...]
    python -I tools/validate.py --data

It checks the file's shape, then runs its cases through the same harness the page uses
(assets/python/harness.py) with:
  - the reference solution: every case must pass, each well inside the time limit;
  - the starter code: it must fail at least one case, so the tests can tell;
  - each wrong solution given: it must fail at least one case.
The reference and wrong solutions given here stay out of the repository. The solutions the practice
page shows are a separate thing: they are in the challenge file, under "solutions".

--data checks that data/manifest.json, data/categories.json and data/assessment.json fit
together and agree with the challenge files: every category a problem or a curve names
exists, slugs and ids are unique, every difficulty is listed, every link and AI site is complete, each
problem's id, title and difficulty match its challenge file, every challenge in the
assessment pool has a file, every image a statement shows exists, every solution has a name,
time, space and code that compiles, and sitemap.xml lists exactly the home page, the roadmap, every
category and every problem except the assessment pool's, which must not be indexed, and every
script and style sheet of the site in index.html carries the same release (?v=). It only
reads; nothing is rewritten.
Exit code 0 when everything passes.
"""
import json
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
HARNESS = os.path.join(HERE, "..", "assets", "python", "harness.py")
harness = {"__name__": "harness"}
exec(compile(open(HARNESS, encoding="utf-8").read(), HARNESS, "exec"), harness)

SPEC_KEYS = ("types", "inPlace", "design", "compare", "checker", "driver")
problems = []


def fail(msg):
    problems.append(msg)


def check_shape(ch, slug):
    need = {"id": int, "title": str, "difficulty": str, "description": list, "examples": list,
            "constraints": list, "params": list, "starterCode": str, "timeLimitMs": int, "testcases": list}
    for k, t in need.items():
        if not isinstance(ch.get(k), t):
            fail("%s must be a %s" % (k, t.__name__))
    if not ch.get("design") and not isinstance(ch.get("function"), str):
        fail("function must name the method to call")
    if ch.get("difficulty") not in ("Easy", "Medium", "Hard"):
        fail("difficulty must be Easy, Medium or Hard")
    if not all(isinstance(p, str) and p.strip() for p in ch.get("description", [])):
        fail("description must be paragraphs of text")
    for e in ch.get("examples", []):
        if not isinstance(e, dict) or not isinstance(e.get("input"), str) or not isinstance(e.get("output"), str):
            fail("each example needs input and output as text")
    if len(ch.get("examples", [])) < 2:
        fail("give at least 2 examples")
    if ch.get("compare", "exact") not in ("exact", "unordered", "unordered-deep", "float"):
        fail("compare must be exact, unordered, unordered-deep or float")
    try:
        compile(ch.get("starterCode", ""), "starter", "exec")
    except SyntaxError as e:
        fail("starterCode does not compile: %s" % e)
    check_hints(ch, fail)
    check_solutions(ch, fail)
    cases = ch.get("testcases", [])
    shown = [c for c in cases if not c.get("hidden")]
    hidden = [c for c in cases if c.get("hidden")]
    if len(shown) < 2 or len(shown) > 5:
        fail("give 2 to 5 sample cases (hidden: false); there are %d" % len(shown))
    # A problem whose only input is one small integer (n-queens: 1 <= n <= 9) cannot have 10 distinct
    # hidden cases; testing every value of that range, without a gap, is the most there can be.
    values = [c["args"][0] for c in cases if isinstance(c.get("args"), list) and len(c["args"]) == 1]
    every_input = (not ch.get("design") and len(ch.get("params", [])) == 1 and len(values) == len(cases)
                   and all(type(v) is int for v in values)
                   and sorted(values) == list(range(min(values), max(values) + 1)) if values else False)
    if len(hidden) < 10 and not every_input:
        fail("give at least 10 hidden cases; there are %d" % len(hidden))
    width = 2 if ch.get("design") else len(ch.get("params", []))
    for i, c in enumerate(cases):
        if not isinstance(c.get("args"), list) or len(c["args"]) != width:
            fail("case %d: args must be a list of %d value(s)" % (i + 1, width))
        if "expected" not in c:
            fail("case %d: expected is missing" % (i + 1))
    if len({json.dumps(c.get("args"), sort_keys=True) for c in cases}) != len(cases):
        fail("two cases have the same args")
    if not re.match(r"^[a-z0-9-]+$", slug):
        fail("the file name must be the LeetCode slug")


def check_hints(ch, report):
    """The practice page's hints: optional, a list of texts with their code between backticks."""
    hints = ch.get("hints", [])
    if not isinstance(hints, list) or not all(isinstance(h, str) and h.strip() and h.count("`") % 2 == 0 for h in hints):
        report("hints must be a list of texts, with backticks in pairs")


def check_solutions(ch, report):
    """The practice page's solutions menu: optional, each with a name of its own and code that compiles."""
    solutions = ch.get("solutions", [])
    if not isinstance(solutions, list):
        return report("solutions must be a list")
    names = [s.get("name") for s in solutions if isinstance(s, dict)]
    if len(names) != len(solutions) or len({str(n) for n in names}) != len(names):
        report("each solution must be an object with a name of its own")
    for s in solutions:
        if not isinstance(s, dict):
            continue
        for k in ("name", "time", "space", "code") + (("note",) if "note" in s else ()):
            if not isinstance(s.get(k), str) or not s[k].strip():
                report("solution %r: %s must be text" % (s.get("name"), k))
        try:
            compile(s.get("code") or "", "solution", "exec")
        except (SyntaxError, TypeError) as e:
            report("solution %r does not compile: %s" % (s.get("name"), e))


def run_all(code, ch):
    spec = {k: ch[k] for k in SPEC_KEYS if k in ch}
    spec["function"] = ch.get("function")
    harness["load_user"](code, json.dumps(spec))
    out = []
    for c in ch["testcases"]:
        t0 = time.perf_counter()
        r = json.loads(harness["run_case"](json.dumps({"args": c["args"], "expected": c["expected"]})))
        out.append((r, time.perf_counter() - t0))
    return out


def check_data():
    root = os.path.join(HERE, "..")
    load = lambda *parts: json.load(open(os.path.join(root, *parts), encoding="utf-8"))
    manifest, categories, pool = load("data", "manifest.json"), load("data", "categories.json"), load("data", "assessment.json")
    files = {f[:-5] for f in os.listdir(os.path.join(root, "data", "challenges")) if f.endswith(".json")}
    items = manifest["problems"]

    def dupes(what, values):
        for v in sorted({v for v in values if values.count(v) > 1}, key=str):
            fail("two %s have the %r" % (what, v))

    cat_slugs = [c.get("slug") for c in categories]
    for c in categories:
        for k in ("name", "slug", "x", "y", "after"):
            if k not in c:
                fail("category %r has no %s" % (c.get("name"), k))
        for s in c.get("after", []):
            if s not in cat_slugs:
                fail("category %r follows %r, which is not a category slug" % (c.get("name"), s))
    dupes("categories: name", [c.get("name") for c in categories])
    dupes("categories: slug", cat_slugs)
    dupes("problems: slug", [p.get("slug") for p in items])
    dupes("problems: id", [p["id"] for p in items if "id" in p])
    for l in manifest["links"]:
        for k in ("key", "icon", "title", "url"):
            if not l.get(k):
                fail("link %r has no %s" % (l.get("key"), k))
    dupes("ai sites: key", [a.get("key") for a in manifest.get("ai", [])])
    for a in manifest.get("ai", []):
        for k in ("key", "title", "url"):
            if not a.get(k):
                fail("ai site %r has no %s" % (a.get("key"), k))
        for k in ("url", "ask"):
            if k in a and not str(a[k]).startswith("https://"):
                fail("ai site %r: %s must start with https://" % (a.get("key"), k))
        if "ask" in a and "{prompt}" not in a["ask"]:
            fail("ai site %r: ask must contain {prompt}" % a.get("key"))
    for p in items:
        for k in ("slug", "title", "category", "difficulty"):
            if not p.get(k):
                fail("problem %r has no %s" % (p.get("slug"), k))
        if p.get("category") not in cat_slugs:
            fail("problem %r: category %r is not a category slug" % (p.get("slug"), p.get("category")))
        if p.get("difficulty") not in manifest["difficulties"]:
            fail("problem %r: difficulty %r is not in difficulties" % (p.get("slug"), p.get("difficulty")))
        if p.get("slug") in files:
            ch = load("data", "challenges", p["slug"] + ".json")
            for k in ("id", "title", "difficulty"):
                if ch.get(k) != p.get(k):
                    fail("problem %r: %s is %r, its challenge file says %r" % (p["slug"], k, p.get(k), ch.get(k)))
    for name in sorted(files):
        text = open(os.path.join(root, "data", "challenges", name + ".json"), encoding="utf-8").read()
        for src in re.findall(r"!\[[^\]]*\]\(([^)]*)\)", text):
            if not re.match(r"^data/challenges/images/[\w.-]+$", src) or not os.path.isfile(os.path.join(root, src)):
                fail("data/challenges/%s.json: image %s does not exist in data/challenges/images" % (name, src))
        check_hints(json.loads(text), lambda msg, name=name: fail("data/challenges/%s.json: %s" % (name, msg)))
        check_solutions(json.loads(text), lambda msg, name=name: fail("data/challenges/%s.json: %s" % (name, msg)))
    for name in pool:
        if name not in files:
            fail("assessment.json: %r has no challenge file" % name)
    for name in sorted(files - {p.get("slug") for p in items}):
        fail("data/challenges/%s.json is not in the manifest" % name)

    # sitemap.xml: the home page and every practice page, by the addresses the page uses, but
    # never an assessment challenge: its page is noindex, so search engines do not show it
    import xml.dom.minidom
    sitemap = xml.dom.minidom.parse(os.path.join(root, "sitemap.xml"))
    locs = [n.firstChild.data.strip() for n in sitemap.getElementsByTagName("loc")]
    site = locs[0] if locs else ""
    want = [site, site + "?page=code-practice"]
    want += [site + "?page=code-category&category=" + c.get("slug", "") for c in categories]
    address = lambda p: site + "?page=code-problem&problem=" + str(p.get("id", p.get("slug")))
    want += [address(p) for p in items if p.get("slug") not in pool]
    secret = {address(p): p.get("slug") for p in items if p.get("slug") in pool}
    for url in want:
        if url not in locs:
            fail("sitemap.xml does not list " + url)
    for url in locs:
        if url in secret:
            fail("sitemap.xml lists %s, an assessment challenge (%s)" % (url, secret[url]))
        elif url not in want:
            fail("sitemap.xml lists %s, which is not a practice page" % url)
    dupes("sitemap entries", locs)

    # cheatsheet.json: [{ title, items: [[code, meaning], ...] }]
    sheet = json.load(open(os.path.join(root, "data", "cheatsheet.json"), encoding="utf-8"))
    for s in sheet:
        rows = s.get("items") or []
        if not s.get("title") or not rows or any(len(r) != 2 or not all(isinstance(x, str) and x for x in r) for r in rows):
            fail("cheatsheet.json: section %r needs a title and [code, meaning] rows" % s.get("title"))
    dupes("cheat sheet sections", [s.get("title") for s in sheet])

    # index.html: the site's own scripts, modules and style sheet all name one release, e.g.
    # main.js?v=1.2, and the import map lists every module
    page = open(os.path.join(root, "index.html"), encoding="utf-8").read()
    assets = re.findall(r'(?:src|href)="(assets/[^"]+\.(?:js|css)[^"]*)"', page)
    modules = {os.path.relpath(os.path.join(d, f), root).replace(os.sep, "/")
               for d, _, names in os.walk(os.path.join(root, "assets", "js")) for f in names if f.endswith(".js")}
    mapped = json.loads(re.search(r'<script type="importmap">(.*?)</script>', page, re.S).group(1))["imports"]
    for m in sorted(modules - {k[2:] for k in mapped}):
        if m != "assets/js/main.js" and "/workers/" not in m:   # main.js is a script tag; runner.js starts the worker
            fail("index.html: the import map does not list " + m)
    for k, v in mapped.items():
        if k[2:] not in modules or v.split("?")[0] != k:
            fail("index.html: the import map's %s is not right" % k)
    assets += mapped.values()
    versions = {a: (re.search(r"\?v=([^&\"]+)", a) or [None, None])[1] for a in assets}
    for a, v in versions.items():
        if not v:
            fail("index.html loads %s without ?v=" % a)
    if len(set(versions.values()) - {None}) > 1:
        fail("index.html names more than one release: " + ", ".join(sorted(set(versions.values()) - {None})))

    if problems:
        print("\n".join("FAIL   " + p for p in problems))
        return 1
    print("OK     data: %d problems (%d with a challenge file), %d categories, %d in the assessment pool, %d sitemap entries, release %s" % (
        len(items), sum(p.get("slug") in files for p in items), len(categories), len(pool), len(locs), next(iter(set(versions.values())), "?")))
    return 0


def main():
    if sys.argv[1:] == ["--data"]:
        return check_data()
    if len(sys.argv) < 3:
        print(__doc__)
        return 2
    path, ref = sys.argv[1], sys.argv[2]
    slug = os.path.splitext(os.path.basename(path))[0]
    ch = json.load(open(path, encoding="utf-8"))
    check_shape(ch, slug)
    if problems:
        print("\n".join("SHAPE  " + p for p in problems))
        return 1

    budget = ch["timeLimitMs"] / 1000 / 5   # the page runs Python in WebAssembly, several times slower
    for i, (r, secs) in enumerate(run_all(open(ref, encoding="utf-8").read(), ch)):
        c = ch["testcases"][i]
        if not r["ok"]:
            fail("reference, case %d: error\n%s" % (i + 1, r["error"]))
        elif not r["pass"]:
            fail("reference, case %d: got %s, expected %s" % (i + 1, json.dumps(r["result"])[:200], json.dumps(c["expected"])[:200]))
        elif secs > budget:
            fail("reference, case %d: %.2f s, over %.2f s (a fifth of the time limit)" % (i + 1, secs, budget))

    starter = run_all(ch["starterCode"], ch)
    if all(r["ok"] and r["pass"] for r, _ in starter):
        fail("the starter code passes every case: the tests cannot tell")
    for wrong in sys.argv[3:]:
        res = run_all(open(wrong, encoding="utf-8").read(), ch)
        if all(r["ok"] and r["pass"] for r, _ in res):
            fail("%s passes every case: add cases it fails" % os.path.basename(wrong))

    if problems:
        print("\n".join("FAIL   " + p for p in problems))
        return 1
    print("OK     %s: %d cases (%d hidden), reference passes, starter%s fail" % (
        slug, len(ch["testcases"]), sum(1 for c in ch["testcases"] if c.get("hidden")),
        " and wrong solutions" if sys.argv[3:] else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
