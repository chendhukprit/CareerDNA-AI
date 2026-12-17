import assert from "node:assert/strict";
import {
  match,
  risk,
  plan,
  keywords,
  filterItems,
  eligibility,
  trends,
  valid,
} from "./src/logic.js";
assert.deepEqual(keywords("JavaScript C++ SQL"), ["SQL", "JavaScript", "C++"]);
assert.equal(match(["Python", "SQL"], ["SQL"]).score, 50);
assert.equal(match([], []).score, null);
assert.equal(
  plan({ profile: { Role: "Data Analyst" }, done: ["Data AnalystSQL"] })
    .finished,
  1,
);
assert.equal(risk("Pay now to get the job")[0], "High-risk indicators");
assert.equal(risk("hello")[0], "Insufficient information");
assert.equal(valid("javascript:alert(1)"), false);
assert.deepEqual(
  eligibility(
    { CGPA: "7", Backlogs: "0" },
    { CGPA: "8", Backlogs: "0", Degree: "BA" },
  ).map((r) => r[3]),
  ["Does not meet requirement", "Meets requirement", "Information missing"],
);
for (const Type of ["Jobs", "Internships", "Hackathons"]) {
  const item = {
    Type,
    Location: "Delhi",
    Title: "Test",
    Deadline: "2026-01-02",
  };
  assert.equal(
    filterItems([item], Type, "test", "del", "2026-01-02").length,
    1,
  );
  assert.equal(filterItems([item], Type, "", "", "2026-01-03").length, 0);
}
const data = trends(
  ["2026-01-01", "2026-01-31"].map((Posted, i) => ({
    Type: "Jobs",
    Posted,
    Skills: i ? "SQL" : "SQL,Python",
  })),
  1,
  "2026-01-31",
);
assert.deepEqual(data.sizes, [0, 0, 1, 1]);
assert.deepEqual(data.series[1].values, [null, null, 100, 0]);
console.log("Career logic checks passed");
