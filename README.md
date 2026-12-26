<div align="center">

<img src="assets/img/icon-192.png" alt="Coding Interview Sandbox logo" width="96" height="96">

# Coding Interview Sandbox

**A LeetCode-style Python coding assessment that runs entirely in the browser.**
No server, no database, no API keys. Host it on GitHub Pages.

[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Static site](https://img.shields.io/badge/site-static-blue)
![Python 3](https://img.shields.io/badge/python-3%20(Pyodide)-yellow)

[Live demo](https://ainlamyae.github.io/coding-interview-sandbox/) · [Add a challenge](#adding-a-challenge) · [Deploy](#deployment)

</div>

---

## Table of contents

- [Overview](#overview)
- [Features](#features)
- [Quick start](#quick-start)
- [Offline use](#offline-use)
- [How it works](#how-it-works)
- [Using it in an interview](#using-it-in-an-interview)
- [Challenge bank](#challenge-bank)
- [Adding a challenge](#adding-a-challenge)
- [Challenge file reference](#challenge-file-reference)
- [Project structure](#project-structure)
- [Deployment](#deployment)
- [Security and limitations](#security-and-limitations)
- [Browser support](#browser-support)
- [Contributing](#contributing)
- [Acknowledgements](#acknowledgements)
- [License](#license)

## Overview

Coding Interview Sandbox gives a candidate a familiar problem-solving screen: the problem statement on the left, a Python editor on the top right, and the test cases and results on the bottom right. The candidate writes a solution, runs it against the sample cases, and submits it against a larger set of hidden cases.

Everything is static files. Python runs in the candidate's browser through [Pyodide](https://pyodide.org) (CPython compiled to WebAssembly), so the project can be hosted for free and needs no backend.

## Features

- **Familiar layout:** problem, editor and results in three resizable panes (40% description and 60% code by default).
- **Indent guides:** the editor draws a thin vertical line at each indent level (every four spaces or one Tab), as on LeetCode. The lines continue through blank lines inside a block, so Python's indentation is easy to see.
- **Real Python 3:** the candidate's code runs in a Web Worker, so an endless loop is stopped and reported as Time Limit Exceeded.
- **Run and Submit:** Run tests the sample cases. Submit also runs the hidden cases.
- **Clear verdicts:** Accepted, Wrong Answer, Runtime Error, Time Limit Exceeded and Compile Error, with input, output, expected value and stdout.
- **Two modes, four steps each:** Assessment goes dial → rules → wheel → coding, then a report; Practice goes dial → roadmap → problem list → coding. Every page after the dial has **‹ Back** at its top left, in the same place as in the coding view.
- **Mode selector:** the site opens on a rotary dial with three positions: Off on the left, Assessment on top and Practice at the bottom. Turn it by clicking a label, clicking the knob, dragging it or with the arrow keys; Continue (or Enter) opens the chosen mode. Off chooses nothing.
- **Practice roadmap:** the NeetCode 250 as NeetCode's map of 18 categories, each with its number of problems (250 in all: Easy 60, Medium 155, Hard 35). No progress is kept.
- **Search and filters:** the search box on the roadmap page finds any of the 250 problems by name or LeetCode number, e.g. `two sum` or `1863`. All, Easy, Medium and Hard narrow the results and every category list. The search is part of the address, so Back and a reload return to it.
- **Phone layout:** on a phone or in a narrow window (900 px or less) the coding page shows one pane at a time, Problem, Code or Result, with Run and Submit always at the bottom; the roadmap becomes a list of categories.
- **Assessment report:** **Finish**, beside Submit in an assessment, tests the final code and opens a report: problem, result, time used, every submission, the cheat count, and the code. **Download report** saves it as one HTML file to send or print. Every report has its own address, which always shows that report in the browser that took the assessment. It is sent nowhere.
- **Cheat count:** in an assessment, every time the candidate leaves the window, and every try to copy, cut or paste (keys or menus, anywhere on the page), is counted. The total is shown in red in the editor's bar, and the report lists each one with its time. Copy and paste are also blocked. What was copied or pasted is not kept.
- **Problem lists:** a category opens its problems with the columns of the ledger's LeetCode tracker: #, Problem, Difficulty, Duration (the length of NeetCode's video) and the links 🎥 YouTube video, 📄 NeetCode page and 🔗 LeetCode problem.
- **Practice coding:** a problem opens in the same coding view as the assessment, with its links, a count-up timer, and selecting, copying and pasting allowed everywhere, the statement included. All 250 problems have a statement, tests and solutions.
- **Solutions menu:** 874 NeetCode solutions, usually two to five per problem. In practice, a menu at the right of the editor's bar opens any of the problem's solutions (Brute Force, Depth First Search, Dynamic Programming and so on) in the editor, to read, change and run. Hover for its time and space complexity; a note marks the ones that may exceed a limit on the largest tests. Your own code is kept: **My Code** brings it back. Changes made to a solution are not saved, and Reset restores its original text. The menu is not shown in an assessment.
- **Hints:** in practice, NeetCode's hints for the problem (two to five) are under its description, each closed until it is clicked. They are not shown in an assessment.
- **Ask AI:** in practice, a menu beside Submit opens ChatGPT, Claude, Gemini, Perplexity, Grok, Copilot or DeepSeek in a new tab with a question made of the problem and the code in the editor. No API key is needed; you use your own account on that site. The question is also copied, because some sites (marked **paste**) cannot take it from a link: paste it there with Ctrl+V. The menu is not shown in an assessment.
- **Cheat sheet:** in practice, 📘 beside the marker shows a Python cheat sheet over the problem text: syntax, built-ins, data structures, common patterns, pitfalls and Big-O. The editor stays usable. Click 📘 again, Description, or press Esc to close it. The button is not shown in an assessment.
- **Marker board:** 🖍️ in the coding page's top bar, at the right end after the other buttons, in both modes, lays a transparent sheet over the page to draw on the problem. Its tools open beside it: four marker colors, Eraser, Undo (Ctrl+Z), Clear and Done (or Esc). Marks on the problem text scroll with it. Each problem keeps its marks until the page is reloaded; they are not saved.
- **Assessment gate:** a rules page the candidate must accept, then the coding page in full-screen mode.
- **Stays in full screen:** clicking Run or Submit does not take the page out of full screen. If the browser (for example Safari on macOS) leaves full screen anyway, the page asks for it again straight away, with no message.
- **Challenge wheel:** an assessment without a challenge name spins a wheel that picks one at random. A reload, or ‹ Back from the coding page, returns to the wheel stopped on the same pick; agreeing to the rules again spins again. The wheel page always shows ‹ Back, also while it spins.
- **Fixed challenge links:** `?challenge=<id>` (the LeetCode number) opens one specific challenge, with no wheel; a link naming the challenge still works and is rewritten to its number.
- **Page in the address, with working Back and Forward:** every step has its own address and history entry, and its own tab title. See [Addresses](#addresses).
- **Challenge bank:** each challenge is one JSON file with its statement, tests and solutions, and its images are in the folder beside it. Adding one needs no code change.
- **Protected statement:** in an assessment the problem text cannot be selected, copied or dragged. Practice allows all of it.
- **Works offline:** one script downloads the editor, Python and the videos, and runs the app with no Internet. See [Offline use](#offline-use).
- **Search-ready:** meta tags, Open Graph and Twitter cards, JSON-LD, `robots.txt`, `sitemap.xml`, favicon set and a web manifest.

## Quick start

**Prerequisite:** any static file server. Python 3 is enough.

```bash
git clone https://github.com/ainlamyae/coding-interview-sandbox.git
cd coding-interview-sandbox
python -m http.server 8000
```

Open <http://localhost:8000>.

> Opening `index.html` by double-clicking it does not work. Browsers block `fetch` on `file://`, so the challenge files cannot load. Always serve the folder.

## Offline use

`tools/offline.py` downloads what the page normally takes from the Internet (the editor, Python and the 250 YouTube videos) and then runs the app without a connection.

**1. Install what the download needs** (once): Python 3, ffmpeg, and Node.js or Deno. On Windows:

```bash
winget install Gyan.FFmpeg
winget install OpenJS.NodeJS
```

**2. Download everything** (once, with Internet). It is about 3 GB and can take a few hours. Stop it at any time with Ctrl+C; the same command continues where it stopped and retries what failed.

```bash
python -I tools/offline.py download
```

**3. Use the app** (any time, no Internet). This opens <http://localhost:8765> and needs only Python 3.

```bash
python -I tools/offline.py serve
```

`python -I tools/offline.py status` shows what is downloaded and what is missing.

| Option of `download` | Effect |
| --- | --- |
| `--first <category>` | Starts with one category, then does the rest, e.g. `--first 2-d-dynamic-programming`. The names are the slugs in `data/categories.json` |
| `--limit <n>` | Fetches at most `n` videos now |
| `--height <pixels>` | Largest video height: 480 by default, 360 for smaller files, 720 for sharper ones. Videos already downloaded are kept; delete one to fetch it at another size |
| `--jobs <n>` | Videos downloaded at the same time: 2 by default. More can make YouTube refuse downloads |
| `--no-videos` | Only the editor and Python |
| `--cookies-from-browser <browser>` | Uses that browser's YouTube sign-in, for when YouTube asks to confirm you are not a bot |

- **Video names:** each video is named like its challenge file: `offline/videos/two-sum.mp4` for `data/challenges/two-sum.json`.
- **Differences offline:** 🎥 plays the local video, or opens YouTube if it is not downloaded yet. The NeetCode and LeetCode buttons and the Ask AI menu are left out because they need Internet. Code saved at another address, such as the live site or port 8000, does not appear here. If port 8765 is taken, use `serve --port <number>`.
- **Keep `offline/` out of the repository:** git ignores it. The videos belong to their authors and are for your own offline use, subject to YouTube's terms.

## How it works

```
 Browser
 ├── index.html ── assets/js/main.js       starts the app; imports:
 │                   core/                 shared state, data lists, addresses, full screen
 │                   modes/                dial, assessment, practice
 │                   coding/               problem, editor, runs, results, menus, marker
 │                 fetch ─► data/challenges/*.json   problem, starter code, tests, solutions
 │
 └── Web Worker ── assets/js/workers/pyodide-worker.js
                   └── Pyodide (from CDN, or offline/) + assets/python/harness.py
                       runs the candidate's code once per test case
```

1. The page loads a challenge JSON file.
2. On Run or Submit, the editor code and the test arguments are sent to a Web Worker.
3. `harness.py` executes the code, calls `Solution.<function>(*args)` for each case, and captures the return value and stdout.
4. The page compares each result with the expected value and shows the verdict.
5. If a test takes longer than `timeLimitMs`, the worker is stopped and replaced with a fresh one.

Candidates write a `class Solution` with the method named in the challenge, the same as on LeetCode. A plain top-level function with the same name also works.

## Using it in an interview

1. Send the candidate a link.
   - `https://ainlamyae.github.io/coding-interview-sandbox/` opens the mode dial; Assessment then spins the wheel and picks a challenge.
   - `https://ainlamyae.github.io/coding-interview-sandbox/?page=code-rules&challenge=621` (Task Scheduler) opens the rules of that challenge, skipping the dial and the wheel.
2. The candidate accepts the assessment guidelines. On **Begin** (or at once for a fixed challenge) the coding page opens in full screen; the rules and the wheel stay in a normal window.
3. The candidate writes the solution, uses Run on the samples, and Submit for the full test set.
4. The result panel shows the verdict and the number of passed tests. The editor keeps the code in the browser, so a refresh does not lose it.
5. The candidate presses **Finish** twice, then **Download report**, and sends you the file. Run its code again to confirm the result: a candidate could edit the file.

## Addresses

Every step of both modes has an address of its own:

| Step | Assessment | Practice |
| --- | --- | --- |
| 1 | `?page=mode` (the dial) | `?page=mode` (the dial) |
| 2 | `?page=code-rules` (the rules) | `?page=code-practice` (the roadmap) |
| 3 | `?page=code-selection` (the wheel) | `?page=code-category&category=<slug>`, e.g. `graphs`, `1-d-dynamic-programming` |
| 4 | `?page=code-assessment&challenge=<id>` | `?page=code-problem&problem=<LeetCode number>`, e.g. `1` (Two Sum) |
| 5 | `?page=code-report&challenge=<id>&report=<time>` (one report, e.g. `20261226-132530`) | |

- Each step is a new history entry, so the browser's Back and Forward move through the steps. **‹ Back** at the top left does the same: it is the browser's Back when the page was opened from the step before, and opens that step otherwise (after a link was opened directly).
- Roadmap boxes and problem names are links: Ctrl-click or the middle button opens them in a new tab, and their address can be copied.
- A reload, or an address opened directly, shows the same page. An address that cannot be shown as it is changes in place to the nearest one: an unknown page opens the dial, an unknown category or problem the roadmap.
- The roadmap also takes `&search=<text>`, and the search and a category take `&difficulty=<Easy, Medium or Hard>`.
- An assessment cannot be resumed from an address, because full screen needs the candidate's click on **Begin** (or **I Agree and Begin** for a fixed challenge). `?page=code-selection` and `?page=code-assessment&challenge=<id>` open the rules of that challenge, and Back or Forward during an assessment reloads the page at that address. The code and the timer are kept, so agreeing again continues where the candidate was.

## Challenge bank

Everything the site offers is in `data/`: three lists, the cheat sheet, and `data/challenges/` with one file per problem and their images in `data/challenges/images/`. The page loads the lists once, the cheat sheet when it is first opened, and each challenge file only when its problem is opened. The roadmap, the problem lists and the link buttons are drawn from them, with nothing hard-coded in the page, so a problem, a category or a link type is added by editing them:

- **`manifest.json`: the problems.** `{ "difficulties", "links", "ai", "problems" }`:
  - `difficulties`: their order in the summaries;
  - `links`: the buttons of each problem, `{ "key", "icon", "title", "url" }`, where `url` is filled in from the problem's fields, e.g. `https://leetcode.com/problems/{slug}/`;
  - `ai`: the sites of the Ask AI menu, `{ "key", "title", "url", "ask" }`: `ask` is the address that takes the question as `{prompt}`; leave it out for a site that has none;
  - `problems`: in list order, `{ "id", "slug", "title", "category", "difficulty", "minutes", "youtube" }`: `id` is the LeetCode number (used in addresses), `category` a category's slug, `youtube` the video's id. A problem added without a challenge file opens with its links and an editor only.
- **`categories.json`: the roadmap**, `[{ "name", "slug", "x", "y", "after" }]`: `x` and `y` place the box on the map, `after` lists the slugs of the categories it follows (drawn as curves).
- **`assessment.json`: the assessment wheel's pool**, a list of challenge slugs.
- **`cheatsheet.json`: the cheat sheet**, `[{ "title", "items": [["code", "meaning"]] }]`, in the order shown.

`python -I tools/validate.py --data` checks all three lists against the challenge files: every category a problem or a curve names exists, slugs and ids are unique, every difficulty is listed, every link and AI site is complete, each problem's `id`, `title` and `difficulty` match its challenge file, every challenge in the pool has a file, every image a statement shows exists, every solution is complete and compiles, and `sitemap.xml` lists every practice page except the assessment challenges. It only reads. Run it after adding or changing a challenge or a problem.

Each challenge file has a few sample cases and a larger set of hidden edge cases, including maximum-size inputs. The expected answers were computed with reference solutions, which are kept out of the repository.

The solutions shown in practice are separate from those: they are NeetCode's, 874 in all, stored in the challenge files. Each was run on its problem's cases in Pyodide: none gives a wrong answer, and one that is too slow or recurses too deeply for some cases carries a `note`. Anyone can read them, including those of the assessment challenges.

## Adding a challenge

1. Write `data/challenges/<slug>.json`, named by the problem's LeetCode slug (see the reference below; copy an existing file to start). Write the statement in your own words. Put its images, if any, in `data/challenges/images/` as `<slug>-<n>.png` or `.jpg`, and its `solutions`, if any, in the order the menu should show them.
2. Check it with a reference solution and a wrong one, kept outside the repository:
   `python -I tools/validate.py data/challenges/<slug>.json path/to/reference.py path/to/wrong.py`
   It checks the file's shape and runs every case through the page's own harness: the reference must pass every case well within the time limit, and the starter code and the wrong solution must each fail at least one. It does not run the file's own `solutions`, only checks that they are complete and compile: try them in the page.
3. Add its entry to `data/manifest.json` (`id`, `title` and `difficulty` as in the file, plus `slug`, `category`, `minutes`, `youtube`) and, unless it is an assessment challenge, its address to `sitemap.xml` (`?page=code-problem&amp;problem=<id>`), then run `python -I tools/validate.py --data`.
4. For the assessment wheel, also add its slug to `data/assessment.json`, and keep it out of `sitemap.xml`: its practice page is marked `noindex`, so search engines do not show it.
5. Open `http://localhost:8000/?page=code-problem&problem=<id>` (the challenge file's `id`) and try it.

## Challenge file reference

```jsonc
{
  "id": 252,                            // LeetCode problem number
  "title": "Meeting Rooms",
  "difficulty": "Easy",
  "description": ["Paragraph with `code` and **bold**."],
  "examples": [
    { "input": "intervals = [[7,10],[2,4]]", "output": "true", "explanation": "optional" }
  ],
  "constraints": ["`0 <= intervals.length <= 10^4`"],
  "followUp": "Optional note shown under the constraints.",
  "function": "canAttendMeetings",      // method the candidate implements
  "params": ["intervals"],              // parameter names, used to label inputs
  "starterCode": "class Solution:\n    def canAttendMeetings(self, intervals):\n        pass\n",
  "timeLimitMs": 5000,                  // limit per test case
  "hints": ["Sort by `start` first."],  // optional: the practice page's hints
  "solutions": [                        // optional: the practice page's solutions menu
    { "name": "Sorting", "time": "O(n log n)", "space": "O(n)", "code": "class Solution:\n    ..." }
  ],
  "testcases": [
    { "args": [[[7,10],[2,4]]], "expected": true, "hidden": false },
    { "args": [[]],             "expected": true, "hidden": true }
  ]
}
```

| Field | Required | Meaning |
| --- | --- | --- |
| `id`, `title`, `difficulty` | yes | LeetCode number, heading, and Easy, Medium or Hard (shown beside the title) |
| `description`, `examples`, `constraints` | yes | Statement text. Backticks and `**bold**` are supported. An image is `![alt](data/challenges/images/<slug>-<n>.png)`: a paragraph of its own in `description`, or at the start of an example's `explanation`, which shows it above that example's input |
| `function`, `params` | yes | Method name and parameter names (a design problem has no `function`, and its params are `["operations", "arguments"]`) |
| `starterCode` | yes | Initial editor content |
| `testcases` | yes | `args` is the list of arguments, `expected` the answer, `hidden` marks cases that run only on Submit |
| `timeLimitMs` | no | Limit per test case. Default 5000 |
| `hints` | no | The hints under the description in practice, in order. Backticks are supported. `python -I tools/hints.py` adds NeetCode's to every file |
| `solutions` | no | The solutions menu in practice, in order: `name` (unique), `time`, `space`, `code`, and an optional `note` shown after the name, e.g. `may exceed the time limit` |
| `followUp` | no | Extra note under the constraints |

How an answer is produced and checked (all optional; `assets/python/harness.py` describes each):

| Field | Meaning |
| --- | --- |
| `compare` | `"exact"` (default), `"unordered"` (a list in any order), `"unordered-deep"` (a list of lists, both in any order) or `"float"` (within 1e-5) |
| `types` | `{ "args": [...], "return": ... }` one entry per argument, `null` for a plain value: turns JSON into LeetCode's `ListNode`, `TreeNode` or graph `Node` and back: a list is `[1,2,3]`, a tree is LeetCode's level order `[3,9,20,null,null,15,7]`, a graph an adjacency list. `"float"` keeps a whole number such as `2.0` a float (JavaScript would send it as `2`) |
| `inPlace` | the index of the argument the method changes; that argument after the call is the answer |
| `design` | `true` for a class-design problem: `args` is `[operations, arguments]`, as on LeetCode, and the answer is the list of what each call returned |
| `checker` | Python source defining `check(args, result, expected)`, for problems with more than one right answer |
| `driver` | Python source defining `run(ns, method, args)`, for interactive APIs and anything else |

The harness gives the candidate's code what LeetCode's Python 3 has in scope: `typing`, `collections`, `heapq`, `bisect`, `math`, `itertools`, `functools`, and the classes `ListNode`, `TreeNode` and `Node`.

## Project structure

```
.
├── index.html                  application page
├── 404.html                    not-found page
├── favicon.ico                 favicon
├── site.webmanifest            web app manifest
├── robots.txt                  crawler rules
├── sitemap.xml                 sitemap: the home page and every practice page but the assessment challenges
├── LICENSE                     MIT license
├── LICENSE-NEETCODE            MIT license of the NeetCode solutions and hints
├── README.md
├── .editorconfig
├── .gitignore
├── .nojekyll                   serve files as they are on GitHub Pages
├── assets/
│   ├── css/styles.css          styles
│   ├── js/
│   │   ├── main.js             starts the app
│   │   ├── core/               what every page needs
│   │   │   ├── state.js        the problem on the page and other shared values
│   │   │   ├── utils.js        small helpers, browser storage
│   │   │   ├── catalog.js      practice data: manifest, categories, link buttons
│   │   │   ├── router.js       pages, addresses, Back and Forward
│   │   │   └── fullscreen.js   full screen
│   │   ├── coding/             the coding page
│   │   │   ├── problem.js      loads and shows a problem
│   │   │   ├── editor.js       code editor, indent guides
│   │   │   ├── runner.js       Run and Submit
│   │   │   ├── results.js      Testcase and Test Result tabs
│   │   │   ├── solutions.js    solutions menu, Reset
│   │   │   ├── ask-ai.js       Ask AI menu
│   │   │   ├── cheat-sheet.js  Python cheat sheet
│   │   │   ├── board.js        marker board
│   │   │   ├── timer.js        timer
│   │   │   └── panes.js        resizable panes, and one at a time on a phone
│   │   ├── modes/              the pages before the coding page
│   │   │   ├── gate.js         shows one page at a time, with its title and ‹ Back
│   │   │   ├── home.js, dial.js            mode dial
│   │   │   ├── assessment.js, wheel.js     rules, challenge wheel, start
│   │   │   ├── cheat-watch.js              cheat count: leaving the window, copy, cut and paste
│   │   │   ├── report.js                   Finish and the assessment report
│   │   │   ├── practice.js, roadmap.js     roadmap and category pages
│   │   │   └── search.js, problem-list.js  search box, problem tables and filters
│   │   └── workers/pyodide-worker.js       Python worker
│   ├── python/harness.py       test harness, run inside Pyodide and by tools/validate.py
│   └── img/                    icons and social preview image
├── data/
│   ├── manifest.json           the problems, their difficulties and link buttons
│   ├── categories.json         the roadmap's categories
│   ├── assessment.json         the assessment wheel's challenge slugs
│   ├── cheatsheet.json         the Python cheat sheet
│   └── challenges/
│       ├── <slug>.json         one file per challenge: statement, tests, hints and solutions
│       └── images/             the statements' images (<slug>-<n>)
├── tools/
│   ├── validate.py             checks a challenge file against reference and wrong solutions,
│   │                           and with --data the lists, images, solutions and sitemap
│   ├── hints.py                adds NeetCode's hints to the challenge files
│   └── offline.py              downloads the editor, Python and videos, and serves the app offline
├── tests/browser.mjs           drives the site in headless Chrome
├── offline/                    made by offline.py, ignored by git: videos/<slug>.mp4, vendor/, venv/
└── docs/
    └── V-MODEL.md              requirements, design and test plan
```

## Deployment

The site is plain static files, so any static host works. For GitHub Pages:

1. Raise the release in `index.html`: every `?v=` on the site's scripts and style sheet, e.g. `?v=1.2` to `?v=1.3`, in the import map too. The page adds the same number to every file it loads afterwards (data, challenges, the harness, the Python worker), so browsers fetch the new copies instead of mixing them with cached old ones. `python -I tools/validate.py --data` fails if the numbers differ or the import map misses a module. A new file in `assets/js/` needs a line in the import map. Raise it after the last change to any of these files: a browser that already loaded a file under a number keeps that copy.
2. Push the repository to GitHub.
3. Open **Settings → Pages** and choose **Deploy from a branch**, branch `main`, folder `/ (root)`.
4. The site address is `https://ainlamyae.github.io/coding-interview-sandbox/`. If you fork the project, or use a custom domain or another repository name, replace that address in:
   - `index.html` (canonical link, Open Graph, Twitter and JSON-LD tags)
   - `robots.txt`
   - `sitemap.xml`
   - this README
5. Submit `https://ainlamyae.github.io/coding-interview-sandbox/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Security and limitations

- **Solutions are not secret.** Assessment mode hides the solutions menu, but a candidate can open the same problem in practice, or read its challenge file.
- **Ask AI sends data to another company.** Choosing a site sends it the problem text and the code in the editor. Nothing is sent before that click.
- **Tests are not secret.** The tests are static files that the browser downloads, so anyone with dev tools can read them. "Hidden" only means not shown in the page. Keeping tests truly secret needs a backend that runs the code and returns only the verdict.
- **The report is not proof.** It is made in the candidate's browser, so it can be changed. A report that can be trusted needs a server.
- **Honor system.** The rules page, full-screen mode and the cheat count deter casual cheating. They cannot detect other tools, a second device or leaving full screen.
- **Public site.** Search engines can index the page and the challenge files. Do not put anything confidential in `data/challenges/`.
- **Sandbox.** Candidate code runs inside WebAssembly in a Web Worker, in the candidate's own browser. It has no access to your files or network through Python.
- **Performance.** Pyodide is about 10 MB on the first load, then cached. Python code runs slower than native Python.
- **Recursion.** Python's default recursion limit applies, so very deep recursive solutions fail with a runtime error.

## Browser support

A current version of Chrome, Edge, Firefox or Safari with JavaScript and WebAssembly enabled (Chrome or Edge 89, Firefox 108, Safari 16.4 or later, for import maps). Full-screen mode needs a browser that supports the Fullscreen API. iPhone Safari has no Fullscreen API, so the page runs in a normal window there.

## Contributing

Contributions are welcome, especially new challenges.

1. Fork the repository and create a branch.
2. Add or change files, following [`.editorconfig`](.editorconfig).
3. For a new challenge, verify the expected answers with an independent reference solution, keep inputs within the stated constraints, and include edge cases and maximum-size inputs.
4. Run the site locally and check the change with a correct solution and a wrong one. Then run `node tests/browser.mjs` (Node.js 22 or later, and Chrome or Edge): it opens the site in a hidden browser and checks navigation, the editor, runs, the menus, the marker and the assessment in under a minute.
5. Open a pull request that describes the change and why.

## Acknowledgements

- [Pyodide](https://pyodide.org) runs Python in the browser.
- [CodeMirror 5](https://codemirror.net) powers the editor.
- The solutions and hints in the challenge files come from [NeetCode's repository](https://github.com/neetcode-gh/leetcode), under the MIT License ([`LICENSE-NEETCODE`](LICENSE-NEETCODE)). A few were adapted to run here.
- Problem statements are written for practice and are not affiliated with LeetCode. The images in the problem statements belong to [LeetCode](https://leetcode.com) and are not covered by the MIT License. The exceptions are the images in Graph Valid Tree and Number of Connected Components in an Undirected Graph, which come from [NeetCode](https://neetcode.io), and the one in Valid Sudoku, which comes from Wikimedia Commons.

## License

Released under the [MIT License](LICENSE).
