/* Starts the app. The modules are in three folders:
     core/    what every page needs: helpers, shared state, the data lists, addresses, full screen
     coding/  the coding page: problem, editor, running, results, menus, timer, panes, marker board
     modes/   the pages before it: mode dial, assessment (rules, wheel), practice (roadmap, lists)
   A module imports what it uses; coding/ never imports from modes/, nor core/ from either. */
import { startWorker } from "./coding/runner.js";
import { listChallenges, loadPractice } from "./core/catalog.js";
import { render } from "./core/router.js";
import "./modes/assessment.js";
import "./modes/home.js";
import { drawPractice } from "./modes/practice.js";

// The manifest comes first, so an address naming a category or problem can be shown. If it does
// not load, the dial and the assessment still work, and practice has no categories.
startWorker();
loadPractice().catch((e) => console.error(e)).then(() => { drawPractice(); render(); });
listChallenges().catch(() => {});   // warm the cache for the wheel
