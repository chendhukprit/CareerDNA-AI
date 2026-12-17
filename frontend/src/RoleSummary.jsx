import GuidanceAI from "./GuidanceAI";
import { plan } from "./logic";
import { setTarget, duties } from "./path";
export default function RoleSummary(props) {
  const { s } = props,
    m = plan({ ...s, profile: {} }),
    matches = m.required.filter((x) => s.resume?.detected?.includes(x));
  const interest = Object.entries(s.assessment.scores).sort(
    (a, b) => b[1] - a[1],
  )[0][0];
  return (
    <section className="roleRec">
      <h2>{m.role}</h2>
      <p>
        Your answers point toward {interest} interests. In this role you would{" "}
        {duties[m.role].toLowerCase()}{" "}
        {matches.length > 0 &&
          "Your resume also mentions " + matches.join(", ") + "."}
      </p>
      <button onClick={() => setTarget(m.role, props)}>
        Choose this role and continue to Career Roadmap
      </button>
      <GuidanceAI
        task="Explain the initial interest recommendation using the five answers' category totals. Suggest one related role. Avoid aptitude claims."
        context={{
          ...s.assessment.scores,
          Recommendation: m.role,
          Matches: matches,
        }}
      />
    </section>
  );
}
