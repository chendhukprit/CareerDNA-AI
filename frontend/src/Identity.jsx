import { ArrowRight, Compass, Layers, BriefcaseBusiness } from "lucide-react";

export function Introduction({ choose }) {
  return (
    <>
      <div className="intro">
        <div className="pitch">
          <div className="kicker">Career guidance for students</div>
          <h1>
            Discover Your Potential.
            <br />
            <em>Build Your Future.</em>
          </h1>
          <p>
            Explore careers that match your interests and identify which skills to develop next.
          </p>
          <div className="row">
            <button onClick={() => choose("register")}>
              Create account <ArrowRight />
            </button>
            <button
              className="quiet"
              onClick={() =>
                document.getElementById("steps").scrollIntoView({
                  behavior: matchMedia("(prefers-reduced-motion: reduce)")
                    .matches
                    ? "instant"
                    : "smooth",
                })
              }
            >
              How it works
            </button>
          </div>
        </div>
        <div className="coverArt">
          <section className="coverPlan">
            <small>How your roadmap takes shape</small>
            <h2>From strengths to a study plan</h2>
            {[
              [
                Compass,
                "Explore",
                "Review the skills in your resume or take five questions.",
              ],
              [
                Layers,
                "Compare",
                "See how your skills line up with a target role.",
              ],
              [
                BriefcaseBusiness,
                "Practice",
                "Check your knowledge with a short quiz.",
              ],
            ].map(([Icon, key, text]) => (
              <div key={key}>
                <Icon />
                <div>
                  <strong>{key}</strong>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </section>
        </div>
      </div>
      <section id="steps" aria-label="How it works" tabIndex="-1">
        {[
          [
            Compass,
            "Resume intelligence",
            "Confirm each term against its source before saving.",
          ],
          [
            Layers,
            "Market evidence",
            "Compare skill mentions across equal periods of job postings.",
          ],
          [
            BriefcaseBusiness,
            "Learning resources",
            "Explore certifications and check provider fees.",
          ],
        ].map(([Icon, title, text], i) => (
          <article key={title}>
            <div>
              <Icon />
              <span>0{i + 1}</span>
            </div>
            <h2>{title}</h2>
            <p>{text}</p>
          </article>
        ))}
      </section>
    </>
  );
}
export function Skeleton() {
  return (
    <div role="status" className="skeleton">
      <span className="sr">Loading workspace</span>
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
