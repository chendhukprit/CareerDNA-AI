import vocabulary from "./skills.json" with { type: "json" };

const aliases = new Map();
function normalize(s) {
  return s.normalize("NFKC").trim().toLowerCase().replace(/\s+/gu, " ");
}
const patterns = Object.entries(vocabulary).map(([name, variants]) => {
  const options = [name, ...variants]
    .sort((a, b) => b.length - a.length)
    .map((term) => {
      aliases.set(normalize(term), name);
      if (term === "JS") return "(?<![.\\w]|node\\s|next\\s|react\\s|vue\\s)JS";
      return term
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replaceAll(" ", "\\s+");
    });
  return [
    name,
    new RegExp(
      "(?:^|[^\\p{L}\\p{N}_+#])(?:" +
        options.join("|") +
        ")(?![\\p{L}\\p{N}_+#])",
      "giu",
    ),
  ];
});
export const dictionary = Object.keys(vocabulary);
export function canonicalSkill(value) {
  return aliases.get(normalize(value)) || value.trim();
}
export function keywords(text) {
  const value = text.normalize("NFKC").replace(/\bC\s+Sharp\b/giu, "C#");
  return patterns
    .filter(([name, regex]) => {
      for (const hit of value.matchAll(regex)) {
        if (
          ![
            "C",
            "Excel",
            "React",
            "Swift",
            "Rust",
            "Flask",
            "Pandas",
            "Angular",
            "Azure",
            "Scala",
          ].includes(name)
        )
          return true;
        const line = (
          value
            .slice(Math.max(0, hit.index - 95), hit.index)
            .split("\n")
            .at(-1) +
          hit[0].trim() +
          value
            .slice(hit.index + hit[0].length, hit.index + hit[0].length + 95)
            .split("\n")[0]
        ).trim();
        if (
          /\b(excel (at|in)|react to|swift (action|response)|section c|grade c|vitamin c|rust prevention)\b/i.test(
            line,
          )
        )
          continue;
        if (
          line.toLowerCase() === name.toLowerCase() ||
          /react\.?js|[,|;/+#]|\b(skills?|languages?|programming|stack|tools?|frameworks?|libraries|developer|development|using|built|proficien\w*|microsoft|ms|api|app|code|frontend|backend|cloud|workbook|pivot|spreadsheet|experience with)\b/i.test(
            line,
          )
        )
          return true;
      }
      return false;
    })
    .map(([name]) => name);
}
