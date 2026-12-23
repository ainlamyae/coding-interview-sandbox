/* What the modules share about the page now. Everything else a module keeps to itself. */
export const state = {
  problem: null,           // the loaded challenge (data/challenges/<name>.json)
  challengeName: "",       // its name, the file name
  practiceProblem: null,   // the manifest's entry of the problem open in practice
  solution: null,          // the solution in the editor, or null for your own code
  preloaded: null,         // the challenge an assessment has loaded behind its rules
  assessing: false,        // set once the rules are confirmed
};

// the problem on the page is open in practice, not in an assessment
export const practising = () => !!state.practiceProblem && state.practiceProblem.slug === state.challengeName;
