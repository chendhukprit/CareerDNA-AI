import JobReview from "./JobReview";
import GuidanceAI from "./GuidanceAI";
import { recommendation, compareRecommendations } from "./recommendations";

import { useState, useEffect } from "react";
import { api, filterItems, today, valid } from "./logic";
const directory = {
  Jobs: {
    LinkedIn: "www.linkedin.com/jobs/",
    Naukri: "www.naukri.com",
    Indeed: "in.indeed.com",
    Foundit: "www.foundit.in",
    "National Career Service": "www.ncs.gov.in",
    Wellfound: "wellfound.com/jobs",
    Microsoft: "careers.microsoft.com",
  },
  Internships: {
    AICTE: "internship.aicte-india.org",
    Internshala: "internshala.com/internships/",
    LinkedIn: "www.linkedin.com/jobs/",
    Unstop: "unstop.com/internships",
    "National Career Service": "www.ncs.gov.in",
    Google: "www.google.com/about/careers/applications/students/",
  },
  Hackathons: {
    Devpost: "devpost.com/hackathons",
    Unstop: "unstop.com/hackathons",
    HackerEarth: "www.hackerearth.com/challenges/",
    HackerRank: "www.hackerrank.com/contests",
    Devfolio: "devfolio.co/hackathons",
    MLH: "mlh.io",
    "Hack Club": "hackathons.hackclub.com/",
    SIH: "www.sih.gov.in",
  },
};

export default function Discovery({
  feed,
  model,
  s,
  refresh,
  selectedRecord,
  go,
}) {
  const [tab, select] = useState(
      directory[selectedRecord] ? selectedRecord : "Jobs",
    ),
    [q, search] = useState(
      selectedRecord.startsWith("role|") ? selectedRecord.slice(5) : "",
    ),
    [place, locate] = useState(""),
    [count, more] = useState(8);
  const [pending, wait] = useState(false),
    [notice, report] = useState("");
  const status = feed.opportunities;
  const busy = pending || status?.checking;
  const [clock, tick] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  async function update() {
    wait(true);
    report("");
    try {
      const result = await api("opportunities/refresh", {});
      await refresh();
      report(
        !result.enabled
          ? "Live checks are disabled on this server."
          : result.started
            ? ""
            : "Recent check reused. New verification runs are available every five minutes.",
      );
    } catch (e) {
      report(e.message);
    } finally {
      wait(false);
    }
  }
  const list = filterItems(feed.items || [], tab, q, place, today())
    .filter(
      (x) =>
        valid(x.Link) &&
        clock - Date.parse(x.Verified) < 3780000 &&
        (!x.Deadline || x.Deadline > today()),
    )
    .map((x) => ({ ...x, ...recommendation(x, model, s) }))
    .sort(compareRecommendations);
  return (
    <>
      <p className="purpose">
        India and early-career listings first. Check eligibility and
        availability with the organizer before applying.
      </p>
      <div className="switch" role="group" aria-label="Opportunity type">
        {Object.keys(directory).map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              select(name);
              more(8);
              search("");
              locate("");
            }}
          >
            {name}
          </button>
        ))}
      </div>
      <div className="row">
        <button className="quiet" disabled={busy} onClick={update}>
          {busy ? "Verifying opportunities…" : "Refresh Opportunities"}
        </button>
        <small>
          {status?.verified
            ? "Last successful verification · " +
              new Date(status.verified).toLocaleString()
            : "No successful verification yet"}
        </small>
      </div>
      <p role="status">
        {feed.error
          ? "Could not retrieve updates."
          : status?.failed
            ? "No application pages passed the latest check. Use the directories below."
            : notice}
      </p>
      <section className="box">
        <h2>Platform directory · {tab}</h2>
        <div className="row">
          {Object.entries(directory[tab]).map(([name, host]) => (
            <a
              key={name}
              href={"https://" + host}
              target="_blank"
              rel="noreferrer"
            >
              {name} ↗
            </a>
          ))}
        </div>
        <div className="grid">
          <label>
            Search listings
            <input
              type="search"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <label>
            Location
            <input value={place} onChange={(e) => locate(e.target.value)} />
          </label>
        </div>
      </section>
      {!list.length && (
        <p role="status">
          {feed.loading || busy
            ? "Checking sources…"
            : q || place
              ? "No matches. Clear the filters to see more."
              : "No current listings could be verified here. Use the platform links above."}
        </p>
      )}
      {list.slice(0, count).map((x) => (
        <article key={x.Link} className="box openingCard">
          <small>
            {x.Type} · {x.Company || x.Source} ·{" "}
            {x.Location || "Location unlisted"}{" "}
            {x.Workplace !== x.Location &&
              " · " + (x.Workplace || "Mode not specified")}
          </small>
          <h2>{x.Title}</h2>
          <div className="tags">
            {(x.Skills || x.Themes || "")
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean)
              .map((t) => (
                <span key={t}>{t}</span>
              ))}
          </div>
          <small>
            {x.Skills
              ? "Skills mentioned in the posting"
              : x.Themes
                ? "Event themes"
                : "Skills not specified"}
          </small>
          {x.Type !== "Hackathons" && (
            <p>Experience · {x.Experience || "Not specified"}</p>
          )}
          <p>
            {x.Type === "Hackathons" ? "Submission deadline" : "Deadline"} ·{" "}
            {x.Deadline || x["Deadline excerpt"] || "See source"}
          </p>
          <p>
            Eligibility ·{" "}
            {x.Eligibility || x["Eligibility excerpt"] || "See source"}
          </p>
          {(x.Stipend || x.Compensation) && (
            <p>{x.Stipend || x.Compensation}</p>
          )}
          {x.signals.some((v) => v.points < 0) && (
            <p>
              <strong>Review the eligibility notes before applying.</strong>
            </p>
          )}
          <JobReview listing={x} s={s} go={go} />
          <details>
            <summary>Why this match</summary>
            <GuidanceAI
              title="AI application guidance"
              task="Explain suitability and gaps using only supplied listing evidence. Distinguish skill mentions from mandatory requirements. Give two application preparation steps. Never assert eligibility or invent dates, employers, pay or URLs."
              context={{
                Position: x.Title,
                Organization: x.Company || x.Source,
                Eligibility: x.Eligibility || "Not stated",
                Experience: x.Experience || "Not stated",
                Location: x.Location || "Unlisted",
                Target: s.profile.Role || "Undecided",
                Evidence: x.signals.map((a) => a.label),
                Requirements: x.Skills || "Unknown",
                Skills: model.have,
                Missing: x.missing,
              }}
            />
            {x.signals.map((v) => (
              <p key={v.label}>{v.label}</p>
            ))}
            {!x.signals.length && <p>No matching profile details yet.</p>}
            {x.missing.length > 0 && (
              <button
                className="quiet"
                onClick={() =>
                  go("Career Roadmap", "Certifications|" + x.missing[0])
                }
              >
                Practice {x.missing[0]}
              </button>
            )}
          </details>
          {x.Type !== "Hackathons" && valid(x.Link) && (
            <details>
              <summary>Prepare application</summary>
              <div className="row">
                {[
                  "Professional Email Writer",
                  "Cover Letter Builder",
                  "Interview Preparation",
                  "Student Problem Solver",
                ].map((tool) => (
                  <button
                    className="link"
                    key={tool}
                    onClick={() => go("CareerDNA Support", tool + "|" + x.Link)}
                  >
                    {tool}
                  </button>
                ))}
              </div>
            </details>
          )}
          <div className="row">
            {valid(x.Link) && (
              <a
                className="applyLink"
                href={x.Link}
                target="_blank"
                rel="noreferrer"
              >
                Apply Now ↗
              </a>
            )}
            <small>
              {x.Source} · Verified {new Date(x.Verified).toLocaleString()}
            </small>
          </div>
        </article>
      ))}
      {count < list.length && (
        <button onClick={() => more(count + 8)}>Show more</button>
      )}
    </>
  );
}
