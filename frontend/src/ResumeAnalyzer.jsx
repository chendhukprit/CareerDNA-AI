import JobReview from "./JobReview";
import { useState, useRef, useEffect } from "react";
import { UploadCloud } from "lucide-react";
import { setTarget } from "./path";
import GuidanceAI from "./GuidanceAI";
export default function ResumeAnalyzer(props) {
  const { s, save, p, suggestions, model } = props,
    a = s.resume,
    skills = a?.detected || a?.skills || [],
    rec = suggestions.find((x) => x.score >= 2),
    ats = a?.ats;
  const [replacing, replace] = useState(false),
    [busy, wait] = useState(false),
    [progress, setProgress] = useState(0),
    [error, report] = useState(""),
    [drag, over] = useState(false),
    [notice, notify] = useState(""),
    [original, view] = useState(null);
  useEffect(
    () => () => {
      if (original) URL.revokeObjectURL(original);
    },
    [original],
  );
  const request = useRef();
  useEffect(() => () => request.current?.abort(), []);
  function select(f) {
    if (!f || busy) return;
    report("");
    notify("");

    if (
      !/\.(pdf|jpe?g|png|docx)$/i.test(f.name) ||
      !f.size ||
      f.size > 5 * 1024 ** 2
    )
      return report(
        "Choose a non-empty PDF, JPG, JPEG, PNG or DOCX up to 5 MiB.",
      );
    upload(f);
  }
  async function upload(file) {
    const data = new FormData();
    data.append("resume", file);
    const xhr = new XMLHttpRequest();
    request.current = xhr;
    setProgress(0);
    wait(true);
    report("");
    notify("");
    try {
      const result = await new Promise((resolve, reject) => {
        xhr.open("POST", "/api/upload-resume");
        xhr.setRequestHeader("X-Career", "1");
        xhr.responseType = "json";
        xhr.timeout = 90000;
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable)
            setProgress(Math.floor((100 * e.loaded) / e.total));
        };
        xhr.upload.onload = () => setProgress(100);
        xhr.onerror = () =>
          reject(Error("Connection lost. Check your network and retry."));
        xhr.ontimeout = () =>
          reject(Error("Upload timed out. Try a smaller file."));
        xhr.onabort = () =>
          reject(new DOMException("Upload cancelled", "AbortError"));
        xhr.onload = () => {
          if (xhr.status === 200 && xhr.response?.skills) resolve(xhr.response);
          else
            reject(
              Error(
                xhr.response?.message ||
                  "Could not analyze this file. Try again.",
              ),
            );
        };
        xhr.send(data);
      });
      const {
        ocr,
        partial_scan: partialScan,
        preview,
        truncated,
        sections: _sections,
        evidence: _evidence,
        ...analysis
      } = result;
      save({
        resume: {
          ...analysis,
          excerpt: preview,
          partial: truncated,
          uploaded: new Date().toISOString(),
          detected: result.skills,
        },
      });
      const ext = file.name.split(".").pop().toLowerCase();
      const mime = {
        pdf: "application/pdf",
        jpg: "image/jpeg",
        jpeg: "image/jpeg",
        png: "image/png",
      };
      view(
        mime[ext]
          ? URL.createObjectURL(file.slice(0, file.size, mime[ext]))
          : null,
      );
      replace(false);
      notify(
        partialScan
          ? "Some pages may be blank or unclear. Check the extracted text before using your score."
          : ocr
            ? "Scan processed. Review the extracted text for recognition errors."
            : "Resume analyzed.",
      );
    } catch (e) {
      if (e.name !== "AbortError") report(e.message);
    } finally {
      wait(false);
    }
  }
  function confirmDelete() {
    return window.confirm(
      "Delete the saved resume analysis, filename and resume skills? Profile skills and quiz results will stay.",
    );
  }
  return (
    <>
      {a && (
        <section className="box">
          <small>
            Active resume ·{" "}
            {a.uploaded && new Date(a.uploaded).toLocaleDateString()}
          </small>
          <h2>{a.filename}</h2>
          <div className="row">
            {original && (
              <a href={original} target="_blank" rel="noopener noreferrer">
                {a.filename.toLowerCase().endsWith(".pdf")
                  ? "View PDF"
                  : "View image"}
              </a>
            )}
            <button
              className="quiet"
              disabled={busy}
              onClick={() => {
                replace(!replacing);
                report("");
                notify("");
              }}
            >
              {replacing ? "Cancel replacement" : "Replace resume"}
            </button>
            <button
              className="link"
              disabled={busy}
              onClick={() => {
                if (confirmDelete()) {
                  save({ resume: null });
                  view(null);
                  replace(false);
                  report("");
                  notify("Resume removed.");
                }
              }}
            >
              Delete resume
            </button>
          </div>
        </section>
      )}
      {(!a || replacing) && (
        <section className="box">
          {" "}
          <label
            className={"drop " + (drag ? "drag" : "")}
            onDragOver={(e) => {
              e.preventDefault();
              over(true);
            }}
            onDragLeave={() => over(false)}
            onDrop={(e) => {
              e.preventDefault();
              over(false);
              select(e.dataTransfer.files[0]);
            }}
          >
            <UploadCloud />
            <strong>Drop a resume here or choose a file</strong>
            <span>
              PDF, JPG, JPEG, PNG or DOCX · 5 MiB maximum · up to 15 PDF pages
            </span>
            <input
              type="file"
              aria-label="Upload resume"
              accept=".pdf,.jpg,.jpeg,.png,.docx,application/pdf,image/jpeg,image/png,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              disabled={busy}
              onChange={(e) => {
                select(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
          <p>
            Uploading saves your analysis and a private text preview. The
            original file is processed temporarily. English scans are read
            automatically.
          </p>
        </section>
      )}
      {error && <p role="alert">{error}</p>}
      <div role="status">
        {busy ? (
          <>
            <progress
              aria-label="Resume upload"
              max={100}
              value={progress < 100 ? progress : undefined}
            />{" "}
            {progress < 100
              ? "Uploading " + progress + "%"
              : "Reading text and checking skills. Scans may take a few seconds."}
          </>
        ) : (
          notice
        )}
      </div>
      {a && (
        <>
          <section className="box">
            <small>General ATS score</small>
            {ats ? (
              <>
                <h2>{ats.score}/100</h2>
                <details>
                  <summary>Scoring breakdown</summary>
                  {ats.rows.map((row) => (
                    <p key={row.label}>
                      {row.label} · {row.points}/{row.possible} {row.advice}
                    </p>
                  ))}
                </details>
              </>
            ) : (
              <p>
                {a.excerpt
                  ? "Too little distinct text to score reliably."
                  : "Upload again for an ATS estimate."}
              </p>
            )}
            <p>
              {ats?.version === 2 &&
                (ats.ocr
                  ? "OCR was used. This score describes recovered text. A hiring system may miss scanned content. "
                  : "Based on extracted text. ")}
              {ats &&
                !ats.version &&
                "Previous rubric. Upload again for updated scoring. "}
              Visual layout and full grammar checks are unavailable. This
              estimate cannot predict an employer's decision.
            </p>
          </section>
          <JobReview key={a.uploaded || a.filename} s={s} go={props.go} />
          <section className="box">
            <h2>Detected skills</h2>
            <div className="tags">
              {skills.map((x) => (
                <span key={x}>{x}</span>
              ))}
            </div>
            <p>
              {skills.length
                ? "Mentions do not establish proficiency."
                : "No recognized terms found. Check the extracted text."}
            </p>
          </section>
          <section className="box">
            <h2>Resume improvements</h2>
            {ats ? (
              [true, false].map((flag) => {
                const list = ats.rows
                  .slice()
                  .sort((a, b) => b.possible - a.possible)
                  .filter((x) => x.important === flag && x.advice);
                return list.length ? (
                  <div key={String(flag)}>
                    <h3>{flag ? "Important" : "Optional"}</h3>
                    <ul>
                      {list.map((x) => (
                        <li key={x.label}>
                          <strong>
                            {x.label} · {x.possible - x.points} points missed
                          </strong>
                          <p>{x.advice}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null;
              })
            ) : (
              <p>Check that the extracted text includes complete sections.</p>
            )}
            {ats?.score === 100 && <p>All general checks passed.</p>}
            {p.Role && (
              <p>
                Separate keyword check for {p.Role} ·{" "}
                {model.required.filter((x) => !skills.includes(x)).join(", ") ||
                  "All role terms found"}
                . Include missing terms only when you have relevant experience.
              </p>
            )}
            <GuidanceAI
              resume
              title="Optional AI resume feedback"
              key={a.uploaded}
              task="Review the automatically extracted terms. Identify likely technologies, ambiguous terms and relevant roles. Explain the supplied ATS factors without changing scores. Prioritize the largest deductions and give specific fixes. If a bullet is provided, extract only skills directly stated and rewrite it with a concrete action and outcome. Ask for missing measurements. Never fabricate numbers. Address any student question. Do not infer proficiency."
              context={{
                Detected: skills,
                MissingRoleTerms: p.Role
                  ? model.required.filter((x) => !skills.includes(x))
                  : [],
                Role: p.Role || rec?.role || "Undecided",
                Factors: ats?.rows.map(
                  (x) =>
                    x.label +
                    " " +
                    x.points +
                    "/" +
                    x.possible +
                    " " +
                    x.advice,
                ) || ["Insufficient text"],
              }}
            />
          </section>
          <section className="box">
            <small>Recommended career role</small>
            {rec ? (
              <>
                <h2>{rec.role}</h2>
                <p>{rec.reasons.join(" · ")}</p>
                <button onClick={() => setTarget(rec.role, props)}>
                  Choose this role
                </button>
              </>
            ) : (
              <p>
                More information is needed. Add interests or take Career
                Assessment.
              </p>
            )}
          </section>
          <details className="box">
            <summary>Extracted text preview</summary>
            <pre
              style={{
                whiteSpace: "pre-wrap",
                overflowWrap: "anywhere",
                maxHeight: "24rem",
                overflow: "auto",
              }}
            >
              {a.excerpt || "Upload again to view the extracted text."}
            </pre>
            {a.partial && <p>First 12,000 characters shown.</p>}
          </details>
        </>
      )}
    </>
  );
}
