import GuidanceAI from "./GuidanceAI";
import Roadmap from "./Roadmap";

import { useState } from "react";
import { ArrowUpRight, ArrowRight, Check } from "lucide-react";
import { Sources } from "./Insights";
import { plan, roles, split, today, trends, certification } from "./logic";
import { markets, road, resume, support } from "./guidance";
import Actions from "./Actions";
import { lazy } from "react";
const Support = lazy(() => import("./Support"));
const domains = {
  Web: "JavaScript,TypeScript,HTML,CSS,React,Angular,Vue,Node.js,Next.js",
  Cloud: "AWS,Azure,GCP,Kubernetes,Docker,Terraform,Linux",
  "Data and AI":
    "SQL,Power BI,Python,Pandas,NumPy,Machine Learning,Artificial Intelligence,Generative AI,LLM,Excel,Statistics",
  Design: "Figma,Prototyping,User research,Accessibility",
};
function Market(props) {
  const { feed, model, refresh, go, compact } = props;
  const [view, show] = useState("Demand"),
    [role, target] = useState(""),
    [domain, scope] = useState(""),
    [industry, sector] = useState(""),
    [location, place] = useState(""),
    [period, windowSize] = useState(1),
    [limit, more] = useState(12);
  const jobs = (feed.items || []).filter((x) => x.Type === "Jobs"),
    industries = [...new Set(jobs.map((x) => x.Industry).filter(Boolean))];
  const sample = compact
    ? props.summary
    : trends(
        jobs.filter(
          (x) =>
            (!industry || x.Industry === industry) &&
            [x.Location, x.Workplace]
              .join(" ")
              .toLowerCase()
              .includes(location.toLowerCase().trim()),
        ),
        period,
        today(),
      );
  const rows = markets(sample).filter(
    (x) =>
      (!role || split(roles[role]).includes(x.skill)) &&
      (!domain || split(domains[domain]).includes(x.skill)) &&
      (view === "Demand" ? x.current > 0 : x.trend === view),
  );
  if (view !== "Demand")
    rows.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));
  const filter = (name, value, set, values) => (
    <label>
      {name}
      <select
        disabled={!values.length}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{values.length ? "All" : "Not supplied"}</option>
        {values.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="box market">
      <div className="spread">
        <h2>Skill demand</h2>
        {compact && (
          <button className="link" onClick={() => go("Skill Demand")}>
            Full report <ArrowUpRight />
          </button>
        )}
      </div>
      {!compact && (
        <details className="filtersPanel">
          <summary>
            Filters ·{" "}
            {[role, domain, industry, location.trim(), period * 30 + " days"]
              .filter(Boolean)
              .join(" · ")}
          </summary>
          <div className="grid filters">
            {filter("Target role", role, target, Object.keys(roles))}
            {filter("Technology domain", domain, scope, Object.keys(domains))}
            {filter("Industry", industry, sector, industries)}
            <label>
              Location
              <input
                type="search"
                value={location}
                onChange={(e) => place(e.target.value)}
              />
            </label>
            <label>
              Period
              <select
                value={period}
                onChange={(e) => windowSize(Number(e.target.value))}
              >
                {[1, 2, 3].map((v) => (
                  <option key={v} value={v}>
                    {v * 30} days
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
      )}
      <div className="switch" role="group" aria-label="Market view">
        {["Demand", "Growing", "Declining"].map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => show(v)}>
            {v}
          </button>
        ))}
      </div>
      <p className="meta">
        Last {period * 30} days · {sample.sizes[3]}{" "}
        {sample.sizes[3] === 1 ? "dated job" : "dated jobs"} with skills ·
        Previous period · {sample.sizes[2]}. Percentages describe this sample of job postings, not industry-wide demand.
      </p>
      {feed.loading && !jobs.length ? (
        <p role="status">Checking sources…</p>
      ) : !rows.length ? (
        <p role="status">
          {sample.sizes[3] === 0
            ? "No dated job data for this period."
            : view !== "Demand" && sample.sizes.slice(-2).some((n) => n < 5)
              ? "Too few listings for a reliable comparison."
              : "No skills match this view. Try a different period or filter."}
        </p>
      ) : (
        rows.slice(0, compact ? 5 : limit).map((x) => {
          const owned = model.have.some(
              (v) => v.toLowerCase() === x.skill.toLowerCase(),
            ),
            value = view === "Demand" ? x.current : x.delta;
          return (
            <details key={x.skill} className="barRow">
              <summary>
                <span>
                  {x.skill} {owned && <Check aria-label="In your profile" />}
                </span>
                <span className="rail">
                  <i
                    className={x.trend}
                    style={{ width: Math.abs(value) + "%" }}
                  />
                </span>
                <strong>
                  {value > 0 && view !== "Demand" ? "+" : ""}
                  {value.toFixed(1)}
                  {view === "Demand" ? "%" : " pp"}
                </strong>
                <span className="directionText">{x.detail}</span>
              </summary>
              <p>
                {x.current.toFixed(1)}% of sampled listings mention {x.skill}.{" "}
                {x.delta === null
                  ? "Trend unavailable."
                  : "Change of " +
                    x.delta.toFixed(1) +
                    " percentage points."}{" "}
                {owned
                  ? "Already in your profile. Show it in a project."
                  : model.required.includes(x.skill)
                    ? "This skill is on your role checklist."
                    : "Check relevance to your target before starting."}
              </p>
              <GuidanceAI
                title="AI sample explanation"
                key={[period, location, industry, x.current, x.delta].join("|")}
                task="Explain this filtered job sample and one study implication. Distinguish the sample from general demand. Avoid inferring causes."
                context={{
                  Skill: x.skill,
                  Location: location || "All",
                  Industry: industry || "All",
                  Months: period,
                  Share: x.current.toFixed(1) + "%",
                  Change:
                    x.delta === null
                      ? "Unavailable"
                      : x.delta.toFixed(1) + " percentage points",
                }}
              />
              <Actions {...props} skill={x.skill} />
              <button
                className="link"
                onClick={() =>
                  go(support, "Explain " + x.skill + " in my market sample")
                }
              >
                Explain this trend
              </button>
            </details>
          );
        })
      )}
      {!compact && rows.length > limit && (
        <button className="link" onClick={() => more(limit + 12)}>
          More skills
        </button>
      )}
      <details>
        <summary>How to read this sample</summary>
        <p>
          Geographic coverage ·{" "}
          {location || "all locations in the available sources"}. Each bar shows
          the share of retrieved jobs mentioning a skill or the change in
          percentage points (pp) between equal publication windows. Role and
          domain narrow the skills shown. Industry and location narrow the job
          sample. A check marks a profile skill.
        </p>
        <p>
          At least five jobs per window are required. Changes under one point
          are stable. A gain of five or more is fast growth, or new in this
          sample if previously absent. Employer mix and closed vacancies can
          distort results. Declining mentions do not establish obsolescence.
        </p>
      </details>
      <Sources feed={feed} refresh={refresh} />
    </section>
  );
}
function Learning({ library, model, selectedRecord, p }) {
  const [query, search] = useState(""),
    skill =
      selectedRecord ||
      (p.Role ? model.weak[0] || model.missing[0] || model.required[0] : ""),
    matches = (x) =>
      JSON.stringify(x).toLowerCase().includes(query.trim().toLowerCase());
  const list = library.certificateSuggestions.filter(matches);
  const first = p.Role && certification(model.role);
  const matchSkill =
    /^(HTML|CSS|JavaScript|React|Accessibility|Next.js|Vue|Angular)$/i.test(
      skill,
    )
      ? "fcc-web"
      : /^(Python|Flask|Django|Pandas|NumPy)$/i.test(skill)
        ? "python"
        : /^(Machine Learning|Artificial Intelligence|Generative AI|LLM)$/i.test(
              skill,
            )
          ? "ibm-ai"
          : skill === "AWS"
            ? "aws-cloud"
            : skill === "Azure"
              ? "ms-ai"
              : "";
  const priority = (item) =>
    item.id === matchSkill ? 2 : Number(item.name === first);

  list.sort((a, b) => priority(b) - priority(a));
  return (
    <>
      <h2 id="credentials" tabIndex={-1}>
        Recommended certificates
      </h2>
      <p>
        {p.Budget === "Free only"
          ? "Prioritize free coursework and check exam charges. "
          : ""}
        These are curated options. Confirm current availability and fees on the
        provider site.
      </p>
      <label>
        Search courses or providers
        <input
          type="search"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      {!list.length && <p role="status">No matches. Try the provider name.</p>}
      <div className="grid certificate-grid">
        {list.map((item) => (
          <article className="box certificate-item" key={item.id}>
            <small>
              {item.provider}
              {item.id === matchSkill
                ? " · Topic pick"
                : item.name === first
                  ? " · Role pick"
                  : ""}
            </small>
            <h3>{item.name}</h3>
            <p>{item.description}</p>
            <small>
              {["fcc-web", "aws-cloud", "ms-ai", "ibm-ai"].includes(item.id)
                ? "Foundational · Check current syllabus"
                : "Level and certificate availability vary by course"}
            </small>
            <p>
              {item.id === "ms-ai"
                ? "Free study material. Confirm current exam and regional pricing."
                : item.note}
            </p>
            <a href={item.url} target="_blank" rel="noreferrer">
              View provider ↗
            </a>
            {item.id === "fcc-web" && (
              <p>
                <a href="https://www.freecodecamp.org/learn/">
                  Current curriculum
                </a>
              </p>
            )}
            {item.id === "ms-ai" && (
              <p>
                <a href="https://learn.microsoft.com/credentials/">
                  Exam availability
                </a>
              </p>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
function Dashboard({ s, p, model: m, picks, go }) {
  const a = s.resume,
    checks = Object.entries(s.checks || {}),
    gaps = [...new Set([...m.weak, ...m.missing])];
  const [action, target, tab] = !a
    ? ["Upload your résumé", resume]
    : !s.assessment
      ? ["Take the five questions", "Career Assessment"]
      : !p.Role
        ? ["Choose your target", road]
        : ["Check your knowledge", road, "Skill Verification"];
  return (
    <>
      <section className="box">
        <small>Next action</small>
        <h2>{p.Role || "Target role not selected"}</h2>
        <button onClick={() => go(target, tab)}>
          {action}
          <ArrowRight />
        </button>
        {(a || s.assessment || p.Role) && (
          <GuidanceAI
            title="AI next steps"
            task="Recommend one realistic next action from this student's evidence. Do not assume a target."
            context={{
              Target: p.Role || "Undecided",
              Interest: s.assessment?.career || "Not assessed",
              Skills: m.have,
              Verified: m.verified,
              ATS: a?.ats?.score ?? "Unavailable",
            }}
          />
        )}
      </section>
      <div className="grid">
        {[
          [
            a?.filename || "Resume not uploaded",
            [
              a &&
                "General ATS estimate · " +
                  (a.ats?.score != null ? a.ats.score + "/100" : "Unavailable"),
              a?.detected?.join(", ") || "No skills detected yet",
            ]
              .filter(Boolean)
              .join(" · "),
            resume,
          ],
          [
            "Career assessment",
            s.assessment
              ? "Interest recommendation · " + plan({ ...s, profile: {} }).role
              : "Career assessment not completed",
            "Career Assessment",
          ],
          [
            "Skill verification",
            checks.map(([x, c]) => x + " " + c.score + "/5").join(" · ") ||
              "No skill verification completed",
            road,
            "Skill Verification",
          ],
          ...(p.Role
            ? [
                [
                  "Develop next",
                  gaps.join(", ") || "No gaps identified",
                  road,
                  "Skill Gap",
                ],
                [
                  "Certifications",
                  certification(p.Role),
                  road,
                  "Certifications",
                ],
              ]
            : []),
        ].map(([title, detail, page, section]) => (
          <article key={page + section} className="box">
            <h2>{title}</h2>
            <p>{detail}</p>
            <button className="link" onClick={() => go(page, section)}>
              Open {section || page} <ArrowRight />
            </button>
          </article>
        ))}
        <article className="box">
          <h2>Opportunities</h2>
          {(p.Role || a || s.assessment) &&
            Object.values(picks).map((x) => (
              <p key={x.Link}>
                {x.Title} · {x.Company || x.Source}
              </p>
            ))}
          <button className="link" onClick={() => go("Opportunities")}>
            Browse opportunities <ArrowRight />
          </button>
        </article>
      </div>
    </>
  );
}
export default function Core(props) {
  const View = {
    Dashboard,
    "Skill Demand": Market,
    [road]: Roadmap,
    [support]: Support,
  }[props.page];
  return <View {...props} Learning={Learning} />;
}
