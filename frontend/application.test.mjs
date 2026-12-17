import assert from "node:assert/strict";
import { coverage } from "./src/application.js";
const state = {
  resume: { detected: ["Python", "React"] },
  profile: { Skills: "SQL" },
  checks: { SQL: { score: 4 } },
};
const result = coverage("Skills: python, Python, SQL, ReactJS", state);
assert.deepEqual(result.found.sort(), ["Python", "React"]);
assert.deepEqual(result.missing, ["SQL"]);
assert.deepEqual(result.checked, ["SQL"]);
assert.deepEqual(coverage("No details", state).terms, []);
assert.deepEqual(coverage("Python", { ...state, resume: null }).found, []);
console.log("Application evidence checks passed");

import { bulletTips } from "./src/application.js";
assert.ok(
  bulletTips("Worked on a tool in 2024").some((x) => x.includes("impact")),
);
assert.equal(bulletTips("How do I explain Python?").length, 0);
assert.ok(
  bulletTips("Automated Python checks for 300 records")[0].includes(
    "measurable",
  ),
);
