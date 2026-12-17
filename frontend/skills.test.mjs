import assert from "node:assert/strict";
import cases from "./skill-cases.json" with { type: "json" };
import vocabulary from "./src/skills.json" with { type: "json" };
import { keywords, match, plan, roles, trends } from "./src/logic.js";
for (const [content, expected] of cases)
  assert.deepEqual(keywords(content).sort(), expected.sort(), content);
for (const [name, aliases] of Object.entries(vocabulary)) {
  for (const alias of [name, ...aliases]) {
    assert.deepEqual(keywords(alias), [name], alias);
    assert.equal(match([name], [alias]).score, 100);
  }
}
for (const role of Object.values(roles))
  for (const skill of role.split(",")) assert.ok(skill in vocabulary, skill);
const state = {
  profile: { Role: "Data Analyst" },
  resume: { skills: ["SQL", "Python"], excluded: ["Python"] },
};
assert.deepEqual(plan(state).have, ["SQL"]);
assert.ok(plan(state).missing.includes("Python"));
assert.ok(
  !plan({
    ...state,
    profile: { ...state.profile, Skills: "Python" },
  }).missing.includes("Python"),
);
const sample = trends(
  [{ Type: "Jobs", Posted: "2026-01-01", Skills: "K8s, Kubernetes" }],
  1,
  "2026-01-01",
);
assert.equal(sample.series.length, 1);
assert.equal(sample.series[0].values[3], 100);
console.log(
  Object.keys(vocabulary).length + " canonical skills and all aliases passed",
);
