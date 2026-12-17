import { canonicalSkill } from "./skills.js";
export { keywords, dictionary } from "./skills.js";
export const roles = {
  "Software Engineer": "Python,Data Structures,Git,SQL,Testing",
  "Python Developer": "Python,Flask,SQL,Git,Testing",
  "Data Analyst": "Excel,SQL,Data Analytics,Power BI,Python,Statistics",
  "Full Stack Developer": "HTML,CSS,JavaScript,React,SQL,Git",
  "AI Engineer":
    "Python,Mathematics,Statistics,Machine Learning,Deep Learning,PyTorch,Generative AI,Docker,Git",
  "Java Developer": "Java,Data Structures,SQL,Spring Boot,Git,Testing",
  "Frontend Developer": "HTML,CSS,JavaScript,React,Accessibility,Git",
  "Backend Developer": "Python,SQL,REST APIs,Git,Testing,Docker",
  "Machine Learning Engineer": "Python,NumPy,Pandas,Machine Learning,Docker",
  "Data Scientist": "Python,SQL,Statistics,Pandas,Machine Learning",
  "Cloud Engineer": "Linux,AWS,Networking,Docker,Python",
  "Cybersecurity Analyst": "Networking,Linux,Python,Security monitoring",
  "Business Analyst": "Excel,SQL,Power BI,Requirements analysis",
  "DevOps Engineer": "Linux,Git,Docker,AWS,CI/CD",
  "UI/UX Designer": "Figma,Prototyping,User research,Accessibility",
};
export const split = (s) => [
  ...new Set(
    (s || "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
export function match(required, have) {
  const known = have.map((x) => canonicalSkill(x).toLowerCase());
  const missing = required.filter(
    (x) => !known.includes(canonicalSkill(x).toLowerCase()),
  );
  return {
    missing,
    score: required.length
      ? Math.round(100 * (1 - missing.length / required.length))
      : null,
  };
}
export const practice = {
  Java: "Model a course enrollment with a class, then test duplicate enrollment and invalid input.",
  JavaScript:
    "Filter and sort an array of course records without mutating the original. Test an empty list.",
  HTML: "Build a semantic registration form with accessible names and native validation.",
  CSS: "Create a responsive course grid and verify keyboard focus and text zoom.",
  "Data Analytics":
    "Compare mean and median for a dataset before and after adding one outlier.",
  Statistics:
    "Use a small sample to compute and interpret the median and interquartile range.",
  Mathematics:
    "Compute a dot product by hand, then verify it with a small array example.",
  SQL: "Query joined tables and explain why a left join changes the row count.",
  Python: "Parse a CSV and test empty rows and malformed dates.",
  React: "Build a searchable list with loading, error and empty states.",
  Git: "Create a branch, review a diff and resolve a practice merge conflict.",
  "Data Structures":
    "Compare a set and an array for duplicate detection. Explain the runtime.",
  "Machine Learning":
    "Compare a baseline and a classifier on held-out examples. Discuss leakage.",
  Docker: "Package a tiny web app and document how to reproduce the build.",
  "Power BI":
    "Build a filterable report and reconcile totals with the source file.",
  Figma: "Prototype a signup flow and incorporate feedback from a peer.",
  Networking:
    "Diagram how a browser loads a webpage and explain the role of DNS.",
  Excel: "Summarize a dataset with a pivot table and verify your totals.",
};
export function certification(role) {
  if (/Cloud|DevOps/.test(role)) return "AWS Cloud Practitioner";
  if (/AI|Machine/.test(role)) return "Artificial Intelligence Fundamentals";
  if (/Python|Software|Data/.test(role)) return "Python Learning";
  if (/Stack|Designer|Frontend/.test(role)) return "Responsive Web Design";
  return "NPTEL";
}
export function includedSkills(resume) {
  return (resume?.skills || []).filter(
    (skill) => !resume.excluded?.includes(skill),
  );
}
export function plan({
  profile: p,
  resume,
  assessment,
  done = [],
  extra = {},
  checks = {},
}) {
  const role =
    p.Role ||
    Object.keys(roles).find((name) =>
      split(p.Interests).some((x) => x.toLowerCase() === name.toLowerCase()),
    ) ||
    {
      "Software Developer / AI Developer":"Software Engineer",
      "UI/UX Designer": "UI/UX Designer",
      "Data Scientist / Data Analyst": "Data Analyst",
      "Business / Project Management": "Business Analyst",
    }[assessment?.career] ||
    "Software Engineer";
  const have = [
    ...new Set(
      [...split(p.Skills), ...includedSkills(resume)].map(canonicalSkill),
    ),
  ];
  const required = split(
    roles[role] + ",Communication," + (extra[role] || []).join(","),
  );
  const verified = Object.keys(checks).filter(
    (skill) => checks[skill].score >= 4,
  );
  const gap = match(required, [...have, ...verified]);
  const weak = required.filter((x) => checks[x] && checks[x].score < 4);
  const priority = [...new Set([...weak, ...gap.missing])];
  const tasks = [
    ...priority,
    ...required.filter((x) => !priority.includes(x)),
  ].map((skill) => [
    skill,
    gap.missing.includes(skill) ? "Foundation" : "Review",
    (checks[skill]?.weak?.length
      ? "Revisit " +
        checks[skill].weak.join(", ") +
        ". Then explain the solution without notes."
      : null) ||
      practice[skill] ||
      (skill === "Communication"
        ? "Explain your project to a classmate in two minutes."
        : "Build a small example and document one mistake and its fix."),
  ]);
  tasks.push(
    [
      "Project",
      "Intermediate",
      "Use " +
        required.slice(0, 3).join(", ") +
        (p.Interests
          ? " to build a project around " + p.Interests + "."
          : " to solve a campus problem.") +
        " Publish a demo with tests.",
    ],
    [
      "Interview",
      "Advanced",
      "Explain a trade-off from your demo, then rehearse a behavioral answer.",
    ],
    [
      "Apply",
      "Advanced",
      "Tailor your résumé to one verified opening and record the deadline.",
    ],
  );
  return {
    role,
    have,
    required,
    ...gap,
    verified,
    weak,
    tasks,
    finished: tasks.filter(([x]) => done.includes(role + x)).length,
  };
}
export function eligibility(p, criteria) {
  return Object.entries(criteria)
    .filter(([, v]) => v.trim())
    .map(([key, v]) => {
      let a = p[key],
        ok;
      if (key === "Skills") ok = !match(split(v), split(a)).missing.length;
      else if (["CGPA", "Experience", "Backlogs", "Gap"].includes(key))
        ok =
          Number.isFinite(+v) && Number.isFinite(+a)
            ? ["Gap", "Backlogs"].includes(key)
              ? +a <= +v
              : +a >= +v
            : null;
      else ok = split(v.toLowerCase()).includes(a?.trim().toLowerCase());
      return [
        key,
        v,
        a,
        !a?.trim()
          ? "Information missing"
          : ok === null
            ? "Requires confirmation"
            : ok
              ? "Meets requirement"
              : "Does not meet requirement",
      ];
    });
}
export function risk(text) {
  const warnings = [
    [
      /recruitment fee|pay (now|first)|registration fee|security deposit|upfront/i,
      "Upfront fee",
      2,
    ],
    [
      /bank details|otp\b|account number|card number|upi pin/i,
      "Sensitive financial request",
      2,
    ],
    [/urgent|immediate|today only/i, "Time pressure", 1],
    [/guaranteed|easy money|no interview/i, "Unusual promise or process", 1],
    [/bit\.ly|tinyurl|xn--|http:|@gmail\./i, "Check the domain and sender", 1],
  ];
  const hits = warnings.filter(([r]) => r.test(text));
  const n = hits.reduce((s, h) => s + h[2], 0);
  return [
    n >= 2
      ? "High-risk indicators"
      : n
        ? "Caution required"
        : text.trim().length < 100 || !text.includes("https://")
          ? "Insufficient information"
          : "Lower apparent risk",
    hits.map(([r, label]) => label + " • " + text.match(r)[0]),
  ];
}
export function filterItems(items, type, q, location, today) {
  return items.filter(
    (x) =>
      (!type || x.Type === type) &&
      (!x.Deadline || x.Deadline >= today) &&
      Object.values(x).join(" ").toLowerCase().includes(q.toLowerCase()) &&
      (x.Location || "").toLowerCase().includes(location.toLowerCase()),
  );
}
export const statuses = [
  "Saved",
  "Preparing",
  "Applied",
  "Shortlisted",
  "Assessment scheduled",
  "Interview scheduled",
  "Offer received",
  "Rejected",
  "Selected",
  "Withdrawn",
];
export const today = () => new Date().toLocaleDateString("sv-SE");
export const valid = (url) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
};
export async function api(path, data, method = data ? "POST" : "GET") {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json", "X-Career": "1" },
    body: JSON.stringify(data),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok)
    throw Object.assign(
      Error(json.message || "Service unavailable. Retry later."),
      { status: res.status },
    );
  return json;
}

export function trends(rows, months, now) {
  const end = Date.parse(now + "T00:00:00Z"),
    period = months * 30 * 86400000;
  const buckets = Array.from({ length: 4 }, () => []);
  for (const r of rows) {
    if (r.Type !== "Jobs" || !r.Posted || !r.Skills) continue;
    const i = 3 - Math.floor((end - Date.parse(r.Posted)) / period);
    if (buckets[i]) buckets[i].push(r);
  }
  const counts = buckets.map((rows) => {
    const frequencies = new Map();
    for (const row of rows)
      for (const skill of new Set(
        split(row.Skills).map((term) => canonicalSkill(term).toLowerCase()),
      )) {
        frequencies.set(skill, (frequencies.get(skill) || 0) + 1);
      }
    return frequencies;
  });
  const skills = new Set(counts.flatMap((c) => [...c.keys()]));
  const sizes = buckets.map((b) => b.length);
  return {
    sizes,
    series: [...skills].map((skill) => ({
      skill,
      values: counts.map((c, i) =>
        sizes[i] ? (100 * (c.get(skill) || 0)) / sizes[i] : null,
      ),
    })),
  };
}
