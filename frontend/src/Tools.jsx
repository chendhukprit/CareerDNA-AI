import { useState } from "react";
import { api, roles } from "./logic";
const academic = [
  "Degree",
  "Specialization",
  "Graduation year",
  "Experience",
  "Skills",
  "Location",
];
const fields = [
  "Name",
  "College",
  ...academic,
  "Interests",
  "Role",
  "Employment type",
  "Hours per week",
  "Projects",
  "Goal",
  "Budget",
  "Learning preference",
];
const hints = {
  CGPA: "out of 10",
  Gap: "years",
  Experience: "years",
  Skills: "comma separated",
  Backlogs: "active",
  Location: "preferred",
};
export function Fields({ keys, value, set, choices = {}, dates = [] }) {
  return (
    <div className="grid">
      {keys.map((k) => (
        <label key={k}>
          {k} {hints[k] && " · " + hints[k]}
          {choices[k] ? (
            <select
              value={value[k] || ""}
              onChange={(e) => set({ ...value, [k]: e.target.value })}
            >
              <option value="">Choose…</option>
              {choices[k].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <input
              required={["Name", "Title"].includes(k)}
              pattern={k === "Name" ? ".*" + "\\S.*" : undefined}
              type={
                dates.includes(k)
                  ? "date"
                  : k === "Link"
                    ? "url"
                    : [
                          "Graduation year",
                          "CGPA",
                          "Backlogs",
                          "Gap",
                          "Hours per week",
                          "Experience",
                        ].includes(k)
                      ? "number"
                      : "text"
              }
              step={["CGPA", "Experience", "Gap"].includes(k) ? "0.01" : "1"}
              min={k === "Hours per week" ? 1 : 0}
              max={k === "CGPA" ? 10 : k === "Hours per week" ? 168 : 9999}
              maxLength={500}
              value={value[k] || ""}
              onChange={(e) => set({ ...value, [k]: e.target.value })}
            />
          )}
        </label>
      ))}
    </div>
  );
}
export default function Profile({ p, save, go, leave, selectedRecord, s }) {
  const setup = selectedRecord === "onboarding";
  const [step, move] = useState(0);
  const steps = [
    [
      "Where are you studying?",
      ["Degree", "Specialization", "Graduation year", "College"],
      "Education helps us suggest relevant career paths.",
    ],
    [
      "What would you like to explore?",
      ["Skills", "Interests", "Experience", "Role"],
      "Leave the role blank if you’re unsure. We’ll start with the five-question assessment.",
    ],
    [
      "What fits your week?",
      ["Goal", "Hours per week", "Budget", "Location", "Employment type"],
      "Your schedule shapes the training plan. For employment type, try Internship, Full time or Remote.",
    ],
  ];
  function advance(index) {
    move(index);
    requestAnimationFrame(() => document.getElementById("setup-step")?.focus());
  }

  const [draft, set] = useState(p);
  return (
    <form
      className="box"
      onSubmit={(e) => {
        e.preventDefault();
        if (setup && step < 2) {
          advance(step + 1);
          return;
        }
        if (!draft.Name.trim()) return;
        if (
          p.Role &&
          p.Role !== draft.Role &&
          !window.confirm("Change your selected target role?")
        )
          return;
        save({
          profile: { ...draft, Name: draft.Name.trim() },
        });
        go("Dashboard");
      }}
    >
      {setup ? (
        <>
          <small>Step {step + 1} of 3 · All questions optional</small>
          <h2 id="setup-step" tabIndex={-1}>
            {steps[step][0]}
          </h2>
          <p>{steps[step][2]}</p>
          <progress value={step + 1} max={3} aria-label="Profile setup" />
        </>
      ) : (
        <>
          <h2>Personalize your plan</h2>
          <p>{p.Role || "Target role not selected"}</p>
          <div className="row">
            <button
              type="button"
              className="quiet"
              onClick={() => go("Resume Intelligence")}
            >
              {s.resume ? "Manage resume and skills" : "Upload resume"}
            </button>
            <button
              type="button"
              className="link"
              onClick={() => go("Career Roadmap", "Skill Gap")}
            >
              Skill gap
            </button>
          </div>
          <p>
            Only your name is required. Separate interests and preferred
            locations with commas. For employment type, try Internship, Full
            time or Remote.
          </p>
        </>
      )}
      <Fields
        key={setup ? step : "profile"}
        keys={setup ? steps[step][1] : fields}
        value={draft}
        set={set}
        choices={{
          Role: Object.keys(roles),
          "Learning preference": [
            "Guided reading",
            "Hands-on projects",
            "Practice questions",
          ],
          Budget: ["Free only", "Open to paid options"],
          Goal: [
            "Explore careers",
            "First internship",
            "Campus placements",
            "Build practical experience",
          ],
        }}
      />
      <div className="row">
        <button>{setup && step < 2 ? "Continue" : "Save profile"}</button>
        {setup ? (
          <>
            {step > 0 && (
              <button
                type="button"
                className="quiet"
                onClick={() => advance(step - 1)}
              >
                Back
              </button>
            )}
            <button
              type="button"
              className="link"
              onClick={() => go("Dashboard")}
            >
              Skip setup
            </button>
          </>
        ) : (
          <button
            type="button"
            className="quiet"
            onClick={async () => {
              const password = prompt(
                "Permanently delete your account and saved data? Enter your password to confirm.",
              );
              if (password)
                try {
                  await api("me", { password }, "DELETE");
                  leave();
                } catch (e) {
                  alert(e.message);
                }
            }}
          >
            Delete account
          </button>
        )}
      </div>
    </form>
  );
}
