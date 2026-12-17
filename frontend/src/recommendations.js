import { canonicalSkill } from "./skills.js";
import { match, split } from "./logic.js";

function words(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#]+/gu, " ")
    .trim();
}
function contains(text, term) {
  const normalized = words(term);
  return (
    normalized && (" " + words(text) + " ").includes(" " + normalized + " ")
  );
}
function overlap(required, listed) {
  const remaining = new Set(listed.map((x) => x.toLowerCase()));
  return required.filter((x) => remaining.has(x.toLowerCase()));
}

// Keep evidence of existing skills distinct from preferences and practice.
export function recommendation(row, model, state) {
  const profile = state.profile;
  const listed = [...new Set(split(row.Skills).map(canonicalSkill))];
  const skills = match(listed, model.have);
  const covered = listed.filter((x) => !skills.missing.includes(x));
  const target = overlap(model.required, listed);
  const practice = target.filter((x) => state.done?.includes(model.role + x));
  const signals = [];
  function add(label, points) {
    if (points > 0) signals.push({ label, points });
  }
  add(
    "Skill keywords · " + covered.join(", "),
    Math.round((skills.score || 0) * 0.5),
  );
  const roleWords = words(model.role).split(" ");
  const titleMatch = roleWords.every((word) => contains(row.Title, word));
  const relevant = target.filter((x) => x !== "Communication");
  if (titleMatch && (profile.Role || !row.Verified))
    add("Role in title · " + model.role, 20);
  else if (relevant.length && (profile.Role || !row.Verified))
    add(
      "Target role topics · " + relevant.join(", "),
      Math.min(15, 5 * relevant.length),
    );
  const location = split(profile.Location).find((x) =>
    contains([row.Location, row.Workplace].join(" "), x),
  );
  if (location) add("Preferred location or work setting · " + location, 10);
  const type = split(profile["Employment type"]).find((x) =>
    contains(
      [
        row.Type?.replace(/s$/, ""),
        row.Type,
        row["Employment type"],
        row.Workplace,
      ].join(" "),
      x,
    ),
  );
  if (type) add("Employment preference · " + type, 10);
  const interest = split(profile.Interests).find((x) =>
    contains([row.Title, row.Domain, row.Skills, row.Industry].join(" "), x),
  );
  if (interest) add("Career interest · " + interest, 5);
  if (practice.length)
    add("Practiced in your plan · " + practice.join(", "), 5);
  if (row.Verified) {
    const criteria = [row.Eligibility, row.Experience]
      .filter(Boolean)
      .join(" ");
    const years = Number(profile.Experience || 0);
    const year = profile["Graduation year"]?.trim();
    const degree = profile.Degree?.trim();
    const eligibleYears = criteria.match(/\b20[2-4]\d\b/g) || [];
    const addNote = (label) => signals.push({ label, points: 0 });
    if (
      /\b(india|bengaluru|bangalore|gurugram|noida|pune|chennai|hyderabad|mumbai|delhi|gurgaon|kolkata)\b/i.test(
        row.Location,
      )
    )
      add("India location · " + row.Location, 18);
    if (/worldwide|anywhere in the world/i.test(row.Location))
      add("Worldwide location · check local eligibility", 12);
    if (
      /\b(graduate|trainee|junior|fresher|entry.level|intern|internship|apprentice)\b/i.test(
        row.Title,
      )
    )
      add("Early-career title", 14);
    if (
      row.Type === "Hackathons" &&
      /student|college|university/i.test(row.Title + " " + criteria)
    )
      add("Student event", 15);
    if (degree && contains(criteria, degree))
      add("Degree mentioned · " + degree, 10);
    if (profile.Specialization && contains(criteria, profile.Specialization))
      add("Field of study mentioned · " + profile.Specialization, 8);
    if (
      year &&
      eligibleYears.length &&
      /graduat|batch|class of/i.test(criteria)
    ) {
      if (eligibleYears.includes(year))
        add("Graduation year mentioned · " + year, 12);
      else
        signals.push({
          label: "Check your graduation year against the listed dates.",
          points: -15,
        });
    }
    if (
      /\b(senior|staff|director|principal|lead|manager|sr|architect)\b/i.test(
        row.Title,
      ) &&
      row.Type !== "Hackathons"
    )
      signals.push({
        label: "Senior position outside early-career recommendations",
        points: -200,
      });
    if (row.MinimumYears != null) {
      if (!profile.Experience)
        addNote("Check experience requirements against your background.");
      else if (years >= row.MinimumYears)
        add("Reported experience meets the stated minimum", 8);
      else
        signals.push({
          label: "Experience below the stated minimum",
          points: -150,
        });
    }
  }
  return {
    ...skills,
    signals,
    priority: signals.reduce((sum, x) => sum + x.points, 0),
  };
}
export function compareRecommendations(a, b) {
  return (
    b.priority - a.priority ||
    (b.Posted || "").localeCompare(a.Posted || "") ||
    a.Title.localeCompare(b.Title)
  );
}
