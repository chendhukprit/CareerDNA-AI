import { useState } from "react";
import { coverage, jobScore } from "./application";
import GuidanceAI from "./GuidanceAI";
export default function JobReview({ s, listing, go }) {
  const [description, change] = useState(listing?.Skills || "");
  const { terms, found, missing, checked } = coverage(description, s);
  const general = s.resume?.ats;
  const applied = found.filter((x) => general?.applied?.includes(x));
  const score = jobScore(general, terms, found, applied);
  const deductions =
    s.resume?.ats?.rows
      ?.filter((x) => x.advice)
      .sort((a, b) => b.possible - a.possible)
      .slice(0, 3)
      .map((x) => x.label + " −" + (x.possible - x.points)) || [];
  return (
    <details className={listing ? "" : "box"}>
      <summary>
        {listing
          ? "Compare resume with this listing"
          : "Compare with a job description"}
      </summary>
      <p>
        Paste the job requirements for a local keyword comparison. The text
        stays on this page. Only the listed terms and context below can be sent
        to AI.
      </p>
      <label>
        Job requirements
        <textarea
          rows={3}
          maxLength={8000}
          value={description}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      {!s.resume ? (
        <button className="quiet" onClick={() => go("Resume Intelligence")}>
          Upload a resume first
        </button>
      ) : !terms.length ? (
        <p>
          {description.trim()
            ? "No recognized skill terms. Check the original posting for requirements."
            : "Add a description to see matching terms."}
        </p>
      ) : (
        <>
          <h3>
            {found.length} of {terms.length} recognized terms in your resume
          </h3>
          {score !== null ? (
            <>
              <h3>Job-specific ATS score · {score}/100</h3>
              <p>
                General quality {general.score}/100 (40%). Matched skills{" "}
                {found.length}/{terms.length} (45%). Skills used in action
                statements {applied.length}/{terms.length} (15%).
              </p>
              <p>
                {applied.length
                  ? "Applied skills: " + applied.join(", ")
                  : "No matched skills found in action statements."}{" "}
                Optional terms count equally. Years of experience and
                eligibility need manual review.
              </p>
            </>
          ) : (
            <p>
              Upload a detailed resume for a current general score before job
              scoring.
            </p>
          )}
          {found.length > 0 && (
            <>
              <div className="tags">
                {found.map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </div>
              <p>
                Show how you used {found[0]} in a real project. Describe your
                contribution and a result you can substantiate.
              </p>
            </>
          )}
          {!!missing.length && (
            <p>
              Not detected · {missing.join(", ")}. Add only skills you can
              demonstrate.
            </p>
          )}
          {!!checked.length && (
            <p>
              Quiz evidence · {checked.join(", ")}. Consider a coursework
              example before adding these terms.
            </p>
          )}
          <GuidanceAI
            key={JSON.stringify(terms)}
            title="AI resume tailoring"
            task="Help prepare an application for this role. Distinguish matched, absent and quiz-only terms. Prioritize two truthful edits. For a supplied bullet, suggest a concise rewrite using only stated facts. Ask for evidence rather than inventing metrics. Do not predict selection or assign an ATS score."
            context={{
              Position: listing?.Title || s.profile.Role || "Undecided",
              Matched: found,
              Absent: missing,
              QuizOnly: checked,
              Deductions: deductions,
            }}
          />
        </>
      )}
    </details>
  );
}
