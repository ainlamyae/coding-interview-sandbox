# Coding Interview Sandbox: V-Model Documentation

| Item | Value |
| --- | --- |
| Document ID | CIS-VM-001 |
| Version | 2.0 |
| Date | 2026-12-26 |
| Status | Draft for review |
| Product | Coding Interview Sandbox |
| Scope | Requirements, system design, module design, implementation, verification and validation |

## Table of contents

1. [Introduction](#1-introduction)
2. [V-model overview](#2-v-model-overview)
3. [Stakeholder needs and requirements](#3-stakeholder-needs-and-requirements)
4. [System design](#4-system-design)
5. [Module design](#5-module-design)
6. [Implementation](#6-implementation)
7. [Unit test specification](#7-unit-test-specification)
8. [Integration test specification](#8-integration-test-specification)
9. [System test specification](#9-system-test-specification)
10. [Acceptance test and validation](#10-acceptance-test-and-validation)
11. [Verification evidence to date](#11-verification-evidence-to-date)
12. [Requirements traceability matrix](#12-requirements-traceability-matrix)
13. [Risks, assumptions and limitations](#13-risks-assumptions-and-limitations)
14. [Configuration and change management](#14-configuration-and-change-management)
15. [Appendices](#15-appendices)

---

## 1. Introduction

### 1.1 Purpose

This document describes the Coding Interview Sandbox (the "System") along the V-model: what it must do (requirements), how it is structured (system and module design), how it is built (implementation), and how it is checked at each level (unit, integration, system and acceptance testing). Each design level is paired with a test level, and every requirement is traced to the tests that verify it.

### 1.2 Product summary

The System is a static web application for technical interviews and interview practice. A candidate reads a programming problem, writes a Python solution in an in-browser editor, and runs it against sample and hidden test cases. Python executes in the candidate's browser through Pyodide (CPython compiled to WebAssembly). The System needs no application server, database or API key and is hosted as static files on GitHub Pages.

The System has two modes, chosen on a rotary dial, and each mode has four pages:

| Step | Assessment mode | Practice mode |
| --- | --- | --- |
| 1 | Mode selector | Mode selector |
| 2 | Rules and agreement (consent) | Roadmap of the NeetCode 250 categories |
| 3 | Challenge wheel (random selection) | Problem list of one category |
| 4 | Coding page: full screen, timed; ‹ Back returns to the wheel or the rules | Coding page: timed, with links to the problem's video, NeetCode and LeetCode pages, and a menu of solutions |

Section 4.4.1 describes the pages, their addresses and how the browser's history moves between them.

### 1.3 Intended readers

Interviewers and hiring managers (stakeholders), developers and maintainers, reviewers and testers.

### 1.4 Definitions

| Term | Meaning |
| --- | --- |
| Candidate | Person taking the assessment |
| Interviewer | Person who selects the challenge and reads the outcome |
| Challenge | One problem with its description, starter code, test cases and solutions, stored as one JSON file |
| Sample case | Test case with `hidden: false`; run by **Run** and **Submit** |
| Hidden case | Test case with `hidden: true`; run only by **Submit** |
| Verdict | Overall outcome of a run: Accepted, Wrong Answer, Runtime Error, Time Limit Exceeded or Compile Error |
| Pyodide | CPython compiled to WebAssembly, loaded from a CDN |
| Worker | Browser Web Worker thread that hosts Pyodide |
| Harness | Python module that executes the candidate's code once per test case |
| Gate | The full-window layer that holds every page before a coding page: mode selector, rules, wheel, roadmap and problem list |
| Mode | Assessment (a timed interview on a challenge the wheel picks) or Practice (any NeetCode 250 problem, at the candidate's own pace) |
| Page | One of the four steps of a mode, named in the address as `?page=` (section 4.4.1) |
| Manifest | `data/manifest.json` (problems, difficulties, links) and `data/categories.json` (the roadmap) |
| Roadmap | The practice map: one box per category, with curves from each category to the ones that follow it |
| Challenge file | `data/challenges/<slug>.json`, one problem with its statement, tests and solutions, named by the LeetCode slug; its images are in `data/challenges/images/` |
| Stub | A practice problem listed without a challenge file: its title, links and an editor, without tests. None at present |
| Reference solution | A correct solution used to compute the expected answers; kept outside the repository |
| Solution | One of NeetCode's solutions in a challenge file, shown by the solutions menu in practice (FR-27) |

### 1.5 References

- Pyodide documentation: https://pyodide.org
- CodeMirror 5 documentation: https://codemirror.net/5/
- Sitemaps protocol: https://www.sitemaps.org
- Open Graph protocol: https://ogp.me
- Project README: [`../README.md`](../README.md)

---

## 2. V-model overview

```mermaid
flowchart LR
    A[Stakeholder needs and requirements] --> B[System design]
    B --> C[Module design]
    C --> D[Implementation]
    D --> E[Unit testing]
    E --> F[Integration testing]
    F --> G[System testing]
    G --> H[Acceptance testing and validation]
    A -. validated by .-> H
    B -. verified by .-> G
    C -. verified by .-> F
    D -. verified by .-> E
```

| Design level (left) | Content | Test level (right) | Question answered |
| --- | --- | --- | --- |
| Stakeholder needs and requirements (section 3) | Needs, functional and non-functional requirements | Acceptance and validation (section 10) | Did we build the right product? |
| System design (section 4) | Architecture, interfaces, data, deployment | System test (section 9) | Does the whole system meet the requirements? |
| Module design (section 5) | Responsibilities and algorithms of each module | Integration test (section 8) | Do the modules work together? |
| Implementation (section 6) | Source code | Unit test (section 7) | Does each unit work as designed? |

Verification checks that the System is built correctly against its specification. Validation checks that the System fulfils the stakeholders' real needs.

---

## 3. Stakeholder needs and requirements

### 3.1 Stakeholders and operating context

| Stakeholder | Interest |
| --- | --- |
| Interviewer | A fair, repeatable way to assess Python problem-solving; low cost; easy to add problems |
| Candidate | A familiar, responsive environment with clear feedback |
| Maintainer | Simple deployment, small codebase, no operating cost |

Operating context, assessment: the candidate opens a link in a desktop browser, accepts the rules, works for the duration of the interview, and the interviewer reviews the outcome.

Operating context, practice: a learner opens the site, picks a category on the roadmap and a problem in its list, and works on it with the problem's video and pages one click away. Nothing is recorded beyond the code and timer kept in the learner's browser.

### 3.2 Stakeholder needs

| ID | Need |
| --- | --- |
| SN-01 | Present a problem in a layout familiar from common coding-practice sites |
| SN-02 | Let the candidate write and execute Python without installing anything |
| SN-03 | Evaluate the solution against tests the candidate has not seen |
| SN-04 | Discourage cheating and record the candidate's agreement to the rules |
| SN-05 | Show how long the candidate spent |
| SN-06 | Choose a specific problem, or pick one at random |
| SN-07 | Add and maintain problems without changing code |
| SN-08 | Host at no cost with no server to operate |
| SN-09 | Be professional and discoverable (branding, metadata, search indexing) |
| SN-10 | Practise any problem of a known study plan at one's own pace, with its learning resources at hand |
| SN-11 | Move between pages as on any website: Back, Forward, reload, bookmarks and shared links |

### 3.3 Functional requirements

Priority: M = must, S = should.

| ID | Requirement | Need | Pri |
| --- | --- | --- | --- |
| FR-01 | The System shall display the challenge title, description, examples, constraints and optional follow-up note. | SN-01 | M |
| FR-02 | The System shall provide a Python code editor with line numbers, syntax highlighting, indentation with the Tab key, indent guides (a thin vertical line at each four-column indent level, continued through blank lines inside a block), and automatic saving of the code in the browser per challenge. | SN-01, SN-02 | M |
| FR-03 | The System shall execute the candidate's code against the sample cases when the candidate selects **Run** (also by Ctrl+Enter or Cmd+Enter). | SN-02 | M |
| FR-04 | The System shall execute the candidate's code against all cases, sample and hidden, when the candidate selects **Submit**. | SN-03 | M |
| FR-05 | The System shall report one verdict per run: Accepted, Wrong Answer, Runtime Error, Time Limit Exceeded or Compile Error, and shall show for the failing case the input, the actual output or error, the expected value and the captured standard output. | SN-02, SN-03 | M |
| FR-06 | The System shall enforce a time limit per test case (default 5000 ms, configurable per challenge) and shall terminate a run that exceeds it without freezing the page. | SN-02 | M |
| FR-07 | The System shall open the assessment on a specific challenge when the address contains `challenge=<id>` (`?page=code-rules&challenge=<id>`), showing the rules first and not the wheel. | SN-06 | M |
| FR-08 | When no challenge is named, the System shall pick a challenge from `data/assessment.json` at random, show a spinning wheel that stops on it, and keep the pick in the address and for the browser tab, so that a reload, or Back from the coding page, shows the same pick; agreeing to the rules again spins again. | SN-06 | M |
| FR-09 | The System shall show a rules-and-agreement screen, require an explicit confirmation, and then show the assessment screen. | SN-04 | M |
| FR-10 | The System shall request full-screen mode when the candidate confirms the rules, and shall keep it during the assessment: Run and Submit shall not take the page out of full screen, and if the browser leaves full screen the System shall request it again without showing a message. | SN-04 | S |
| FR-11 | The System shall show a count-up timer on both coding pages: in an assessment from when its coding page opens, in practice from when the problem is first opened. Each challenge and each practice problem keeps its own start time, which survives a reload and Back and Forward, and restarts when it is older than 12 hours. | SN-05 | M |
| FR-12 | The System shall present resizable panes with a default width of 40% for the description and 60% for the code area. | SN-01 | M |
| FR-13 | During an assessment, the System shall prevent selecting, copying, cutting, dragging or opening the context menu on the problem statement, and shall block copy, cut, paste and drop in the editor. Practice shall allow all of these. | SN-04 | S |
| FR-14 | The System shall load challenges from JSON files: the wheel's pool from `data/assessment.json`, and the practice problems from `data/manifest.json` and `data/categories.json`, so that adding a challenge requires no code change. | SN-07 | M |
| FR-15 | The System shall judge an answer as LeetCode does for the problem: exactly, as a list in any order, as a list of lists in any order, as a number within 1e-5, or by a checker for problems with several right answers. | SN-03, SN-07 | S |
| FR-16 | The System shall allow the candidate to restore the starter code after confirmation. | SN-02 | S |
| FR-17 | The System shall show a copyright notice linking to the owner's site, and shall hide it in full-screen mode. | SN-09 | S |
| FR-18 | The System shall name every page in the address (section 4.4.1), add a browser history entry for each page the user opens, and show the page an address names when it is opened, reloaded, or reached with Back or Forward. An address that names an unknown page, category or problem shall be replaced by the nearest valid page. An assessment address shall always start at the rules page, never at the wheel or the coding page. | SN-04, SN-06, SN-11 | M |
| FR-19 | When the address names no page, the System shall open on a rotary mode selector with the positions Off, Assessment and Practice, operable by pointer (click a label, click or drag the knob) and keyboard (arrow keys, Home, End, Enter). Continue shall be disabled at Off, and shall open the rules page at Assessment and the roadmap at Practice. | SN-04, SN-10 | S |
| FR-20 | The roadmap page shall show one box per category with its name and number of problems, curves from each category to the ones that follow it, and the number of problems by difficulty. A box shall open its category's problem list. No progress shall be kept. | SN-10 | S |
| FR-21 | The problem-list page shall show the category's problems in study order, with number, title, difficulty, video length and buttons for the video, NeetCode page and LeetCode page. A click on a row or its title shall open the problem's coding page; the buttons shall open their page in a new tab. | SN-10 | S |
| FR-22 | The practice coding page shall show the problem's statement with its video, NeetCode and LeetCode buttons, its editor, timer, Run and Submit. A problem without a challenge file shall show its title, buttons and an editor, with Run and Submit disabled. | SN-10 | S |
| FR-23 | Every page except the mode selector shall show **‹ Back** at the top left, opening the page one step up (coding to list, list to roadmap, roadmap and rules to the mode selector, the assessment's coding page to the wheel, or to the rules for a challenge named in the link, reloading the page). When that page is the one before in the browser's history, ‹ Back shall act as the browser's Back, so both lead to the same place. All pages shall share the coding page's header bar: ‹ Back and the title at the top left, the page's main button at the top right. | SN-11 | S |
| FR-24 | All practice data (difficulty order, link buttons, categories with their map positions, and problems with their category, difficulty, video length and video) shall be read from `data/manifest.json` and `data/categories.json`, so that a category, problem or link type is added by editing those files alone. | SN-07, SN-10 | M |
| FR-25 | The System shall accept solutions in LeetCode's Python 3 form for every kind of NeetCode 250 problem: linked lists, binary trees and graphs given as LeetCode's arrays; methods that change an argument in place; class-design problems given as lists of operations; and interactive APIs. | SN-01, SN-10 | M |
| FR-26 | The coding page shall have one bar with ‹ Back, the Description tab and, at its right end, the problem's link buttons, a marker button and, while drawing, the marker tools. The marker lays a transparent board over the page, with four marker colors, an eraser, undo, clear and Done. While it is open, nothing but that bar can be clicked or typed in. Marks started on the problem text shall scroll with it. Done shall return to the normal page and keep the problem's marks until the page is reloaded. | SN-10 | S |
| FR-27 | The practice coding page shall offer a menu of the problem's solutions, by name with time and space complexity. Choosing one shall show its code in the editor, where it can be changed and run; the user's own code shall be kept and shall return on choosing My Code. An assessment shall not show the menu. | SN-10 | S |
| FR-28 | The practice coding page shall offer a menu of AI sites. Choosing one shall open that site in a new tab with a question made of the problem and the code in the editor, and copy the question to the clipboard. It shall need no API key, and an assessment shall not show the menu. | SN-10 | S |
| FR-29 | The practice coding page shall show a Python cheat sheet over the problem text while a button is on, with the editor still usable. An assessment shall not show the button. | SN-10 | S |
| FR-30 | The roadmap page shall find problems of every category by name or LeetCode number, and the results and each category list shall be narrowed by difficulty. Back and a reload shall return to the same results. | SN-10 | S |
| FR-31 | On a phone the coding page shall show one pane at a time with Run and Submit always in reach, and every page shall fit the screen's width. | SN-10 | S |
| FR-32 | An assessment shall offer Finish, which tests the final code, ends the assessment and shows a report to download: problem, result, time used, submissions, cheat count, and code. The report shall state that it is made in the browser and can be changed. | SN-10 | S |
| FR-33 | An assessment shall count every time the window is left and every try to copy, cut or paste, show the total while coding, and list each with its time in the report. The copied or pasted text shall not be kept. | SN-10 | S |
| FR-34 | The practice coding page shall show the problem's hints under its description, each closed until it is clicked. An assessment shall not show them. | SN-10 | S |

### 3.4 Non-functional requirements

| ID | Category | Requirement |
| --- | --- | --- |
| NFR-01 | Architecture | The System shall consist of static files only and shall need no server-side code, database or credentials. |
| NFR-02 | Compatibility | The System shall work in current versions of Chrome, Edge, Firefox and Safari on Windows, macOS and Linux. Support for phones is out of scope. |
| NFR-03 | Performance | After the first load, a Run on a sample set shall complete within the per-case time limit; Python shall be ready within 30 seconds on a 20 Mbit/s connection (about 10 MB first download, then cached). |
| NFR-04 | Responsiveness | A candidate program that loops forever shall not make the page unresponsive, and shall be reported within the time limit plus 1 second. |
| NFR-05 | Security | The System shall escape all challenge, manifest and result text before rendering, shall accept challenge names only of the pattern `[A-Za-z0-9_-]+`, shall open only categories and problems the manifest lists, and shall run candidate code only inside the browser sandbox. |
| NFR-06 | Privacy | The System shall not use cookies, analytics or server-side storage. Candidate code and timer values stay in the candidate's browser, except when the user sends the code to an AI site (FR-28). |
| NFR-07 | Maintainability | Markup, styles, logic, worker, harness and data shall be in separate files; challenge data shall be separate from code. |
| NFR-08 | Discoverability | The page shall provide description, robots, canonical, Open Graph, Twitter and JSON-LD metadata, a sitemap, a `robots.txt` that allows indexing, and a favicon set. |
| NFR-09 | Usability | Controls shall be labelled in plain English; the result panel shall always state the verdict first. |
| NFR-10 | Portability | The System shall not depend on the operating system of the host or the client. |
| NFR-11 | Licensing | The source shall be released under the MIT License. The solutions of FR-27 come from NeetCode's repository under its MIT License, whose notice is in `LICENSE-NEETCODE`. Problem statements shall be written in the project's own words, not copied from LeetCode or NeetCode. The images in the statements belong to LeetCode, except those the README credits to NeetCode and Wikimedia Commons; the README shall say so, and they are excluded from the MIT License. |
| NFR-12 | Data integrity | Every challenge file shall pass `tools/validate.py` with a reference solution and a wrong solution, and the practice data shall pass `tools/validate.py --data`, before release. The reference solutions used for validation are not published; the solutions of FR-27 are. |

### 3.5 Constraints and assumptions

- C-01: Hosting is GitHub Pages (static files, HTTPS, no server code).
- C-02: Candidate code is Python 3 only.
- C-03: Third-party code (Pyodide, CodeMirror) is loaded from public CDNs.
- A-01: The candidate has a desktop browser with JavaScript and WebAssembly enabled and Internet access to the CDNs.
- A-02: The interview is conducted in good faith; the rules screen is an honor-system control.

---

## 4. System design

### 4.1 Context

```mermaid
flowchart LR
    Cand[Candidate browser] -->|HTTPS GET static files| GHP[GitHub Pages]
    Cand -->|HTTPS GET| CDN1[jsDelivr: Pyodide]
    Cand -->|HTTPS GET| CDN2[cdnjs: CodeMirror]
    Int[Interviewer] -->|shares link| Cand
    Maint[Maintainer] -->|git push| GHP
    Cand -.->|opens in a new tab, practice only| EXT[YouTube, NeetCode, LeetCode]
```

The System has no outbound data flow from the candidate's browser other than fetching files. Test execution and result calculation happen locally. The practice link buttons are ordinary links that open another site in a new tab; the System sends nothing to those sites.

### 4.2 Architecture

```mermaid
flowchart TB
    subgraph Browser
      subgraph MainThread[Main thread]
        UI[index.html + styles.css]
        APP[main.js, coding/, modes/: pages, editor, runs, menus]
        CORE[core/: state, router, full screen, helpers]
        MAP[core/catalog.js: practice data]
      end
      subgraph WorkerThread[Web Worker]
        PW[pyodide-worker.js]
        PY[Pyodide runtime]
        H[harness.py]
      end
      LS[(localStorage)]
      SS[(sessionStorage)]
      HIST[(History API)]
    end
    UI --- APP
    APP --- CORE
    APP --- MAP
    APP <-->|postMessage| PW
    PW --- PY
    PY --- H
    APP --- LS
    APP --- SS
    CORE <-->|pushState, popstate| HIST
    MAP -->|fetch| MAN[data/manifest.json]
    APP -->|fetch| DATA[data/assessment.json, data/challenges/slug.json]
    APP -->|fetch| H
    TOOLS[tools/validate.py] -.->|maintainer, offline| DATA
    TOOLS -.-> MAN
    TOOLS -.->|imports| H
```

Architectural style: client-side single-page application with an address-driven router, a data-driven content layer and an isolated execution layer. Two tools, one that checks the data before release and one that runs the app offline, are not part of the site itself.

| Layer | Components | Responsibility |
| --- | --- | --- |
| Presentation | `index.html`, `assets/css/styles.css` | Layout, gate pages, panes, result panel, metadata |
| Application | `assets/js/main.js`, `core/`, `coding/`, `modes/` | Routing and history, the two modes' pages, challenge loading, editor, run orchestration, timer, resizing |
| Execution | `assets/js/workers/pyodide-worker.js`, `assets/python/harness.py` | Isolated Python execution and judging per test case |
| Data | `data/manifest.json`, `data/categories.json`, `data/assessment.json`, `data/challenges/<slug>.json`, `data/challenges/images/` | Practice data, the wheel's pool, problem statements, test cases, solutions and images |
| Tooling | `tools/validate.py`, `tools/offline.py` | Check challenge files and, with `--data`, the practice data; download the app's dependencies and serve it offline |
| Delivery | GitHub Pages, `robots.txt`, `sitemap.xml`, `site.webmanifest` | Hosting and discoverability |

### 4.3 Key design decisions

| ID | Decision | Rationale | Alternative rejected |
| --- | --- | --- | --- |
| DD-01 | Run Python in the browser with Pyodide | Satisfies NFR-01 and C-01: no backend, no cost, no code-execution attack surface on a server | Server-side runner (cost, security, operations) |
| DD-02 | Host Pyodide in a Web Worker | Allows a runaway program to be killed by terminating the worker (FR-06, NFR-04) | Main-thread execution (page freezes) |
| DD-03 | One JSON file per challenge plus an index file | Adds challenges without code changes (FR-14); GitHub Pages cannot list directories | Hard-coded problems; a single large file |
| DD-04 | Judge each answer in the harness, in Python, as JSON-like values with the challenge's comparison rule | One judge for the page and the validator; handles LeetCode's data structures, order-free answers, floats and checkers | Text comparison of printed output; judging in JavaScript |
| DD-05 | Per-case messages from worker to page | The timer can be re-armed after each case, so the limit applies per case, and partial results survive a timeout | One message with all results |
| DD-06 | Restart the worker after a timeout | Guarantees a clean interpreter after an aborted run | Reuse the stuck worker |
| DD-07 | Use `class Solution` with a named method, same as common practice sites | Familiar to candidates (SN-01); a top-level function is also accepted | Stdin and stdout programs |
| DD-08 | Store the wheel's pick in the address and in `sessionStorage` | A reload or Back from the coding page does not re-roll the question; agreeing again spins again | Keep the selection only in memory |
| DD-09 | Timer based on a stored start timestamp | Survives reload and tab throttling | `setInterval` counter |
| DD-10 | Plain JavaScript, no build step | Smallest toolchain; files are served as written (NFR-07) | Framework and bundler |
| DD-11 | The address is the state: one `render()` shows whatever page the address names | Reload, Back, Forward, bookmarks and shared links all take the same path, so they cannot disagree | Separate code paths for clicks and for history |
| DD-12 | A new history entry for each page opened, recording the address it was opened from; ‹ Back calls the browser's Back when that address is the page above | Both Backs lead to the same place and ‹ Back does not grow the history; after a deep link it still opens the page above | Replace-only addresses (Back left the site); ‹ Back always pushing (history grows in loops) |
| DD-13 | Query parameters (`?page=…`), not paths or hashes | GitHub Pages serves one `index.html` for them with no server rules; addresses stay readable | Path routing (needs server rewrites); hash routing |
| DD-14 | Every page link is a real `<a href>` handled by one click listener | Ctrl-click, middle-click and "open in new tab" work, as on any site | Buttons with click handlers |
| DD-15 | All practice data in two files read at start-up: the manifest (problems) and categories (the roadmap) | Categories, problems and links change without code changes (FR-24) | Data inside the scripts |
| DD-16 | Gate pages share one grid cell; a hidden page keeps its size (`visibility: hidden`) | Every gate page has the size of the largest, so pages do not jump when navigating | A fixed size per page |
| DD-17 | Reference solutions are kept outside the repository; the validator takes them as arguments | They serve only validation; the solutions shown in practice are separate (DD-19) | Solutions committed next to the challenge files |
| DD-20 | Ask AI opens the site's own page with the question in the address, and always copies it | No key, cost or server; works with the user's own account. The address parameters are not documented by every site and can change, so the copy is the fallback | Calling an AI service from the page (needs a key, which a static site cannot keep secret) |
| DD-21 | ES modules in small files, with an import map in `index.html` that gives each its release (`?v=`) | Each file has one job and names what it uses; no build step (DD-10). The map keeps one release number in one file, so a browser never mixes old and new modules | One large script; a bundler; `?v=` written in every `import` |
| DD-22 | The phone layout is CSS only, from one attribute (`data-pane`) that the scripts always set | One page and one set of elements for every screen; nothing to rebuild when a phone is turned | A separate phone page; showing and hiding panes in scripts |
| DD-23 | Finish replaces the coding page by loading the report's own page; every report has its own address (`report=<time finished>`) and is kept in `localStorage` | Full screen, the timer and the run end cleanly, Back does not reopen the coding page, and an address always shows the same report | Showing the report over the coding page |
| DD-19 | The solutions menu's code is in the challenge files, also for the assessment challenges | Works offline and with no extra request; the same solutions are already public on NeetCode. Accepted cost: a candidate can find them in practice or in the file | Leave out the assessment challenges; a separate file per problem |
| DD-18 | Back or Forward during an assessment reloads the page at the new address | Full screen and the timer end cleanly; the rules then show again with the same pick | Rebuilding the page state in place |

### 4.4 Runtime behaviour

#### 4.4.1 Pages and navigation

The System has two modes of four pages each. The first page, the mode selector, is shared.

```mermaid
flowchart LR
    M["1 Mode selector<br/>?page=mode"]
    subgraph Assessment
      C["2 Rules and agreement<br/>?page=code-rules"]
      S["3 Challenge wheel<br/>?page=code-selection"]
      AC["4 Coding<br/>?page=code-assessment&challenge=id"]
    end
    subgraph Practice
      R["2 Roadmap<br/>?page=code-practice"]
      L["3 Problem list<br/>?page=code-category&category=slug"]
      PC["4 Coding<br/>?page=code-problem&problem=id"]
    end
    M -->|dial at Assessment, Continue| C
    C -->|I Agree and Begin| S
    S -->|wheel stops, Begin| AC
    M -->|dial at Practice, Continue| R
    R -->|category box| L
    L -->|problem row| PC
    C -. "‹ Back" .-> M
    R -. "‹ Back" .-> M
    L -. "‹ Back" .-> R
    PC -. "‹ Back" .-> L
```

**Pages.** Every page before a coding page is a box on the gate. All gate boxes share one size and style, and all but the mode selector have **‹ Back** at the top left next to their title. The coding pages share one layout: statement on the left, editor, Run and Submit, and tests on the right, with the timer at the top right.

| Mode | Step | Page | Address | Tab title | ‹ Back opens |
| --- | --- | --- | --- | --- | --- |
| Both | 1 | Mode selector | `?page=mode` | Coding Interview Sandbox | none (first page) |
| Assessment | 2 | Rules and agreement | `?page=code-rules`, or `?page=code-rules&challenge=<id>` for a fixed challenge | Assessment Rules – Coding Interview Sandbox | Mode selector |
| Assessment | 3 | Challenge wheel | `?page=code-selection`, then `?page=code-selection&challenge=<id>` once it stops | Choosing a Challenge – Coding Interview Sandbox | none (full screen, in progress) |
| Assessment | 4 | Coding | `?page=code-assessment&challenge=<id>` | `<Title>` – Code Assessment – Coding Interview Sandbox | Challenge wheel, or the rules for a named challenge |
| Practice | 2 | Roadmap | `?page=code-practice` | Roadmap – Code Practice – Coding Interview Sandbox | Mode selector |
| Practice | 3 | Problem list | `?page=code-category&category=<category slug>` | `<Category>` – Code Practice – Coding Interview Sandbox | Roadmap |
| Practice | 4 | Coding | `?page=code-problem&problem=<problem id>` | `<Title>` – Code Practice – Coding Interview Sandbox | The problem's list |

**How an address is shown.** One function, `render()`, reads the address and shows its page; clicks, reloads, Back, Forward and pasted links all go through it (DD-11). It also corrects addresses that cannot be shown, replacing them in place so that Back never returns to them:

| Address opened | Shown instead | Reason |
| --- | --- | --- |
| No `page` | Mode selector | The site's start |
| Unknown `page` | Mode selector | Nearest valid page |
| `?page=code-selection` | Rules, with the same challenge if one was named | The wheel and full screen need the click on "I Agree and Begin" |
| `?page=code-assessment&challenge=<id>` | Rules for that challenge | An assessment always starts at the rules (FR-18) |
| A category or problem not in the manifest | Roadmap | Nearest valid page |
| Extra or misspelled parameters | The same page without them | One address per page |

**History.** Opening a page adds a history entry that records the address it was opened from (DD-12). ‹ Back on a page whose recorded address is the page above calls the browser's Back, so both Backs lead to the same place and the history does not grow. After a deep link or a reload with no such record, ‹ Back opens the page above as a new entry. The page-to-page moves inside an assessment (rules to wheel to coding) also add entries; Back or Forward during an assessment reloads the page at that address, which ends full screen and the timer and shows the rules again with the same pick (DD-18).

**What is kept per page.** The problem list keeps its scroll position when it is reached with Back. A practice coding page keeps its results when it is reached with Back then Forward. Each coding page keeps its code and its timer per problem (section 4.6.4). The wheel's pick is kept for the browser tab (DD-08).

**Practice data.** The roadmap, problem lists and link buttons are built from `data/manifest.json` and `data/categories.json`, fetched once at start-up before the first page is shown (FR-24). If the manifest cannot be loaded, the mode selector and the assessment still work and the roadmap is empty.

#### 4.4.2 Start-up and the assessment

```mermaid
sequenceDiagram
    participant C as Candidate
    participant A as Page scripts
    participant W as Worker
    participant S as Static files
    A->>W: start worker, load Pyodide (background)
    A->>S: fetch harness.py
    A->>S: fetch data/manifest.json and categories.json
    A->>A: render the page the address names (mode selector if none)
    C->>A: turn dial to Assessment, Continue
    A->>A: push ?page=code-rules
    opt a challenge is named, or the wheel already picked one in this tab
        A->>S: fetch data/challenges/name.json (behind the rules)
    end
    C->>A: I Agree and Begin
    A->>A: request full screen
    opt no challenge yet
        A->>S: fetch data/assessment.json
        A->>A: push ?page=code-selection; draw a random index; spin the wheel
        A->>A: keep the pick for the tab; replace with ?page=code-selection&challenge=id
        A->>S: fetch data/challenges/name.json
    end
    A->>A: remove gate, push ?page=code-assessment&challenge=id, start timer and focus watch
```

#### 4.4.3 Practice

```mermaid
sequenceDiagram
    participant C as Candidate
    participant A as Page scripts
    participant S as Static files
    C->>A: turn dial to Practice, Continue
    A->>A: push ?page=code-practice; show the roadmap drawn from the manifest
    C->>A: click a category box
    A->>A: push ?page=code-category&category=slug; list its problems
    C->>A: click a problem
    A->>A: push ?page=code-problem&problem=id; show ‹ Back; start this problem's timer
    alt its file exists
        A->>S: fetch data/challenges/slug.json; show statement, tests, Run and Submit
    else no file yet
        A->>A: show title, links and editor; Run and Submit disabled
    end
    C->>A: ‹ Back (or the browser's Back)
    A->>A: history.back(); the list shows again at its scroll position
```

#### 4.4.4 Run and Submit

```mermaid
sequenceDiagram
    participant C as Candidate
    participant A as Page scripts
    participant W as Worker
    participant H as harness.py
    C->>A: Run or Submit
    A->>A: select cases (sample, or all)
    A->>W: run {code, spec, cases}
    W->>H: load_user(code, spec)
    alt syntax or import error
        W-->>A: compile_error
    else code loaded
        loop each case
            W->>H: run_case({args, expected})
            H->>H: build inputs, call, convert, judge
            H-->>W: ok, result, pass, stdout (or error)
            W-->>A: case {index, result, ms}
            A->>A: re-arm time-limit timer
        end
        W-->>A: done
    end
    A->>A: classify, render
```

If the timer expires, the page terminates the worker, starts a new one, and reports Time Limit Exceeded for the case in progress; later cases are shown as not run.

### 4.5 Verdict logic

1. A load error (syntax error, missing import) gives **Compile Error**.
2. Otherwise each case gets a state: `pass` (the harness judged the answer right, section 5.5), `wrong`, `error` (exception raised), `tle` or `skipped`.
3. The verdict is derived from the first case that is not `pass` or `skipped`: `wrong` gives Wrong Answer, `error` gives Runtime Error, `tle` gives Time Limit Exceeded. If there is none, the verdict is Accepted.

### 4.6 Data design

#### 4.6.1 Challenge file

The file is named by the problem's LeetCode slug, `data/challenges/<slug>.json`, and uses LeetCode's Python 3 signature.

| Field | Type | Required | Description |
| --- | --- | --- | --- |
| `id` | integer | yes | LeetCode problem number |
| `title` | string | yes | Heading |
| `difficulty` | string | yes | Easy, Medium or Hard; shown beside the title |
| `description` | string[] | yes | Paragraphs in the project's own words; backticks, `**bold**` and images, `![alt](data/challenges/images/<file>)`, supported |
| `examples` | object[] | yes | At least two `{input, output, explanation?}`; trees, lists and grids written as LeetCode's arrays; images at the start of `explanation` are shown above the input |
| `constraints` | string[] | yes | Constraint list |
| `followUp` | string | no | Note under the constraints |
| `function` | string | yes, except design | Method the candidate implements |
| `params` | string[] | yes | Parameter names used to label inputs; `["operations", "arguments"]` for a design problem |
| `starterCode` | string | yes | Initial editor content; must compile and must fail at least one case |
| `timeLimitMs` | integer | no | Per-case limit, default 5000 |
| `testcases` | object[] | yes | `{args: any[], expected: any, hidden: boolean}`: 2 to 5 sample cases and at least 10 hidden ones |
| `hints` | string[] | no | Hints shown under the description in practice, in order; code between backticks (FR-34) |
| `solutions` | object[] | no | `{name, time, space, code, note?}`, in menu order: a unique name, the time and space complexity, the Python code, and a note such as `may exceed the time limit` (FR-27) |
| `compare` | string | no | `exact` (default), `unordered`, `unordered-deep` or `float` |
| `types` | object | no | `{args: [...], return: ...}` with `ListNode`, `TreeNode` or `Node`: converts LeetCode's arrays to and from those classes; `float` keeps a whole-number argument a float, which JavaScript would otherwise send as an integer |
| `inPlace` | integer | no | Index of the argument the method changes; that argument after the call is the answer |
| `design` | boolean | no | Class-design problem: `args` is `[operations, arguments]`, the answer the list of what each call returned |
| `checker` | string | no | Python defining `check(args, result, expected)`, for problems with several right answers |
| `driver` | string | no | Python defining `run(ns, method, args)`, for interactive APIs and other special calls |

#### 4.6.2 Index file

`data/assessment.json` is an array of challenge file names without the `.json` extension: the assessment wheel's pool. The order is the wheel order.

#### 4.6.3 Manifest and categories

`data/manifest.json` and `data/categories.json` hold all practice data (FR-24). The page reads both at start-up; `tools/validate.py --data` checks them.

`manifest.json`:

| Field | Type | Description |
| --- | --- | --- |
| `difficulties` | string[] | Difficulty names, in the order the summaries show them |
| `links` | object[] | `{key, icon, title, url}`: the buttons each problem shows, in order; `url` is filled in from the problem's fields, e.g. `{slug}` |
| `ai` | object[] | `{key, title, url, ask?}`: the sites of the Ask AI menu; `ask` holds `{prompt}`, replaced by the question |
| `problems` | object[] | `{id, slug, title, category, difficulty, minutes, youtube}`, in study order; `id` the LeetCode number, `category` a category's slug, `minutes` the video length, `youtube` the video's id |

`categories.json`: `[{name, slug, x, y, after}]`, a roadmap box each; `x`, `y` its place on the map; `after` the slugs of the categories it follows.

Rules checked by `tools/validate.py --data`, which only reads: every category has all its fields and unique name and slug; every `after` names a category slug; problem slugs and ids are unique; every problem has a slug, title, category and difficulty, its category exists and its difficulty is listed; every link has a key, icon, title and url; every challenge in `assessment.json` has a file; every image a statement shows is in `data/challenges/images/`; every solution has a unique name, time, space and code that compiles; every script and style sheet in `index.html` names one release; `sitemap.xml` lists exactly the home page, the roadmap, every category and every problem except the assessment challenges. Challenge files that the manifest does not list are reported.

#### 4.6.4 Browser storage

| Store | Key | Value | Purpose |
| --- | --- | --- | --- |
| `localStorage` | `code:<slug>` | string | Saved editor content, per challenge or practice problem |
| `localStorage` | `start:<name>` | epoch milliseconds | Assessment timer start |
| `localStorage` | `practice-start:<slug>` | epoch milliseconds | Practice timer start, per problem |
| `localStorage` | `cheats:<name>` | JSON list of `{at, kind, seconds?}` | An assessment's cheat count: `left` (with the seconds away), `copy`, `cut`, `paste` |
| `localStorage` | `submits:<name>` | JSON list of `{at, status, passed, total}` | An assessment's submissions, for its report |
| `sessionStorage` | `assessment-pick` | challenge name | The wheel's pick, kept for the browser tab |
| `localStorage` | `report:<name>:<time>` | JSON | One finished assessment's report |
| History entry | `state.prev` | address | The address a page was opened from, for ‹ Back |

A timer start is ignored when older than 12 hours or in the future. All storage access is wrapped in `try/catch`, so the page works when storage is blocked.

### 4.7 Interface design

#### 4.7.1 Main thread and worker messages

| Direction | Message | Payload | Meaning |
| --- | --- | --- | --- |
| Page to worker | `init` | `harness` (Python source) | Load Pyodide and the harness |
| Page to worker | `run` | `code`, `spec` (`function` and any of `types`, `inPlace`, `design`, `compare`, `checker`, `driver`), `cases` (`{args, expected}`) | Execute and judge the cases |
| Worker to page | `ready` | none | Python is ready |
| Worker to page | `case` | `i`, `r` (`{ok, result, pass, stdout}` or `{ok:false, error, stdout}`), `ms` | Result of one case |
| Worker to page | `done` | none | All cases finished |
| Worker to page | `compile_error` | `message` | The submitted code could not be loaded |
| Worker to page | `fatal` | `message` | Unexpected failure |

#### 4.7.2 Harness interface

| Function | Input | Output |
| --- | --- | --- |
| `load_user(code, spec_json)` | Python source; the challenge's spec as JSON | none; raises on syntax or import error |
| `run_case(case_json)` | JSON `{args, expected}` | JSON object `{ok, result, pass, stdout}` or `{ok:false, error, stdout}` |

`tools/validate.py` imports the same harness, so a challenge file is checked by exactly the code that judges it in the page.

#### 4.7.3 External interfaces

| Interface | Direction | Notes |
| --- | --- | --- |
| Pyodide v0.26.4 from jsDelivr | inbound | `pyodide.js`, WebAssembly and standard library |
| CodeMirror 5.65.16 from cdnjs | inbound | Editor, Python mode, `material-darker` theme |
| Fullscreen API | browser | Standard and `webkit`-prefixed forms |
| Web Storage API | browser | `localStorage`, `sessionStorage` |
| History API | browser | `pushState`, `replaceState`, `back`, `popstate` |
| YouTube, NeetCode, LeetCode | outbound links | Practice buttons only; opened in a new tab with `rel="noopener"`; URLs from the manifest |

### 4.8 Security design

| Threat | Control |
| --- | --- |
| Script injection through challenge text or results | All text is HTML-escaped before it is rendered; only backtick and bold markers are converted afterwards |
| Path traversal through `?challenge=` | The name must match `^[A-Za-z0-9_-]+$` and is used only inside `data/challenges/<name>.json` |
| Malicious or runaway candidate code | Runs in WebAssembly inside a Web Worker in the candidate's own browser; terminated at the time limit |
| Copying of the problem text | Selection, copy, cut, drag and context menu are blocked on the statement panel during an assessment |
| Reading hidden tests | Not prevented: tests are static files (see section 13) |
| Reading the answers | Not prevented: an assessment hides the solutions menu, but the solutions are in the challenge files and in practice (DD-19) |
| Re-rolling the random question | The pick is kept in the address and for the tab; Back cannot reach the wheel again (DD-08) |
| Skipping the rules by address | An assessment address always opens the rules page (section 4.4.1) |
| Injection through the manifest or a crafted address | Manifest text is escaped; only categories and problems the manifest lists are opened; a problem slug is used only as a lookup key |

### 4.9 Deployment design

- Source in a public GitHub repository; branch `main`, folder root.
- Published with GitHub Pages; `.nojekyll` makes Pages serve the files unchanged.
- No build, no environment variables, no secrets.
- Address: `https://ainlamyae.github.io/coding-interview-sandbox/`.
- `robots.txt` allows all crawlers and references `sitemap.xml`, which lists the home page and every practice page (roadmap, categories, problems) except the assessment challenges; each practice page sets its own canonical address and `og:url`, every other page the home page; an assessment challenge's practice page is marked `noindex`; `404.html` is served for unknown paths.

### 4.10 Quality attribute strategies

| Attribute | Strategy |
| --- | --- |
| Reliability | Worker isolation and restart; storage access guarded |
| Performance | Pyodide loads in the background behind the gate; challenge JSON is fetched once |
| Maintainability | Separation of markup, style, logic, worker, harness and data |
| Portability | Standard web APIs only; vendor-prefixed fallbacks for Safari full screen |
| Observability | Status text shows Python load state; errors are displayed in the page |

---

## 5. Module design

### 5.1 Module overview

The scripts are standard ES modules in three folders: `core/` (used by every page), `coding/` (the coding page) and `modes/` (the pages before it). `modes/` may import from `coding/` and `core/`, `coding/` from `core/`, and `core/` from neither, with no import cycles (DD-21). The values several modules share are the fields of `state` in `core/state.js`; everything else is private to its module.

| Module | File | Approx. lines | Responsibility |
| --- | --- | --- | --- |
| M-01 Page | `index.html` | 217 | Structure, the gate's pages, metadata, script loading |
| M-02 Styles | `assets/css/styles.css` | 264 | Theme, layout, phone layout, gate boxes, dial, roadmap, problem list, solutions menu, cheat sheet, marker board, wheel, footer, timer |
| M-03 Controller | `assets/js/main.js`; `core/`: `state.js`, `utils.js`, `router.js`, `fullscreen.js`; `coding/`: `problem.js`, `editor.js`, `runner.js`, `results.js`, `solutions.js`, `ask-ai.js`, `timer.js`, `panes.js`; `modes/`: `gate.js`, `home.js`, `assessment.js`, `practice.js`, `cheat-watch.js` | 1028 in 18 files | Router and history, the two modes' pages, challenge loading, editor, solutions menu, execution control, results, timer, resizing |
| M-04 Wheel | `assets/js/modes/wheel.js` | 60 | Draw and animate the wheel, stop on a target |
| M-05 Worker | `assets/js/workers/pyodide-worker.js` | 31 | Host Pyodide, relay messages |
| M-06 Harness | `assets/python/harness.py` | 248 | Execute and judge candidate code per case; LeetCode data structures |
| M-07 Data | `data/manifest.json`, `data/categories.json`, `data/assessment.json`, `data/challenges/<slug>.json`, `data/challenges/images/` | n/a | Practice data, the wheel's pool, problems, tests, solutions and images |
| M-08 Site files | `robots.txt`, `sitemap.xml`, `site.webmanifest`, `404.html` | n/a | Discoverability and error page |
| M-09 Dial | `assets/js/modes/dial.js` | 75 | Rotary mode selector: positions, click, drag, keys |
| M-10 Roadmap | `assets/js/core/catalog.js`, `assets/js/modes/roadmap.js` | 58, 44 | Load the manifest; look up categories and problems; draw the roadmap |
| M-11 Tools | `tools/validate.py`, `tools/offline.py`, `tests/browser.mjs` | 287, 356, 591 | Check challenge files and the lists before release; download the dependencies and serve the app offline; test the site in headless Chrome |
| M-12 Board | `assets/js/coding/board.js` | 160 | Marker board: draw, erase, undo, clear, scroll with the text |
| M-13 Cheat sheet | `assets/js/coding/cheat-sheet.js`, `data/cheatsheet.json` | 41, n/a | Python cheat sheet over the problem text, in practice only |
| M-14 Search and lists | `assets/js/modes/search.js`, `assets/js/modes/problem-list.js` | 48, 41 | Search by name or number; problem tables; difficulty buttons |
| M-15 Report | `assets/js/modes/report.js` | 101 | Finish, the log of submissions, the report page and its file |

#### Module dependencies

```mermaid
flowchart LR
    M01[M-01 Page] --> M03[M-03 Controller]
    M03 --> M04[M-04 Wheel]
    M03 --> M09[M-09 Dial]
    M03 --> M10[M-10 Roadmap]
    M03 --> M12[M-12 Board]
    M03 --> M13[M-13 Cheat sheet]
    M03 --> M14[M-14 Search and lists]
    M03 --> M15[M-15 Report]
    M12 --> M13
    M10 --> M07[M-07 Data: manifest]
    M03 --> M07b[M-07 Data: index, challenge files]
    M03 --> M05[M-05 Worker]
    M05 --> M06[M-06 Harness]
    M11[M-11 Tools] --> M06
    M11 --> M07
    M11 --> M07b
```

### 5.2 M-03 Controller: functional units

| Unit | Responsibility | Requirements |
| --- | --- | --- |
| `loadProblem(name)` | Validate the name, fetch the JSON (marking a missing file as not found), render the description and editor | FR-01, FR-07, FR-14, NFR-05 |
| `loadStub(p)` | Show a practice problem without a challenge file: title, difficulty, links, an editor, no tests | FR-22 |
| `listChallenges()`, `prettyName(slug)` | Read `data/assessment.json`; a challenge's title from the manifest, or made from its slug | FR-08, FR-14 |
| `renderSolutions()`, `openSolution(next)` | Fill the solutions menu (practice only); show a solution or the user's own code in the editor. A solution is never saved as the user's code | FR-27 |
| `aiQuestion()`, `openAskAi()`, `copyText(text)` | Build the question from the problem and the editor; show the menu of sites; copy the question. A question whose address exceeds 8 000 characters is only copied | FR-28 |
| `renderDescription()` | Build the statement HTML from escaped fields; in practice, add the problem's link buttons | FR-01, FR-22, NFR-05 |
| `initEditor()` | Create the CodeMirror editor, or reuse it for the next practice problem; restore saved code, bind shortcuts; fall back to a text area when CodeMirror is missing | FR-02, FR-03 |
| `block(event, kind)` | Block copy, cut, paste, drop and their shortcuts on the whole page, during an assessment only, and count each try once | FR-13, FR-33 |
| `updateIndentGuides(cm)` | On every change, compute each line's indent level (blank lines take the smaller level of the nearest non-blank lines above and below) and set the line class `ig-N`; the CSS draws N one-pixel lines four characters apart. The CSS selectors start with `.CodeMirror pre` so they override CodeMirror's own `background: transparent` on lines | FR-02 |
| `startWorker()`, `execute(cases)` | Create the worker, send cases, arm and re-arm the time-limit timer, restart on timeout | FR-06, NFR-04 |
| `run(mode)` | Re-request full screen (the click is a user gesture), select cases, call `execute`, compute states and verdict, render. While a run is in progress, Run and Submit get the `busy` class and ignore clicks; they are not disabled, because disabling the button just clicked moves focus away from it | FR-03, FR-04, FR-05, FR-10 |
| `renderBottom()`, `inputBlocks()`, `fmtArg()` | Render the Testcase and Test Result tabs; truncate values over 600 characters | FR-05, NFR-09 |
| `keptPick()`, `preload(name)` | Read the wheel's pick kept for the tab; load an assessment's challenge once, behind the rules | FR-08 |
| `pickWithWheel()` | Push `?page=code-selection`, draw an index with `crypto.getRandomValues`, run the wheel, keep the pick for the tab, put it in the address, load the challenge | FR-08, FR-18 |
| `enterFullscreen()` | Use the standard or `webkit` API, ignore refusal; returns a promise that resolves to whether the page is in full screen | FR-10 |
| `onFullscreenChange()` | On `fullscreenchange` / `webkitfullscreenchange`: if the assessment has started and full screen was entered once, request it again at once, silently | FR-10 |
| `startTimer(key)` | Read or store the start time under `key` (`start:<name>` or `practice-start:<slug>`), display the elapsed time; one interval for the page | FR-11 |
| `startCheatWatch(start)`, `cheatLog(start)` | Count and show leaving the window and copy, cut and paste tries; the list for the report | FR-09, FR-33 |
| `drag(handle, onMove)` | Pane resizing with pointer capture | FR-12 |
| Gate handler (`confirmBtn`) | Confirm, full screen, the wheel unless a challenge is fixed or kept, remove the gate, push the coding address, start the timer | FR-07, FR-09, FR-10 |
| `href(page, params)`, `readAddress()` | Build an address with only the parameters a page uses, in a fixed order; read the address | FR-18 |
| `pushAddress(url)`, `replaceAddress(url)`, `go(url, replace)` | Add a history entry recording the address before, or replace the current one; then `render()` | FR-18 |
| `backTo(parent)` | ‹ Back: the browser's Back when the page was opened from `parent`, otherwise open `parent` as a new entry | FR-23 |
| Click listener for `a[data-nav]` | Open page links in place on a plain left click; leave Ctrl, Cmd, Shift and middle clicks to the browser | FR-18, FR-21 |
| `PAGES`, `showGate(page, params, title)` | Per gate page: its box, tab title and page above. Show one box, set the address, title and ‹ Back target, move the focus to the title on a page change | FR-18, FR-23 |
| `addRoutes(pages)`, `render()` | Each mode registers its pages; show the page the address names, correcting addresses that cannot be shown (section 4.4.1) | FR-07, FR-18 |
| `popstate` listener | Back or Forward: `render()`, or reload the page during an assessment | FR-18 |
| `initDial` callback, `chooseMode()` | Enable Continue except at Off; open the rules or the roadmap | FR-19 |
| `drawPractice()`, `countBy(list)` | Draw the roadmap with links to the categories; summarise problems by the manifest's difficulties | FR-20, FR-24 |
| `showCategory(c)` | Show a category's problem list with its columns and link buttons; keep its scroll when it is shown again | FR-21, FR-24 |
| `problemLinks(p)` | Build a problem's link buttons from the manifest's `links` | FR-21, FR-22, FR-24 |
| `showPracticeProblem(p)` | Show a practice coding page: address, title, ‹ Back to its list, timer; load its challenge file or a stub; keep results when the same problem is shown again | FR-11, FR-22, FR-23 |

### 5.3 M-04 Wheel: design

- Input: canvas, label list, target index, duration.
- The wheel has `n` equal segments. The pointer is fixed at the top. The final rotation is `-π/2 - (target + 0.5) × segment + jitter + 6 full turns`, so the target segment ends under the pointer.
- Rotation follows an ease-out cubic curve. A random jitter of up to ±30% of a segment makes the stop look natural without leaving the segment.
- Output: a promise that resolves when the animation ends.

### 5.4 M-05 Worker: design

- On `init`: load Pyodide from the CDN, execute the harness, send `ready`.
- On `run`: call `load_user`; on exception send `compile_error` (traceback lines filtered to the user's frames). Otherwise call `run_case` for each case, send one `case` message per case with the elapsed milliseconds, then `done`.
- Any unexpected exception sends `fatal`.

### 5.5 M-06 Harness: design

- `load_user(code, spec_json)` executes a prelude with what LeetCode's Python 3 has in scope (`typing`, `collections`, `heapq`, `bisect`, `math`, `itertools`, `functools`, `string`, `re`, `random`, `operator`, and the classes `ListNode`, `TreeNode`, `Node`), then the candidate's code, in a fresh namespace named `__main__`. It keeps the spec and executes the challenge's `checker` or `driver`, if any, in a separate namespace.
- `run_case(case_json)`:
  1. Decode the arguments; with `types`, build `ListNode`, `TreeNode` or graph `Node` structures from LeetCode's arrays, and turn `float` arguments into floats.
  2. Produce the answer, with standard output redirected into a buffer:
     - `driver`: `run(ns, method, args)` decides;
     - `design`: create the class with the first operation, call each later one, collect what each returned;
     - otherwise call `Solution().<function>` if class `Solution` exists, else the top-level function, else raise `NameError` with a hint. With `inPlace`, the answer is that argument after the call.
  3. Convert the answer back to plain values (lists, numbers, strings); traversal of a linked structure stops after a maximum number of nodes, so a cycle cannot hang it.
  4. Judge: `checker` decides if present; otherwise compare with `expected` by the `compare` rule (`exact`, `unordered`, `unordered-deep`, `float` within 1e-5). In `exact`, `1` and `true` differ.
  5. Return `{ok, result, pass, stdout}`; on any exception return the traceback limited to 12 lines with harness frames removed.

### 5.6 M-07 Data: design rules

- Each challenge has 2 to 5 sample cases and at least 10 hidden cases (new files have at least 15) that cover minimum and maximum sizes, boundary values, disconnected or degenerate structures, and ordering variants; 2 to 4 of them are large, seeded inputs. A new file stays under 300 KB; Meeting Rooms (about 480 KB) and Top K Frequent Elements (about 2.3 MB) are older and larger.
- Every `expected` value is computed by an independent reference solution; inputs respect the stated constraints. The reference must pass every case well within the time limit, and the starter code and a deliberately wrong solution must each fail at least one case (`tools/validate.py`).
- Where several answers are valid, `compare` or `checker` is set accordingly.
- Statements are written in the project's own words and checked against at least one public source; premium LeetCode problems follow NeetCode's version with LeetCode's Python 3 signature. Images belong to LeetCode, except those the README credits to NeetCode and Wikimedia Commons; they are kept in `data/challenges/images/<slug>-<n>`; trees, lists and grids are also given as LeetCode's arrays.
- Solutions are NeetCode's Python solutions, in NeetCode's order, changed only where this project's inputs or class names differ. Each is run on every case in Pyodide before it is added: one that gives a wrong answer is left out, one that exceeds a limit gets a `note`.
- The manifest lists every problem in study order; a problem listed without a challenge file opens as a stub.

### 5.7 M-09 Dial, M-10 Roadmap and M-11 Tools: design

- **Dial.** `initDial(knob, labels, angles, onChange)` places the labels at the given angles (−90° Off, 0° Assessment, 180° Practice) and turns the knob by a CSS variable. A label click selects it; a knob click steps to the next position; a drag with pointer capture follows the pointer and snaps to the nearest position on release; an arrow key selects the position on its side, or steps when there is none; Home and End select the first and last. It sets `aria-valuenow` and `aria-valuetext`. It returns an object whose `value` is the current position.
- **Roadmap.** `loadPractice()` fetches the manifest and the categories into `PRACTICE`. `problemsIn`, `categoryBySlug`, `categoryOf` and `problemBySlug` are lookups. `drawRoadmap(svg, hrefOf)` sets the SVG's view box to fit every category, draws a Bézier curve from each category in `after` to the category, then for each category a link containing a rounded box (wider for names over 21 characters), its name and its problem count. Vertical positions are scaled by 0.55 to fit the screen.
- **`tools/validate.py <file> <reference.py> [wrong.py …]`.** Checks the file's shape (section 4.6.1 and the rules above), then runs every case through the harness with the reference (each case within a fifth of the time limit), the starter code and each wrong solution. Prints `OK` or each problem found, and exits with an error status on failure.
- **`tools/validate.py --data`.** Checks the manifest, categories and pool against each other and the challenge files (section 4.6.3), including that each problem's `id`, `title` and `difficulty` match its file, that every image exists and that every solution is complete and compiles; it does not run the solutions. It reads only and prints one `FAIL` line per problem found.
- **`tools/offline.py`.** `download` fetches CodeMirror, Pyodide and the problems' videos into `offline/`, continuing where it stopped; `serve` serves the site from local copies, replacing the CDN addresses and video links as it sends the files; `status` lists what is missing.

### 5.8 Challenge bank

The bank is the NeetCode 250 as listed in the manifest: 18 categories and 250 problems (Easy 60, Medium 155, Hard 35). Every problem has a challenge file, with 874 solutions in all; 75 of the files show images, 130 in total. `tools/validate.py --data` reports how many problems have a file.

The assessment wheel's pool (`data/assessment.json`) is the six original challenges:

| Challenge | Function | Sample | Hidden | Total |
| --- | --- | --- | --- | --- |
| Number of Islands | `numIslands` | 3 | 19 | 22 |
| Course Schedule | `canFinish` | 3 | 18 | 21 |
| Graph Valid Tree | `validTree` | 3 | 21 | 24 |
| Meeting Rooms | `canAttendMeetings` | 3 | 20 | 23 |
| Top K Frequent Elements | `topKFrequent` | 3 | 19 | 22 |
| Task Scheduler | `leastInterval` | 3 | 21 | 24 |
| **Total** | | **18** | **118** | **136** |

---

## 6. Implementation

### 6.1 Technology stack

| Concern | Choice | Version |
| --- | --- | --- |
| Markup and styling | HTML5, CSS3 | n/a |
| Application logic | JavaScript (ES2020, no transpilation) | n/a |
| Python runtime | Pyodide | 0.26.4 |
| Editor | CodeMirror | 5.65.16 |
| Data format | JSON | n/a |
| Hosting | GitHub Pages | n/a |
| Version control | Git | n/a |

### 6.2 Repository structure

```
.
├── index.html
├── 404.html
├── favicon.ico
├── site.webmanifest
├── robots.txt
├── sitemap.xml
├── LICENSE  LICENSE-NEETCODE
├── README.md
├── .editorconfig  .gitignore  .nojekyll
├── assets/
│   ├── css/styles.css
│   ├── js/               main.js, and the modules in core/, coding/, modes/ and workers/
│   ├── python/harness.py
│   └── img/ (favicon.svg, PNG icons, og-image.png)
├── data/
│   ├── manifest.json     the problems, difficulties and link buttons
│   ├── categories.json   the roadmap's categories
│   ├── assessment.json   the assessment wheel's pool
│   ├── cheatsheet.json   the Python cheat sheet
│   └── challenges/
│       ├── <slug>.json   one file per challenge: statement, tests and solutions
│       └── images/       the statements' images, <slug>-<n>
├── tools/{validate.py, hints.py, offline.py}
├── tests/browser.mjs
└── docs/V-MODEL.md
```

### 6.3 Implementation rules

| Rule | Detail |
| --- | --- |
| Style | `.editorconfig`: UTF-8, LF line endings, two-space indentation (four for Python) |
| Safety | Escape before render; strict mode (as every ES module is); guarded storage access |
| Separation | No inline logic in HTML except the structured-data block; data never embedded in code |
| Compatibility | Standard APIs; `webkit` fallback for full screen; `-webkit-user-select` |
| Dependencies | Only two third-party libraries, pinned to exact versions |
| Naming | Challenge files are named by the LeetCode slug, as in the manifest, and their images `<slug>-<n>`; addresses use the LeetCode number |
| Navigation | Page links are `<a href data-nav>`; every page change goes through `go()` or `backTo()`, never by setting `location` |
| Data | No problem, category or link is written in code; they come from the manifest (FR-24) |
| Design system | Colours and font sizes only from the CSS variables in `styles.css`; gate pages reuse the `.gatebox` and `.box-head` styles |

### 6.4 Build and release

There is no build step. A release is a commit on `main` with the release raised in `index.html` (every `?v=`, which the page adds to every file it loads); GitHub Pages publishes the files. Before release the maintainer runs `tools/validate.py --data` (no failures), `tools/validate.py` on every changed challenge file, and the checks in section 11.

### 6.5 Procedure: adding a challenge

1. Write `data/challenges/<slug>.json` (section 4.6.1), the statement in your own words; compute every `expected` value with a reference solution. Put its images in `data/challenges/images/` and, for the solutions menu, add `solutions` (section 5.6).
2. Run `python -I tools/validate.py data/challenges/<slug>.json <reference.py> <wrong.py>` until it prints `OK`. Keep the reference and wrong solutions outside the repository.
3. If the problem is new to the practice pages, add it to `data/manifest.json` (and its category, if new); then run `python -I tools/validate.py --data` and fix anything it reports.
4. For the assessment wheel, add the name to `data/assessment.json`.
5. Open `?page=code-problem&problem=<id>` and run test ST-12 (correct solution accepted, wrong solution rejected).

Adding a category needs only step 3: its name, slug, place on the map (`x`, `y`) and the categories it follows (`after`).

---

## 7. Unit test specification

Level: individual functions and modules in isolation. Pairs with the implementation (section 6).

Status values: **Verified (static)** = evidenced by file analysis (section 11); **Verified (automated)** = executed by a script or in headless Chrome, with the result recorded in section 11; **Planned** = specified, not yet executed.

| ID | Unit | Test objective | Input | Expected result | Req. | Status |
| --- | --- | --- | --- | --- | --- | --- |
| UT-01 | `harness.run_case` | Return value of a method | Valid `Solution`, simple args | `{ok:true, result:<value>}` | FR-03 | Planned |
| UT-02 | `harness.run_case` | Standard output capture | Code that prints | `stdout` contains the printed text | FR-05 | Planned |
| UT-03 | `harness.run_case` | Exception handling | Code that raises | `{ok:false, error:<traceback>}`; harness frames removed; at most 12 lines | FR-05 | Planned |
| UT-04 | `harness.run_case` | Top-level function fallback | Function defined without a class | Function is called | FR-03 | Planned |
| UT-05 | `harness.run_case` | Missing function | Code without the required name | `NameError` hint in `error` | FR-05 | Planned |
| UT-06 | `harness.load_user` | Syntax error | `def f(:` | Raises; page shows Compile Error | FR-05 | Planned |
| UT-07 | `harness.same` | Ordered comparison | `[1,2]` vs `[2,1]` | Not equal | FR-05 | Verified (automated) |
| UT-08 | `harness.same` | Order-free comparisons | `unordered`: `[1,2]` vs `[2,1]`; `unordered-deep`: `[[2,1],[3]]` vs `[[3],[1,2]]`; `float`: `2.000001` vs `2` | Equal | FR-15 | Verified (automated) |
| UT-09 | `harness.same` | Type strictness | `1` vs `true`, `"1"` vs `1` | Not equal | FR-05 | Verified (automated) |
| UT-10 | `prettyName` | Slug conversion | `top-k-frequent-elements` | `Top K Frequent Elements` | FR-08 | Planned |
| UT-11 | `fmtArg` | Truncation | Value over 600 characters | Truncated with length note | NFR-09 | Planned |
| UT-12 | `loadProblem` | Name validation | `../x`, `a b`, empty | Rejected with "invalid challenge name"; no fetch | NFR-05 | Planned |
| UT-13 | `esc`, `inline` | Escaping | `<script>x</script>`, `` `a<b` `` | Output contains `&lt;`; no raw tag | NFR-05 | Planned |
| UT-14 | `startTimer` | Start-time rules | Missing, future and older-than-12-hours values | Start time reset to now | FR-11 | Planned |
| UT-15 | `startTimer` | Format | 59 s, 3 600 s, 3 661 s | `00:59`, `1:00:00`, `1:01:01` | FR-11 | Planned |
| UT-16 | `spinWheel` | Landing position | Each index 0 to n-1 | Final angle places the target segment under the pointer | FR-08 | Planned |
| UT-17 | Challenge schema | Required fields and types | Every challenge file | All required fields present; `args` is an array; `hidden` is boolean | FR-14 | Verified (static) |
| UT-18 | Challenge data | Expected values | Every test case | Matches an independent reference solution; inputs within the stated constraints | FR-04 | Verified (static) |
| UT-19 | JavaScript sources | Syntax | Every file in `assets/js/` | Parse without errors | NFR-07 | Verified (static) |
| UT-20 | Site files | Well-formedness | `site.webmanifest`, `data/assessment.json`, `data/manifest.json`, `sitemap.xml`, JSON-LD block | Parse without errors | NFR-08 | Verified (static) |
| UT-21 | `harness` data structures | Conversion both ways | Reverse a list (`ListNode`), invert a tree (`TreeNode`), clone a graph (`Node`) | Answers converted back to LeetCode's arrays and judged right; a wrong answer judged wrong | FR-25 | Verified (automated) |
| UT-22 | `harness` call forms | In place, design, driver, checker | Merge Sorted Array (`inPlace`), Min Stack (`design`), Guess Number (`driver`), Course Schedule II (`checker`) | Each judged right with a correct solution and wrong with a wrong one | FR-25, FR-15 | Verified (automated) |
| UT-23 | `harness` | Cyclic structure | A solution returning a list with a cycle | Conversion stops at the node limit; case reported, page not hung | FR-25, NFR-04 | Planned |
| UT-24 | `tools/validate.py` | Accepts a good file | Each challenge file with its reference and a wrong solution | `OK`; reference passes all cases; starter and wrong solution each fail one | NFR-12 | Verified (automated) |
| UT-25 | `tools/validate.py` | Rejects a bad file | A file with a missing field, a duplicate case, one sample case, or a wrong `expected` | Error reported for each; non-zero exit | NFR-12 | Planned |
| UT-26 | `tools/validate.py --data` | Data checks | A problem with an unknown category, a category following a missing one, a duplicate slug, an unknown difficulty | One `FAIL` line for each | FR-24, NFR-12 | Planned |
| UT-27 | `tools/validate.py --data` | Fields match the files | Change a problem's title in the manifest; run | A `FAIL` line naming the problem and both titles; exit code 1; nothing rewritten | FR-24 | Verified (manual) |
| UT-28 | `href(page, params)` | Canonical addresses | `href("code-category", {category:"trees", problem:"x"})` and others | Only the parameters the page uses, in a fixed order: `?page=code-category&category=trees` | FR-18 | Planned |
| UT-29 | `drawRoadmap` | Map from data | The manifest's 18 categories | 18 links with name and count; one curve per `after` entry; all boxes inside the view box | FR-20, FR-24 | Planned |
| UT-30 | Challenge `solutions` | Correct answers | Run every solution on its problem's cases in Pyodide | No wrong answer; one that exceeds a limit carries a `note` | FR-27 | Verified (automated) |

Exit criterion: all unit tests pass, with no open defect of severity high.

---

## 8. Integration test specification

Level: interaction between modules and with external services. Pairs with module design (section 5).

| ID | Interface under test | Objective | Procedure | Expected result | Req. | Status |
| --- | --- | --- | --- | --- | --- | --- |
| IT-01 | Page and worker | Start-up handshake | Load the page; watch status text | "Loading Python…", then no text once `ready` is received | NFR-03 | Planned |
| IT-02 | Page and harness file | Harness delivery | Block `harness.py`; load page | Status "Python failed to load"; page does not crash | NFR-09 | Planned |
| IT-03 | Page, worker, harness | Successful run | Correct solution; **Run** | Per-case messages then `done`; verdict Accepted | FR-03 | Planned |
| IT-04 | Page, worker | Compile error path | Syntax error; **Run** | `compile_error`; verdict Compile Error; no case rows | FR-05 | Planned |
| IT-05 | Page, worker | Runtime error path | Code raising in a case | Verdict Runtime Error; traceback shown | FR-05 | Planned |
| IT-06 | Page, worker | Time-limit path | `while True: pass`; **Run** | Within the limit plus 1 s: worker restarted, verdict Time Limit Exceeded; later cases Not run | FR-06, NFR-04 | Planned |
| IT-07 | Page, worker | Recovery after timeout | Run an endless loop, then a correct solution | Second run is Accepted (fresh interpreter) | FR-06 | Planned |
| IT-08 | Page and challenge loader | Fixed challenge | Open `?page=code-rules&challenge=621`; I Agree and Begin | Task Scheduler loads; no wheel | FR-07 | Planned |
| IT-09 | Page and challenge loader | Unknown challenge | Open `?challenge=missing` | Error message with server hint; page does not crash | FR-07 | Planned |
| IT-10 | Page, index, wheel | Random selection | Open the page without a parameter; confirm rules | Wheel spins, stops on a name from `assessment.json`; URL updated; challenge loads | FR-08 | Planned |
| IT-11 | Page and address bar | Reload after wheel | Reload after IT-10 | Same challenge, no wheel | FR-08 | Planned |
| IT-12 | Page and `localStorage` | Code persistence | Type code; reload | Code restored; Reset restores starter code | FR-02, FR-16 | Planned |
| IT-13 | Page and `localStorage` | Storage blocked | Disable site storage; use the page | Page works; nothing is saved | NFR-06 | Planned |
| IT-14 | Page and Fullscreen API | Full screen on confirm | Confirm rules | Full screen entered (or refused silently); copyright hidden in full screen | FR-10, FR-17 | Planned |
| IT-15 | Page and CDN | CodeMirror unavailable | Block the CodeMirror host | Plain text-area fallback; Run still works | FR-02 | Planned |
| IT-16 | Page and CDN | Pyodide unavailable | Block jsDelivr | "Python failed to load"; Run reports a clear error | NFR-09 | Planned |
| IT-17 | Page and challenge data | Index consistency | Compare `assessment.json` with the files | Every listed name has a file; every file is listed | FR-14 | Verified (static) |
| IT-18 | Router and history, assessment | Assessment addresses | Open the site; dial to Assessment; Continue; ‹ Back; browser Forward; I Agree and Begin; wait for the wheel; Begin | Addresses `page=mode`, `page=code-rules`, back to `page=mode`, forward to `page=code-rules`, then `page=code-selection`, `page=code-selection&challenge=<id>`, `page=code-assessment&challenge=<id>` | FR-18, FR-23 | Verified (automated) |
| IT-19 | Router | No skipping the rules | Open `?page=code-assessment&challenge=621` and `?page=code-selection` | Rules page each time, with the named challenge kept; address replaced, not added | FR-07, FR-18 | Verified (automated) |
| IT-20 | Mode dial | Open on the dial | Open the site with no parameter | Dial at Off; Continue disabled; address `page=mode` | FR-19 | Planned |
| IT-21 | Mode dial | Choose a mode | Turn to Assessment by click, drag and arrow keys; Continue. Repeat with Practice | Rules page (`page=code-rules`); roadmap (`page=code-practice`) | FR-19 | Planned |
| IT-22 | Roadmap and manifest | Roadmap from data | Open `?page=code-practice` | 18 category boxes with counts summing to 250; summary "250 problems · Easy 60 · Medium 155 · Hard 35"; no progress bars | FR-20, FR-24 | Planned |
| IT-23 | Router and history, practice | Four practice pages | Dial to Practice; Continue; click a category; click a problem; then browser Back three times and Forward three times | Addresses `page=code-practice`, `page=code-category&category=<slug>`, `page=code-problem&problem=<id>`; Back and Forward show each page again | FR-18, FR-21, FR-22 | Verified (automated) |
| IT-24 | ‹ Back and history | Both Backs agree | On each practice page and on the rules page, click ‹ Back, and compare with the browser's Back | Same page reached; `history.length` unchanged by ‹ Back | FR-23 | Verified (automated) |
| IT-25 | ‹ Back after a deep link | Page above when there is no history | Open `?page=code-problem&problem=70` (Climbing Stairs) in a new tab; click ‹ Back; then the browser's Back | ‹ Back opens 1-D Dynamic Programming's list; Back returns to the problem | FR-23 | Verified (automated) |
| IT-26 | Router | Address correction | Open an unknown page, an unknown category, an unknown problem, and a page with extra parameters | Mode selector; roadmap; roadmap; the same page without the extra parameters; each by replacement | FR-18 | Verified (automated) |
| IT-27 | Problem list | Scroll kept | Scroll a long list; open a problem; Back | The list shows at the same scroll position | FR-21 | Verified (automated) |
| IT-28 | Wheel and session storage | Pick not re-rolled | After the wheel stops: reload; Back during the coding page | The same challenge each time, without spinning | FR-08, FR-18 | Verified (automated) |
| IT-29 | Timer and storage | Timers per page | Open the assessment; separately open two practice problems, switching between them | Assessment timer runs from Begin; each practice problem counts from its first opening and keeps counting while another is shown | FR-11 | Verified (automated) |
| IT-30 | Practice coding, worker | Practice runs | Open a practice problem with a file; Run and Submit with a correct solution and with the starter code | Accepted on all cases; starter Wrong Answer; links shown | FR-22 | Verified (automated) |
| IT-31 | Practice coding | Stub | Open a problem that has no challenge file | Title, difficulty, links and editor; Run and Submit disabled; "No test cases" note | FR-22 | Verified (automated) |
| IT-32 | Assessment coding | Integrity | On the assessment coding page | ‹ Back to the wheel; no external links; timer running | FR-23, FR-13 | Verified (automated) |
| IT-33 | Manifest | Data-driven change | Add a category and a problem to a copy of the manifest; reload | New box on the roadmap with its curve; new row in its list with its links; no code changed | FR-24 | Planned |
| IT-34 | Manifest | Manifest unavailable | Block `data/manifest.json` | Mode selector and assessment work; roadmap empty; no crash | FR-24, NFR-09 | Planned |
| IT-35 | Pages and titles | Tab titles | Visit each of the seven pages | Tab titles as in section 4.4.1 | FR-18 | Planned |
| IT-36 | Wheel and session storage | New tab spins | After IT-28, open the site in a new tab and start an assessment | The wheel spins again | FR-08 | Planned |
| IT-37 | Editor clipboard | Paste by mode | Paste into the editor in practice, then during an assessment | Pasted in practice; blocked in the assessment | FR-13 | Planned |
| IT-38 | Marker board | Draw on a problem | Open the board; draw on the text and on the editor; scroll; erase; Undo; Clear; Ctrl+Z; Done; type in the editor; open another problem and come back | Marks on the text scroll with it; each step undone once; the page works again after Done; each problem shows its own marks | FR-26 | Verified (automated) |
| IT-39 | Solutions menu | Own code kept | In practice, type code; open a solution; Run; change it; Reset; choose My Code; reload; open the same problem as an assessment | Solution shown and Accepted; Reset restores it; own code returns, also after the reload; no menu in the assessment | FR-27 | Verified (automated) |
| IT-40 | Ask AI menu | Question and links | In practice, open the menu with starter code, own code and a solution shown; choose a site; open an assessment | Question fits each case; the address decodes to it; the clipboard holds it; the site opens in a new tab; no menu in the assessment | FR-28 | Verified (automated); that each site shows the question is Planned |
| IT-41 | Cheat sheet | Open and close | In practice, open the cheat sheet; type in the editor; close it with its button, Esc, Description and the marker; open another problem; open an assessment | Every section and row of `data/cheatsheet.json` is shown; the editor stays usable; the problem text returns at the same scroll position; no button in the assessment | FR-29 | Verified (automated) |
| IT-42 | Search and lists | Search and filter | Search by name, number, with other spacing and capitals; filter; open a result and go Back; reload; clear; type and open a problem at once | Matching problems in place of the map; same results after Back and reload; the map returns | FR-30 | Verified (automated) |
| IT-43 | Styles and panes | Phone layout | At 390, 360 and 844 px (sideways) with touch, open every page; switch panes; choose a solution; Submit; open Ask AI | Nothing wider than the screen; every button in reach; one pane at a time; Submit shows the result | FR-31 | Verified (automated, emulated phone) |
| IT-44 | Report | Finish | A wrong Submit, leave the window, correct the code, Finish twice, download, reload, Back | Report and file show the final result, one submission, one absence and the code; a reload keeps it; Back opens the rules; a second assessment gets another address and the first still shows the first report | FR-32 | Verified (automated) |
| IT-45 | Cheat count | Leaving, copy, cut, paste | Leave the window; press Ctrl+V, Ctrl+C and Ctrl+X, held down; copy and paste by event outside the code; use other shortcuts; Finish | Each blocked and counted once, others not counted; the report has the total, the count of each kind and a line per try; practice counts nothing | FR-33 | Verified (automated) |
| IT-46 | Hints | Open and close | Open a practice problem; open and close a hint; read every challenge file; open an assessment | All hints closed at first; only the clicked one opens, with the file's text; every file has hints; none in the assessment | FR-34 | Verified (automated) |

Exit criterion: all integration tests pass; every message type in section 4.7.1 has been exercised.

---

## 9. System test specification

Level: the complete System in a real browser, against the system requirements and design (sections 3 and 4).

### 9.1 Functional system tests

| ID | Scenario | Steps | Expected result | Req. | Status |
| --- | --- | --- | --- | --- | --- |
| ST-01 | Layout | Open the page and accept the rules | Description about 40% and code area about 60% of the width; editor above, Testcase and Test Result below | FR-01, FR-12 | Planned |
| ST-02 | Pane resizing | Drag both dividers | Panes resize within limits; editor refreshes | FR-12 | Planned |
| ST-03 | Statement content | Open each challenge | Title, description, examples, constraints and follow-up (where present) shown; no difficulty label | FR-01 | Planned |
| ST-04 | Rules gate | Open; do not confirm | Assessment is not reachable; button is the only way forward | FR-09 | Planned |
| ST-05 | No countdown | Begin | The assessment screen at once | FR-09 | Planned |
| ST-06 | Timer | Wait 65 s; reload; wait | Shows `01:05`, then continues from the stored start after reload | FR-11 | Planned |
| ST-07 | Timer expiry | Set a stored start older than 12 hours; reload | Timer restarts from `00:00` | FR-11 | Planned |
| ST-08 | Run, accepted | Correct solution; **Run** | Verdict Accepted; "n / n sample cases passed" | FR-03, FR-05 | Planned |
| ST-09 | Run, wrong | Wrong solution; **Run** | Verdict Wrong Answer; input, output, expected shown | FR-05 | Planned |
| ST-10 | Submit, hidden failure | Solution correct on samples only; **Submit** | Wrong Answer; "Failed on testcase k (hidden)"; counts shown | FR-04, FR-05 | Planned |
| ST-11 | Submit, accepted | Correct solution; **Submit** | Accepted; "n / n testcases passed" and runtime | FR-04 | Planned |
| ST-12 | New-challenge check | For each challenge: submit a correct solution, then a wrong one | Correct is Accepted; wrong is rejected | FR-14 | Planned |
| ST-13 | Unordered answer | Top K Frequent Elements: return the answer in reverse order | Accepted | FR-15 | Planned |
| ST-14 | Statement protection | In an assessment, then in practice: select with mouse, Ctrl+A, Ctrl+C, right-click, drag on the statement | Assessment: no selection, no copy, no menu. Practice: all work | FR-13 | Planned |
| ST-31 | Indent guides | Type a nested block (`def`, `for`, `if`) with a blank line inside it; indent and dedent lines | A thin line at each indent level, continued across the blank line; lines update as indentation changes | FR-02 | Planned |
| ST-32 | Full screen kept | Safari (macOS) and Chrome: accept the rules, then click Run and Submit several times and press Cmd/Ctrl+Enter | The page stays in full screen; no message is shown | FR-10 | Planned |
| ST-15 | Shortcut | Press Ctrl+Enter (Windows, Linux) and Cmd+Enter (macOS) in the editor | Run starts | FR-03 | Planned |
| ST-16 | Copyright notice | View in a normal window, then full screen | Shown with a link and no underline; hidden in full screen | FR-17 | Planned |
| ST-17 | Verdict order | Cause each verdict type | Verdict text is shown first in the result panel | NFR-09 | Planned |
| ST-33 | Practice end to end | From the dial: Practice, a category, a problem; solve it; ‹ Back to the list; open another; browser Back twice | Each page as in section 4.4.1; code and timer kept per problem; Back returns through the same pages | FR-18 to FR-23 | Planned |
| ST-34 | Consistent pages | Visit every gate page | The coding page's header bar on all; ‹ Back at the top left of every page but the dial; no hint lines on the dial | FR-19, FR-23 | Planned |
| ST-35 | New-tab links | Ctrl-click and middle-click a roadmap box, a problem title and ‹ Back | Each opens in a new tab at the right address; the current tab is unchanged | FR-18, FR-21 | Planned |
| ST-36 | Practice link buttons | Click 🎥, 📄 and 🔗 on a list row and on a coding page | The video, NeetCode page and LeetCode page open in new tabs; the current page is unchanged | FR-21, FR-22 | Planned |
| ST-37 | NeetCode 250 coverage | Open every problem in the manifest | Every problem shows a statement, tests and solutions; Submit with its reference solution is Accepted | FR-22, FR-25 | Planned |

### 9.2 Non-functional system tests

| ID | Attribute | Procedure | Pass criterion | Req. | Status |
| --- | --- | --- | --- | --- | --- |
| ST-20 | Performance | Cold load on a 20 Mbit/s link; measure time to "Python ready" | 30 s or less; warm cache noticeably faster | NFR-03 | Planned |
| ST-21 | Responsiveness | Run `while True: pass` and interact with the page | Page stays responsive; Time Limit Exceeded within the limit plus 1 s | NFR-04 | Planned |
| ST-22 | Maximum input | Submit a linear-time solution to each challenge | Accepted within 5 s per case | NFR-03 | Planned |
| ST-23 | Compatibility | Repeat ST-05, ST-08, ST-11 on Chrome, Edge, Firefox (Windows, macOS, Linux) and Safari (macOS) | All pass | NFR-02, NFR-10 | Planned |
| ST-24 | Injection | Put `<img src=x onerror=alert(1)>` in a test challenge title and a candidate `print` | Rendered as text; no script runs | NFR-05 | Planned |
| ST-25 | Path handling | Open `?challenge=../README`, `?challenge=a/b` | "invalid challenge name"; no request outside `data/challenges/` | NFR-05 | Planned |
| ST-26 | Privacy | Inspect cookies and network requests | No cookies; only requests to the host, jsDelivr and cdnjs | NFR-06 | Planned |
| ST-27 | Discoverability | Validate head metadata, `robots.txt`, `sitemap.xml`, manifest and favicons with standard validators | No errors; robots allows indexing; canonical and sitemap addresses are consistent | NFR-08 | Planned |
| ST-28 | Error page | Open an unknown path on the live site | `404.html` served, with `noindex` | NFR-08 | Planned |
| ST-29 | Licensing | Check `LICENSE` | MIT text present | NFR-11 | Verified (static) |
| ST-30 | Statelessness | Review the code and network log for server calls | No server-side component | NFR-01 | Verified (static) |

### 9.3 Browser and platform matrix

| Platform | Chrome | Edge | Firefox | Safari |
| --- | --- | --- | --- | --- |
| Windows 10/11 | Planned | Planned | Planned | n/a |
| macOS | Planned | Planned | Planned | Planned |
| Linux | Planned | n/a | Planned | n/a |

Exit criterion: all system tests pass on the matrix, with no open high-severity defect.

---

## 10. Acceptance test and validation

Level: confirm that the System meets the interviewer's and candidate's real needs (section 3.2). Pairs with stakeholder needs.

### 10.1 Validation approach

A pilot with at least three interviewers and five candidates (or colleagues acting as candidates), using the live site, followed by a short questionnaire (scale 1 to 5) and observation notes.

### 10.2 Acceptance criteria

| ID | Need | Acceptance scenario | Acceptance criterion | Status |
| --- | --- | --- | --- | --- |
| AT-01 | SN-01 | Candidate sees the problem and editor | 90% of candidates find the layout familiar and need no help to start | Planned |
| AT-02 | SN-02 | Candidate writes and runs code without installation | 100% of pilot sessions run Python without setup | Planned |
| AT-03 | SN-03 | A solution that passes samples but fails an edge case is submitted | Submit reports the failure; a correct solution is Accepted | Planned |
| AT-04 | SN-04 | Candidate reads and accepts the rules | 100% of sessions pass through the gate; wording judged clear and professional by interviewers (average 4 or more) | Planned |
| AT-05 | SN-05 | Elapsed time is visible | Interviewer can state the time spent after a session; timer is correct within 2 seconds | Planned |
| AT-06 | SN-06 | Interviewer sends a fixed link, then a random link | Fixed link opens the named challenge; random link picks one and keeps it on reload | Planned |
| AT-07 | SN-07 | Interviewer adds a challenge | A new challenge is live within 30 minutes by following section 6.5, with no code change | Planned |
| AT-08 | SN-08 | Deployment and operation | Hosted on GitHub Pages with no server, cost or credentials | Verified (design) |
| AT-09 | SN-09 | Link shared in a message; site searched | Preview shows title, description and image; site is indexable | Planned |
| AT-10 | SN-10 | A learner practises without help | From the dial, 90% of learners reach a problem of a chosen category and open its video within 1 minute | Planned |
| AT-11 | SN-11 | Users move with Back, Forward, reload and shared links | No user in the pilot reports being lost or sent to an unexpected page | Planned |

### 10.3 Validation questions for the pilot

1. Was the problem statement and the layout clear and familiar?
2. Were Run and Submit results easy to understand?
3. Did the timer and rules screen feel appropriate for an interview?
4. Did anything block or confuse you?
5. Would you use this tool for a real interview? (yes, with changes, no)

### 10.4 Sign-off

| Role | Name | Decision | Date |
| --- | --- | --- | --- |
| Interviewer representative | | | |
| Maintainer | | | |

---

## 11. Verification evidence to date

The following checks have been performed by static analysis of the files, by scripts, and by driving the site in headless Chrome (Node.js over the DevTools protocol, a fresh profile and the cache disabled) against a local server. Tests with status Planned in sections 7 to 10 have **not** been executed yet.

| Evidence | Method | Result |
| --- | --- | --- |
| JavaScript syntax | Node.js `--check` on `app.js`, `wheel.js`, `pyodide-worker.js` | No errors |
| JSON validity | Parse of all challenge files, `assessment.json`, `site.webmanifest`, JSON-LD block | No errors |
| XML validity | Parse of `sitemap.xml` | No errors |
| Static serving | Local HTTP server returned status 200 for the page, scripts, harness, challenge files and favicon | Pass |
| Index consistency | Six names in `assessment.json`; six challenge files | Consistent |
| Expected values | Each challenge generated with a reference solution (breadth-first search for islands, topological sort for Course Schedule, union-find for Graph Valid Tree, sort-and-scan for Meeting Rooms, frequency count for Top K, closed formula for Task Scheduler) | Complete |
| Independent cross-check | Task Scheduler formula compared with a heap-based simulation on 3 000 random small inputs | Agreed |
| Input bounds | Generation scripts asserted the stated constraints; Graph Valid Tree and Course Schedule checked for duplicate pairs; Top K checked for a unique answer | Pass |
| Cross-browser review | Code review of vendor-specific APIs; added `webkit` full screen fallback and Cmd+Enter | Done |
| Navigation (v1.1) | Headless Chrome, 32 checks: both modes' pages, Back and Forward, ‹ Back without growing history, reload, deep links, address corrections, scroll kept, the wheel's pick kept, assessment integrity (IT-18, IT-19, IT-23 to IT-28, IT-32) | All passed; no JavaScript errors |
| Timers (v1.1) | Headless Chrome: assessment timer after Begin, also after visiting practice in the same tab; practice timer per problem (3.5 s gives `00:03`; a second problem starts at `00:01`; the first reads `00:05` on return) (IT-29) | Passed |
| Runs in the page (v1.1) | Headless Chrome with Pyodide: a practice problem's reference solution Run 3/3 and Submit 22/22 Accepted; starter code Wrong Answer 0/22; a stub page shows links and disables Run (IT-30, IT-31) | Passed |
| Manifest as data source (v1.1) | The navigation run above repeated after moving all practice data to `data/manifest.json`; screenshots of a problem list and a coding page | All passed; lists, durations and link buttons drawn from the manifest |
| Harness v2 (v1.1) | Scripted cases: linked list, tree and graph conversion; in place; design; driver; checker; `float`, `unordered`, `unordered-deep`, `exact` (UT-07 to UT-09, UT-21, UT-22) | Right answers judged right, a deliberately wrong answer judged wrong |
| Challenge files (v1.1) | `tools/validate.py` on the six original files and the files written so far, each with a reference and a wrong solution (UT-24) | `OK` for each; files still being written are validated as they are added |
| Solutions (v1.4) | Every solution run on its problem's cases in CPython and in Pyodide 0.26.4 under Node.js, 5 s per case; after three timeouts a solution's remaining cases are skipped (UT-30) | 874 solutions, no wrong answer; 145 carry a note for the time, recursion or API-call limit; one more left out, because the checker of Construct Quad Tree rejects shared nodes |
| Solutions menu (v1.4) | Headless Chrome, 12 checks: menu, own code kept and restored, Reset, reload, next problem, assessment without the menu (IT-39) | All passed |
| Data folder (v1.5) | Headless Chrome: all 250 challenge files, 874 solutions and every statement image load from `data/challenges/`; a practice Submit; an assessment opens | All passed |
| Modules (v1.7) | `node tests/browser.mjs` before and after splitting `app.js` into modules: navigation, editor, runs, judging, menus, marker, assessment, data (73 checks); then with the cheat sheet's checks added (IT-41); the coding page also served by `tools/offline.py` | All passed, with no JavaScript errors |
| Search, phone layout and report (v1.8) | `node tests/browser.mjs` with new groups for each (IT-42 to IT-44), in headless Chrome, phones emulated by size and touch | All passed; not yet tried on a real phone |
| Data checks (v1.1) | `tools/validate.py --data` (UT-26, UT-27) | 250 problems, 18 categories, 6 in the pool, no failures |

---

## 12. Requirements traceability matrix

| Requirement | Design | Module | Unit tests | Integration tests | System tests | Acceptance |
| --- | --- | --- | --- | --- | --- | --- |
| FR-01 | 4.2, 4.6.1 | M-03 `renderDescription`, M-07 | UT-13, UT-17 | IT-08, IT-30 | ST-01, ST-03 | AT-01 |
| FR-02 | 4.2 | M-03 `initEditor`, `updateIndentGuides` | n/a | IT-12, IT-15 | ST-01, ST-31 | AT-01, AT-02 |
| FR-03 | 4.4.4 | M-03 `run`, M-05, M-06 | UT-01, UT-04 | IT-03, IT-30 | ST-08, ST-15 | AT-02 |
| FR-04 | 4.4.4, 4.5 | M-03 `run` | UT-18 | IT-03, IT-30 | ST-10, ST-11 | AT-03 |
| FR-05 | 4.5, 4.7.2 | M-03 `renderBottom`, M-06 `same` | UT-02, UT-03, UT-05, UT-06, UT-07, UT-09 | IT-04, IT-05 | ST-09, ST-10, ST-17 | AT-02, AT-03 |
| FR-06 | DD-02, DD-05, DD-06 | M-03 `execute`, M-05 | n/a | IT-06, IT-07 | ST-21 | AT-02 |
| FR-07 | 4.4.1, 4.4.2 | M-03 `loadProblem`, `render`, gate handler | UT-12 | IT-08, IT-09, IT-19 | ST-25 | AT-06 |
| FR-08 | DD-08, 4.4.2 | M-03 `pickWithWheel`, `keptPick`, M-04 | UT-10, UT-16 | IT-10, IT-11, IT-28, IT-36 | n/a | AT-06 |
| FR-09 | 4.4.2 | M-03 gate handler, `startCheatWatch`, M-01 | n/a | n/a | ST-04, ST-05 | AT-04 |
| FR-10 | 4.7.3 | M-03 `enterFullscreen`, `onFullscreenChange`, `run` | n/a | IT-14 | ST-16, ST-32 | AT-04 |
| FR-11 | DD-09, 4.6.4 | M-03 `startTimer` | UT-14, UT-15 | IT-29 | ST-06, ST-07 | AT-05 |
| FR-12 | 4.2 | M-02, M-03 `drag` | n/a | n/a | ST-01, ST-02 | AT-01 |
| FR-13 | 4.8 | M-03 `block`, M-02 | n/a | IT-37 | ST-14 | AT-04 |
| FR-14 | DD-03, DD-15, 4.6 | M-07, M-03, M-10 | UT-17, UT-18 | IT-17 | ST-12 | AT-07 |
| FR-15 | DD-04, 5.5 | M-06 `same`, checker | UT-08, UT-22 | IT-30 | ST-13 | AT-03 |
| FR-16 | 4.6.4 | M-03 | n/a | IT-12 | n/a | AT-02 |
| FR-17 | 4.2, 4.9 | M-01, M-02 | n/a | IT-14 | ST-16 | AT-09 |
| FR-18 | DD-11 to DD-14, DD-18, 4.4.1 | M-03 `href`, `go`, `render`, `showGate`, `popstate` | UT-28 | IT-18, IT-19, IT-23, IT-26, IT-35 | ST-33, ST-35 | AT-11 |
| FR-19 | 4.4.1, 5.7 | M-01, M-02, M-03 `chooseMode`, M-09 | n/a | IT-20, IT-21 | ST-34 | AT-10 |
| FR-20 | 4.4.1, 5.7 | M-01, M-02, M-03 `drawPractice`, M-10 `drawRoadmap` | UT-29 | IT-22 | ST-33 | AT-10 |
| FR-21 | 4.4.1, 4.4.3 | M-03 `showCategory`, `problemLinks` | n/a | IT-23, IT-27 | ST-33, ST-35, ST-36 | AT-10 |
| FR-22 | 4.4.3 | M-03 `showPracticeProblem`, `loadStub`, `renderDescription` | n/a | IT-23, IT-30, IT-31 | ST-33, ST-36, ST-37 | AT-10 |
| FR-23 | DD-12, DD-16, 4.4.1 | M-03 `backTo`, `showGate`, M-02 | n/a | IT-18, IT-24, IT-25, IT-32 | ST-34 | AT-11 |
| FR-24 | DD-15, 4.6.3 | M-07 manifest, M-10, M-03 `drawPractice`, `problemLinks`, M-11 | UT-26, UT-27, UT-29 | IT-22, IT-33, IT-34 | n/a | AT-07 |
| FR-25 | DD-04, 5.5 | M-06 | UT-21, UT-22, UT-23 | IT-30 | ST-37 | AT-10 |
| FR-26 | n/a | M-12, M-03 `showProblem`, M-01, M-02 | UT-19 | IT-38 | n/a | n/a |
| FR-27 | DD-19 | M-03 `renderSolutions`, `openSolution`, M-07 | UT-30 | IT-39 | n/a | n/a |
| FR-28 | DD-20 | M-03 `aiQuestion`, `openAskAi`, M-07 manifest | n/a | IT-40 | n/a | n/a |
| FR-29 | n/a | M-13, M-12, M-01, M-02 | n/a | IT-41 | n/a | n/a |
| FR-30 | n/a | M-14, M-03 `showCategory` | n/a | IT-42 | n/a | n/a |
| FR-31 | DD-22 | M-02, M-03 `showPane` | n/a | IT-43 | n/a | n/a |
| FR-32 | DD-23 | M-15, M-03 `run`, `startCheatWatch` | n/a | IT-44 | n/a | n/a |
| FR-33 | 4.6.4 | M-03 `startCheatWatch`, `block`, M-15 | n/a | IT-45 | n/a | n/a |
| FR-34 | 4.6.1 | M-03 `renderDescription`, M-07, M-11 | n/a | IT-46 | n/a | n/a |
| NFR-01 | DD-01, 4.9 | all | n/a | n/a | ST-30 | AT-08 |
| NFR-02 | 4.10 | M-02, M-03 | n/a | n/a | ST-23 | AT-02 |
| NFR-03 | 4.10 | M-05 | n/a | IT-01 | ST-20, ST-22 | AT-02 |
| NFR-04 | DD-02 | M-03, M-05 | n/a | IT-06 | ST-21 | AT-02 |
| NFR-05 | 4.8 | M-03, M-10 | UT-12, UT-13 | IT-26 | ST-24, ST-25 | n/a |
| NFR-06 | 4.6.4, 4.8 | M-03 | n/a | IT-13 | ST-26 | n/a |
| NFR-07 | DD-10, 6.2 | all | UT-19 | n/a | n/a | n/a |
| NFR-08 | 4.9 | M-01, M-08 | UT-20 | n/a | ST-27, ST-28 | AT-09 |
| NFR-09 | 4.5 | M-03 | UT-11 | IT-02, IT-16 | ST-17 | AT-01 |
| NFR-10 | 4.10 | all | n/a | n/a | ST-23 | n/a |
| NFR-11 | 5.6, 6.1 | `LICENSE`, M-07 | n/a | n/a | ST-29 | n/a |
| NFR-12 | DD-17, 5.6, 5.7 | M-11 | UT-24, UT-25, UT-26 | n/a | ST-37 | AT-07 |

Coverage rule: every requirement has at least one system-level test; every functional requirement also has an acceptance criterion where a stakeholder need exists.

---

## 13. Risks, assumptions and limitations

| ID | Risk or limitation | Impact | Mitigation |
| --- | --- | --- | --- |
| R-01 | Tests are static files and can be read with developer tools | A determined candidate can see the hidden tests | Keep the bank current; use interviewer observation; use a server-side runner if secrecy is required |
| R-02 | The rules screen, full-screen mode and copy block are honor-system controls | They cannot detect other tools, a second device or leaving full screen | Combine with a live interview; this is a deterrent, not a proctoring system |
| R-03 | Dependency on public CDNs | Page cannot run Python if a CDN is blocked or down | Versions are pinned; `tools/offline.py` runs the app from local copies |
| R-04 | First load downloads about 10 MB | Slow start on poor connections | Load in the background behind the rules screen; cached afterwards |
| R-05 | Python's default recursion limit applies | Deep recursive solutions fail with a runtime error | A challenge's reference solution stays within it; solutions in the menu that exceed it carry a note |
| R-06 | Execution time in WebAssembly is slower than native Python | Valid but slow solutions may hit the time limit | Limits set to 5 s per case; inputs sized for linear and n log n solutions |
| R-07 | Elapsed-time limits cannot verify algorithmic complexity | A slower algorithm can pass on small inputs | Add larger hidden inputs; the follow-up is advisory |
| R-08 | Browser behaviours differ (full screen on iPhone, storage in private modes) | Reduced features on some clients | Feature detection and guarded calls; documented support scope |
| R-09 | Public repository and public site | Challenges and tests are indexable | Accept for the practice use case; use a private host for confidential banks |
| R-10 | Timer and saved code are held in the browser | Clearing site data resets them | Documented; acceptable for the intended use |
| R-11 | Functional tests not yet executed | Residual defects possible | Execute the Planned tests of sections 7 to 10 before relying on the System in hiring decisions |
| R-12 | Problem statements derive from LeetCode and NeetCode problems | Copied text or figures would infringe copyright | Statements in the project's own words; the README states that the images belong to LeetCode (or to NeetCode or Wikimedia Commons, where credited) and are excluded from the MIT License; credit is not permission, so an owner's takedown request is answered by removing the image; links send users to the original pages (NFR-11) |
| R-13 | Statements and tests written by agents can contain mistakes | A wrong statement or `expected` value misjudges a candidate | Each file checked against a public source and by `tools/validate.py` with a reference and a wrong solution; spot-checks by the maintainer; ST-37 |
| R-14 | External URLs in the manifest can change or disappear | A link button leads to a missing page | URLs kept in one file; fixed by editing the manifest |
| R-15 | Browsers skip history entries the user never interacted with | Back could skip the wheel page | The wheel's address is replaced once it stops, and its pick is kept for the tab, so Back reaches the rules with the same pick (DD-08, DD-18) |
| R-16 | Premium LeetCode problems cannot be read on LeetCode | Their statements cannot be checked against LeetCode | NeetCode's version and LeetCode's published Python 3 signature are used |

Out of scope: user accounts, scoring history, practice progress, server-side code execution, languages other than Python, mobile phone layout, accessibility conformance audit.

---

## 14. Configuration and change management

| Item | Rule |
| --- | --- |
| Version control | Git; `main` is the release branch |
| Commit messages | Conventional style (`feat`, `fix`, `docs`, `test`, `chore`) with a body explaining the reason for the change |
| Review | Each change reviewed against the affected requirements and tests in section 12 |
| Regression | After a change, repeat the unit and integration tests of the affected modules and ST-08, ST-10, ST-11; after a change to routing or pages, also IT-18 to IT-32 |
| New challenge | Follow section 6.5; keep the reference and wrong solutions used for validation outside the repository, available to reviewers |
| New category or problem | Edit `data/manifest.json` and run `tools/validate.py --data` (section 6.5); no code change |
| Version pinning | Pyodide and CodeMirror versions change only through a reviewed commit |
| Defect handling | Record defects with severity, steps and affected requirement; fix, then repeat the failed test and its neighbours |
| Document control | This document is updated whenever a requirement, design decision or test changes; the version and date in the header are incremented |

Defect severity: **High** (a requirement cannot be met or data is wrongly judged), **Medium** (workaround exists), **Low** (cosmetic).

---

## 15. Appendices

### Appendix A. Glossary of verdicts

| Verdict | Meaning |
| --- | --- |
| Accepted | Every executed case returned the expected value |
| Wrong Answer | A case returned a value different from the expected value |
| Runtime Error | The candidate's code raised an exception in a case |
| Time Limit Exceeded | A case ran longer than `timeLimitMs` |
| Compile Error | The code could not be loaded (syntax or import error) |

### Appendix B. Example challenge file (abridged)

```json
{
  "id": 252,
  "title": "Meeting Rooms",
  "description": ["Given an array of meeting time `intervals`, determine if a person could attend all meetings."],
  "examples": [{ "input": "intervals = [[7,10],[2,4]]", "output": "true" }],
  "constraints": ["`0 <= intervals.length <= 10^4`"],
  "function": "canAttendMeetings",
  "params": ["intervals"],
  "starterCode": "class Solution:\n    def canAttendMeetings(self, intervals):\n        pass\n",
  "timeLimitMs": 5000,
  "solutions": [
    { "name": "Sorting", "time": "O(n log n)", "space": "O(n)", "code": "class Solution:\n    ..." }
  ],
  "testcases": [
    { "args": [[[7,10],[2,4]]], "expected": true, "hidden": false },
    { "args": [[]], "expected": true, "hidden": true }
  ]
}
```

### Appendix C. Test record template

| Field | Value |
| --- | --- |
| Test ID | |
| Build (commit) | |
| Browser and OS | |
| Tester and date | |
| Steps performed | |
| Actual result | |
| Verdict (pass, fail, blocked) | |
| Defect reference | |

### Appendix D. Revision history

| Version | Date | Change |
| --- | --- | --- |
| 2.0 | 2026-12-26 | Hints in practice (FR-34, IT-46): 816 NeetCode hints added to the 250 challenge files by `tools/hints.py`, checked by `tools/validate.py` |
| 1.9 | 2026-12-26 | Copy, cut and paste tries added to leaving the window as one cheat count (FR-33, IT-45), `focus-watch.js` renamed `cheat-watch.js`; every report has its own address |
| 1.8 | 2026-12-26 | Search and difficulty filters (FR-30, M-14, IT-42); phone layout (FR-31, DD-22, IT-43); assessment report (FR-32, DD-23, M-15, IT-44) |
| 1.7 | 2026-12-26 | `app.js` split into ES modules in `core/`, `coding/` and `modes/`, the worker in `workers/` (DD-21, section 5.1); browser tests in `tests/browser.mjs`; Python cheat sheet in practice (FR-29, M-13, IT-41) |
| 1.6 | 2026-12-26 | Ask AI menu in practice (FR-28, DD-20, IT-40), its sites listed in `data/manifest.json` |
| 1.5 | 2026-12-26 | Document reviewed against the current files: solutions, images, `float`, `tools/offline.py` and the complete challenge bank described; `challenges/` moved to `data/challenges/`, and the statements' images from `assets/img/` to `data/challenges/images/` |
| 1.4 | 2026-12-26 | `"float"` in `types` keeps whole-number inputs floats, so Pow(x, n) is judged correctly; Solutions menu in practice (FR-27, DD-19, UT-30, IT-39): 874 NeetCode solutions in the challenge files, checked by `tools/validate.py`; Description tab beside ‹ Back, link and marker buttons at the right of the bar |
| 1.3 | 2026-12-25 | Marker board on the coding page (FR-26, M-12); Title and difficulty of a problem on one row, its link buttons in the bar above; Images in 75 problem statements, saved in `assets/img` and written `![alt](assets/img/<file>)` in `description` and `explanation`; `tools/validate.py --data` checks that they exist; NFR-11 and R-12 changed to allow them, stating that they belong to LeetCode |
| 1.2 | 2026-12-18 | Every page of a mode named after it (`code-rules`, `code-selection`, `code-assessment`, `code-practice`, `code-category`, `code-problem`), with no redirects from earlier names; problems and challenges named by LeetCode number in addresses; practice data split into `data/manifest.json`, `data/categories.json` and `data/assessment.json`; `tools/validate.py --data` replaces `tools/build_manifest.py`; release number (`?v=`) on every file the page loads; sitemap of every practice page, assessment challenges `noindex`; pages laid out like the coding view, with no countdown |
| 1.1 | 2026-12-18 | Two modes of four pages each (section 4.4.1): mode dial, practice roadmap, problem lists and practice coding page; addresses and browser history for every page; ‹ Back on every page; practice timer; all practice data in `data/manifest.json`; harness for every LeetCode problem kind; `tools/validate.py` and `tools/build_manifest.py`; NeetCode 250 challenge bank in progress. New SN-10, SN-11, FR-21 to FR-25, NFR-12, DD-11 to DD-18, M-11, UT-21 to UT-29, IT-23 to IT-37, ST-33 to ST-37, AT-10, AT-11, R-12 to R-16 |
| 1.0 | 2026-11-24 | Initial V-model documentation |
