import assert from "node:assert/strict";
import {
  recommendation,
  compareRecommendations,
} from "./src/recommendations.js";
import { plan } from "./src/logic.js";
const state = {
  profile: {
    Role: "Data Analyst",
    Location: "Pune, Delhi",
    Skills: "SQL",
    Interests: "Finance",
    "Employment type": "Internship",
  },
  done: ["Data AnalystPython"],
};
const model = plan(state);
const row = {
  Title: "Data Analyst Intern",
  Type: "Internships",
  Skills: "SQL,Python",
  Domain: "Finance",
  Location: "Pune, India",
};
const fit = recommendation(row, model, state);
assert.equal(fit.score, 50);
assert.equal(fit.priority, 75);
assert.deepEqual(fit.missing, ["Python"]);
assert.equal(
  recommendation({ ...row, Location: "Puneville" }, model, state).priority,
  65,
);
assert.equal(recommendation({ ...row, Skills: "" }, model, state).score, null);
assert.deepEqual(
  recommendation(row, model, {
    ...state,
    profile: {
      ...state.profile,
      Name: "Someone",
      CGPA: "8",
      College: "Somewhere",
    },
  }),
  fit,
);
assert.equal(recommendation({ Title: "Other" }, model, state).priority, 0);
assert.ok(
  compareRecommendations({ ...fit, ...row }, { ...row, priority: 12 }) < 0,
);
assert.ok(
  compareRecommendations(
    { ...fit, ...row, Posted: "2026-03-01" },
    { ...fit, ...row, Posted: "2026-02-01" },
  ) < 0,
);
console.log("Recommendation checks passed");

const posting = {
  ...row,
  Verified: "2026-12-17",
  Title: "Graduate Engineer",
  Location: "Bengaluru",
  Eligibility: "B.Tech graduating 2027",
  MinimumYears: 1,
};
const applicant = {
  ...state,
  profile: {
    ...state.profile,
    Degree: "B.Tech",
    "Graduation year": "2027",
    Experience: "1",
  },
};
const ranked = recommendation(posting, model, applicant);
assert.ok(ranked.signals.some((v) => v.label.includes("Graduation year")));
assert.ok(ranked.signals.some((v) => v.label.includes("Degree mentioned")));
assert.ok(
  recommendation({ ...posting, Title: "Senior Engineer" }, model, applicant)
    .priority < 0,
);
assert.ok(
  recommendation(posting, model, { ...applicant, profile: { Experience: "0" } })
    .priority < 0,
);
