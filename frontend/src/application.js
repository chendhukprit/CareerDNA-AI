import { keywords, canonicalSkill } from "./skills.js";

// Only actual document mentions count toward keyword coverage.
export function coverage(description, state) {
  const terms = keywords(description);
  const detected = new Set(
    (state.resume?.detected || state.resume?.skills || []).map(canonicalSkill),
  );
  const found = terms.filter((x) => detected.has(x));
  const missing = terms.filter((x) => !detected.has(x));
  const checked = missing.filter((x) => state.checks?.[x]?.score >= 4);
  return { terms, found, missing, checked };
}

export function bulletTips(input) {
  const text = input.trim().replace(/^[-•*]\s*/, "");
  if (!text || text.endsWith("?")) return [];
  const notes = [];
  if (
    /^(?:responsible for|helped|assisted|worked on|involved in|participated in|team member|i was)\b/i.test(
      text,
    )
  )
    notes.push(
      "Lead with your own contribution. Replace the opening with the action you performed, such as tested, designed or analyzed.",
    );
  if (!keywords(text).length)
    notes.push("Name the method or tool you actually used, if relevant.");
  if (
    !/\b(?:to|by|for|so that|resulting|reduced|improved|increased|enabled|saved|prevented|cut|delivered|supported)\b/i.test(
      text,
    )
  )
    notes.push("Explain who benefited or what changed after your work.");
  if (
    !/\b(?!20\d{2}\b)\d+(?:\.\d+)?(?:%|x\b|\s+(?:users?|files?|records?|hours?|students?|reports?|requests?|tests?|teams?|minutes?|seconds?|days?|customers?|rows?)\b)/i.test(
      text,
    )
  )
    notes.push(
      "If documented, include scope or impact, such as records processed or time saved. Otherwise describe a verifiable outcome.",
    );
  if (text.split(/\s+/).length > 40)
    notes.push(
      "Split this into shorter bullets with one contribution per line.",
    );
  return notes.length
    ? notes
    : [
        "The wording includes a tool, context and a measurable detail. Check the claim against your project evidence.",
      ];
}

export function jobScore(general, terms, found, applied) {
  if (!terms.length || general?.version !== 2) return null;
  return Math.round(
    0.4 * general.score +
      (45 * found.length + 15 * applied.length) / terms.length,
  );
}
