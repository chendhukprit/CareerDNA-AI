import { roles, plan, split, practice } from "./logic.js";
import { canonicalSkill } from "./skills.js";
export const learn = "Learning and Certifications",
  road = "Career Roadmap",
  support = "CareerDNA Support",
  resume = "Resume Intelligence";
const groups = Object.entries({
  "Programming languages":
    "C|C#|C++|Java|JavaScript|TypeScript|Python|Rust|Golang|Kotlin|Swift|Scala|SQL",
  "People skills":
    "Communication|Teamwork|Leadership|Problem solving|Time management|Collaboration|Public speaking",
  Databases: "MySQL|PostgreSQL|MongoDB|Redis",
  "Cloud technologies": "AWS|Azure|GCP|Kubernetes|Terraform",
  "AI and machine learning":
    "Machine Learning|Deep Learning|Artificial Intelligence|PyTorch|TensorFlow|Generative AI|LLM",
  "Data analytics":
    "Data Analytics|Data Science|Power BI|Excel|Statistics|Matplotlib",
  Cybersecurity: "Security monitoring|Networking",
  Libraries: "React|NumPy|Pandas",
  Frameworks: "Flask|Django|Angular|Vue|Next.js|Spring Boot|Express.js",
  "Tools and frameworks":
    "React|Angular|Vue|Node.js|Django|Flask|Next.js|Excel|Power BI|Figma|Git|GitHub|Docker|AWS|Azure|GCP|Redis|Kubernetes|Terraform|PostgreSQL|Pandas|NumPy|MySQL|MongoDB|Matplotlib",
}).map(([name, value]) => [name, value.split("|")]);
export const category = (skill) =>
  groups.find(([, list]) => list.includes(canonicalSkill(skill)))?.[0] ||
  "Technical and other skills";
export function suggest(state, summary) {
  const p = state.profile;
  const interests = [p.Interests, p.Specialization, p.Degree]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const best = state.assessment && plan({ ...state, profile: {} }).role;
  const known = plan({
    ...state,
    profile: { ...p, Role: "Software Engineer" },
  }).have;
  return Object.entries(roles)
    .map(([role, value]) => {
      const required = split(value);
      const verified = required.filter((x) => state.checks?.[x]?.score >= 4);
      const related = required.filter((x) =>
        known.some((y) => y.toLowerCase() === x.toLowerCase()),
      );
      const interest = [...role.split(" "), ...required].some(
        (word) =>
          word.length > 2 &&
          !["Developer", "Engineer", "Analyst"].includes(word) &&
          interests.includes(word.toLowerCase()),
      );
      const demand =
        summary.sizes[3] >= 5
          ? required.reduce(
              (n, x) =>
                n +
                (summary.series.find((r) => r.skill === x.toLowerCase())
                  ?.values[3] || 0),
              0,
            ) / required.length
          : 0;
      return {
        role,
        score:
          (best === role ? 6 : 0) +
          (interest ? 4 : 0) +
          verified.length * 3 +
          related.length * 2 +
          demand / 100,
        reasons: [
          verified.length && "Quiz evidence · " + verified.join(", "),
          best === role && "Assessment direction",
          interest && "Study or interest keywords",
          related.length && related.join(", "),
          demand > 0 && "Skills in the recent sample",
        ].filter(Boolean),
      };
    })
    .sort((a, b) => b.score - a.score);
}
export function markets(summary) {
  const reliable = summary.sizes.slice(-2).every((n) => n >= 5);
  return summary.series
    .map(({ skill, values }) => {
      const current = values[3],
        delta = reliable ? current - values[2] : null;
      const trend =
        delta === null
          ? "Limited data"
          : delta >= 1
            ? "Growing"
            : delta <= -1
              ? "Declining"
              : "Stable";
      return {
        skill: canonicalSkill(skill),
        current,
        delta,
        trend,
        detail:
          delta >= 5 && values[2] === 0
            ? "New in this sample"
            : delta >= 5
              ? "Fast growth"
              : trend,
      };
    })
    .filter((x) => x.current !== null)
    .sort((a, b) => b.current - a.current);
}
export function exercise(skill) {
  return (
    practice[skill] ||
    (category(skill) === "People skills"
      ? "Describe a real situation where you used " +
        skill.toLowerCase() +
        ". Explain the outcome and ask a peer for feedback."
      : "Build a small example using " +
        skill +
        ". Document one edge case, test it and explain your solution.")
  );
}
