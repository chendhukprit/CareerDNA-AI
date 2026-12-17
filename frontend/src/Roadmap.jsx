import GuidanceAI from "./GuidanceAI";
import { lazy, Suspense } from "react";
import { roles, plan, certification } from "./logic";
import { banks, duties, sections, practiceLink, setTarget } from "./path";
import Actions from "./Actions";
const Verification = lazy(() => import("./Verification"));
export default function Roadmap(props) {
  const {
    go,
    p,
    s,
    model: m,
    suggestions,
    library,
    selectedRecord,
    Learning,
  } = props;
  const [key, topic = ""] = selectedRecord.split("|"),
    tab = sections.includes(key) ? key : "Overview";
  const check = m.required.find((x) => banks.includes(x) && !s.checks?.[x]);
  const options = { ...props, selectedRecord: topic };
  return (
    <>
      <div className="subnav" role="group" aria-label="Roadmap sections">
        {sections.map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => go("Career Roadmap", name + "|" + topic)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab !== "Skill Verification" &&
        (p.Role || tab === "Explore Other Roles") && (
          <GuidanceAI
            key={tab + p.Role}
            title={"AI guidance · " + tab}
            task={
              {
                Overview:
                  "Explain the selected role and one relevant next step.",
                "Skill Gap":
                  "Prioritize two gaps. Missing evidence does not mean a lack of knowledge.",
                Certifications:
                  "Choose two credentials only from the supplied catalogue. Do not assert costs or availability.",
                "Explore Other Roles":
                  "Suggest two alternatives from the supplied list based on evidence. Ask for interests when needed.",
              }[tab]
            }
            context={{
              Target: p.Role || "Undecided",
              Skills: m.have,
              Verified: m.verified,
              ...(p.Role ? { Gaps: m.missing, Review: m.weak } : {}),
              ...(tab === "Certifications"
                ? {
                    Catalogue: library.certificateSuggestions.map(
                      (x) => x.name,
                    ),
                  }
                : {}),
              ...(tab === "Explore Other Roles"
                ? { Options: Object.keys(roles) }
                : {}),
            }}
          />
        )}
      {tab === "Overview" && (
        <>
          <section className="box">
            <small>
              {p.Role ? "Your target" : "Select a target to see your skills"}
            </small>
            {p.Role && (
              <>
                <h2>{m.role}</h2>
                <p>{duties[m.role]}</p>
              </>
            )}
            <label>
              Target role
              <select
                value={p.Role || ""}
                onChange={(e) => setTarget(e.target.value, props)}
              >
                <option disabled value="">
                  Choose a target
                </option>
                {Object.keys(roles).map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            {p.Role && (
              <>
                <h3>Required knowledge</h3>
                <div className="tags">
                  {m.required.map((x) => (
                    <span key={x}>{x}</span>
                  ))}
                </div>
                <p>
                  Detected in résumé ·{" "}
                  {s.resume?.detected?.join(", ") || "None yet"}
                </p>
                <p>
                  Develop next ·{" "}
                  {[...new Set([...m.weak, ...m.missing])].join(", ") ||
                    "No current gaps"}
                </p>
                <div className="row">
                  {check && (
                    <button
                      className="quiet"
                      onClick={() =>
                        go("Career Roadmap", "Skill Verification|" + check)
                      }
                    >
                      Verify {check}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>
        </>
      )}
      {!p.Role && tab === "Skill Gap" && (
        <button onClick={() => go("Career Roadmap")}>
          Choose a target role
        </button>
      )}
      {p.Role && tab === "Skill Gap" && (
        <section className="box">
          <h2>{m.role}</h2>
          <p>
            {m.required.length - m.missing.length} of {m.required.length} topics
            supported by résumé, profile or quiz evidence. Other skills may
            simply be missing from your profile.
          </p>
          <progress
            value={m.required.length - m.missing.length}
            max={m.required.length}
            aria-label="Skills with evidence"
          />
          {m.required.map((skill) => (
            <details key={skill}>
              <summary>
                {skill} ·{" "}
                {[
                  s.resume?.detected?.includes(skill) && "Résumé detected",
                  !s.resume?.detected?.includes(skill) &&
                    "Not detected in résumé",
                  m.have.includes(skill) &&
                    !s.resume?.detected?.includes(skill) &&
                    "Profile skill",
                  m.verified.includes(skill) && "Quiz supported",
                  m.missing.includes(skill) && "No evidence yet",
                  (m.weak.includes(skill) || m.missing.includes(skill)) &&
                    "Learning recommended",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </summary>
              <Actions {...props} skill={skill} />
            </details>
          ))}
          <button className="link" onClick={() => go("Profile & Settings")}>
            Update profile skills
          </button>
        </section>
      )}
      {tab === "Skill Verification" && (
        <Suspense fallback={<p role="status">Loading checks…</p>}>
          <Verification {...options} />
        </Suspense>
      )}
      {tab === "Certifications" && (
        <Learning {...options} certificates={tab === "Certifications"} />
      )}
      {tab === "Explore Other Roles" && (
        <>
          <p>
            Preview any role. Your active plan stays in place until you choose a
            new target.
          </p>
          <div className="grid roleList">
            {suggestions.map(({ role, reasons }) => {
              const preview = plan({ ...s, profile: { ...p, Role: role } }),
                skill = preview.missing[0] || preview.required[0];
              return (
                <article className="box" key={role}>
                  <h2>{role}</h2>
                  <p>{duties[role]}</p>
                  <small>{reasons.join(" · ") || "Explore this path"}</small>
                  <details>
                    <summary>Role requirements</summary>
                    <p>Skills and tools · {preview.required.join(", ")}</p>
                    <p>
                      Development priorities ·{" "}
                      {preview.missing.join(", ") || "None"}
                    </p>
                    <a
                      href={practiceLink(skill, library)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Study {skill} ↗
                    </a>
                    <p>Credential to explore · {certification(role)}</p>
                    <button
                      className="link"
                      onClick={() => go("Opportunities", "role|" + role)}
                    >
                      Find related opportunities
                    </button>
                  </details>
                  <button
                    className="quiet"
                    disabled={p.Role === role}
                    onClick={() => setTarget(role, props)}
                  >
                    {p.Role === role
                      ? "Current target"
                      : "Set as My Target Role"}
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}
