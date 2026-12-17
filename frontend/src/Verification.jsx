import GuidanceAI from "./GuidanceAI";
import { useState } from "react";
import { api } from "./logic";
import { banks, practiceLink } from "./path";
export default function Verification({
  s,
  model,
  selectedRecord,
  checked,
  go,
  library,
}) {
  const [skill, pick] = useState(
      banks.includes(selectedRecord)
        ? selectedRecord
        : model.required.find((x) => banks.includes(x)) || "Python",
    ),
    [quiz, start] = useState(null),
    [answers, answer] = useState([]),
    [feedback, reveal] = useState([]),
    [busy, wait] = useState(false),
    [error, report] = useState("");
  const result = s.checks?.[skill];
  async function request(submit) {
    wait(true);
    report("");
    try {
      if (submit) {
        const data = await api("verification/submit", {
          attempt: quiz.attempt,
          answers,
        });
        checked(data.skill, data.result);
        reveal(data.feedback);
        start(null);
      } else {
        start(await api("verification/start", { skill }));
        answer([]);
        reveal([]);
      }
    } catch (e) {
      report(e.message);
      if (e.status === 409) start(null);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="box">
      <h2>Check your understanding</h2>
      <p>
        Foundations · Five questions, one point each. Four correct answers earn
        a knowledge check for this skill. This short exercise is indicative, not
        a professional certification. Retaking replaces the latest score only
        after submission.
      </p>
      <label>
        Skill to verify
        <select
          disabled={busy || !!quiz}
          value={skill}
          onChange={(e) => {
            pick(e.target.value);
            reveal([]);
            report("");
          }}
        >
          {banks.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {!quiz && result && (
        <div role="status">
          <h3>
            {result.score} of {result.total} correct · {result.total} answered
          </h3>
          <p>
            Demonstrated ·{" "}
            {result.demonstrated.join(", ") || "Try the practice task below"}
          </p>
          <p>
            Review · {result.weak.join(", ") || "All sampled questions correct"}
          </p>
          <GuidanceAI
            key={skill + result.time}
            title="AI quiz review"
            task="Teach a weak topic from this completed knowledge check using an example and one practice question. If none are weak suggest an extension."
            context={{
              Skill: skill,
              Review: result.weak,
              Demonstrated: result.demonstrated,
            }}
          />
          {feedback.map((q) => (
            <details key={q.prompt}>
              <summary>
                {q.correct ? "Correct" : "Review"} · {q.topic}
              </summary>
              <p>{q.prompt}</p>
              <p>
                You chose {q.selected}. Correct answer · {q.answer}
              </p>
              <p>{q.explanation}</p>
            </details>
          ))}
          <p>
            {result.weak.length
              ? "Write a fresh example for " +
                result.weak[0] +
                " and explain why each alternative fails."
              : "Build a small project applying two topics from this check."}
          </p>
          <div className="row">
            <a
              href={practiceLink(skill, library)}
              target="_blank"
              rel="noreferrer"
            >
              Study {skill} ↗
            </a>
            <button
              className="link"
              onClick={() => go("Career Roadmap", "Certifications|" + skill)}
            >
              Related certifications
            </button>
          </div>
        </div>
      )}
      {quiz ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            request(true);
          }}
        >
          {quiz.questions.map((q, i) => (
            <fieldset key={q.prompt}>
              <legend>
                {i + 1}. {q.prompt}
              </legend>
              {q.options.map((option, j) => (
                <label className="choice" key={option}>
                  <input
                    type="radio"
                    name={"q" + i}
                    required
                    disabled={busy}
                    checked={answers[i] === j}
                    onChange={() =>
                      answer((prev) => {
                        const copy = prev.slice();
                        copy[i] = j;
                        return copy;
                      })
                    }
                  />
                  {option}
                </label>
              ))}
            </fieldset>
          ))}
          <div className="row">
            <button disabled={busy}>Submit answers</button>
            <button
              type="button"
              className="quiet"
              disabled={busy}
              onClick={() => start(null)}
            >
              Cancel attempt
            </button>
          </div>
        </form>
      ) : (
        <div className="row">
          <button disabled={busy} onClick={() => request(false)}>
            {result ? "Retake verification" : "Start verification"}
          </button>
        </div>
      )}
      {busy && <p role="status">Checking…</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
