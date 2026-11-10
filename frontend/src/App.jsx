import React, { useEffect, useState } from "react";
import { Fragment } from "react";
import ResumeAnalyzer from "./ResumeAnalyzer";
import "./App.css";

const questions = [
  {
    category: "WORK PREFERENCES",
    question: "Which type of work do you enjoy most?",
    description: "Think about the kind of tasks that naturally hold your attention.",
    options: [
      ["Building software", "Create applications and solve technical challenges.", "⌘"],
      ["Analyzing data", "Find patterns and draw insights.", "▥"],
      ["Designing interfaces", "Create useful and attractive digital experiences.", "✦"],
      ["Managing people/projects", "Organize work and coordinate teams.", "◎"]
    ]
  },
  {
    category: "PERSONAL INTERESTS",
    question: "Which activity interests you more?",
    description: "Choose the activity you would be happiest spending time on.",
    options: [
      ["Solving coding problems", "Solve challenges using logic and code.", "⌘"],
      ["Finding patterns in data", "Discover useful connections in information.", "▥"],
      ["Creating attractive designs", "Turn ideas into visual experiences.", "✦"],
      ["Communicating with people", "Share ideas and work with others.", "◎"]
    ]
  },
  {
    category: "PROBLEM SOLVING",
    question: "How do you usually solve a difficult problem?",
    description: "Choose what feels most natural to you.",
    options: [
      ["Break it into logical steps", "Solve the problem systematically.", "⌘"],
      ["Study the available information", "Review facts before deciding.", "▥"],
      ["Try creative approaches", "Experiment with fresh ideas.", "✦"],
      ["Discuss it with others", "Exchange perspectives and solve together.", "◎"]
    ]
  },
  {
    category: "CAREER EXPLORATION",
    question: "Which area would you like to learn more about?",
    description: "Pick the field you are most curious to explore.",
    options: [
      ["Artificial Intelligence", "Build intelligent tools and applications.", "⌘"],
      ["Data Science", "Turn data into insights.", "▥"],
      ["UI/UX Design", "Design digital products around people.", "✦"],
      ["Business & Management", "Plan, lead and coordinate projects.", "◎"]
    ]
  },
  {
    category: "PERSONAL STRENGTHS",
    question: "What is your strongest quality?",
    description: "Choose the strength that best describes you.",
    options: [
      ["Logical thinking", "Reason carefully and solve complex tasks.", "⌘"],
      ["Analytical thinking", "Understand details and identify patterns.", "▥"],
      ["Creativity", "Imagine possibilities and develop ideas.", "✦"],
      ["Communication", "Express ideas clearly and connect with people.", "◎"]
    ]
  }
];

const certificateSuggestions = [
  {
    id: "fcc-web",
    name: "Responsive Web Design",
    provider: "freeCodeCamp",
    description: "Learn HTML, CSS and responsive web development.",
    url: "https://www.freecodecamp.org/learn/2022/responsive-web-design/",
    note: "Free learning and certificate."
  },
  {
    id: "ms-ai",
    name: "Azure AI Fundamentals",
    provider: "Microsoft",
    description: "Learn artificial intelligence fundamentals.",
    url: "https://learn.microsoft.com/credentials/certifications/azure-ai-fundamentals/",
    note: "Learning is free; certification exam may have a fee."
  },
  {
    id: "ibm-ai",
    name: "Artificial Intelligence Fundamentals",
    provider: "IBM SkillsBuild",
    description: "Learn AI concepts and applications.",
    url: "https://skillsbuild.org/",
    note: "Check the platform for current free credentials."
  },
  {
    id: "python",
    name: "Python Learning",
    provider: "Cisco Networking Academy",
    description: "Improve your Python programming skills.",
    url: "https://www.netacad.com/",
    note: "Check available courses and certificates."
  },
  {
    id: "aws-cloud",
    name: "AWS Cloud Practitioner",
    provider: "Amazon Web Services",
    description: "Understand cloud computing fundamentals.",
    url: "https://aws.amazon.com/certification/certified-cloud-practitioner/",
    note: "Certification exam has a fee."
  }
];

const resources = [
  {
    keys: ["data structure", "dsa", "algorithm"],
    name: "Data Structures and Algorithms",
    provider: "GeeksforGeeks",
    url: "https://www.geeksforgeeks.org/data-structures/"
  },
  {
    keys: ["generative ai", "genai", "artificial intelligence", " ai"],
    name: "AI and Generative AI Learning",
    provider: "Microsoft Learn",
    url: "https://learn.microsoft.com/training/"
  },
  {
    keys: ["react"],
    name: "Learn React",
    provider: "React Official Documentation",
    url: "https://react.dev/learn"
  },
  {
    keys: ["docker"],
    name: "Docker Getting Started",
    provider: "Docker Documentation",
    url: "https://docs.docker.com/get-started/"
  },
  {
    keys: ["python"],
    name: "Python Beginner Guide",
    provider: "Python.org",
    url: "https://www.python.org/about/gettingstarted/"
  },
  {
    keys: ["sql", "database"],
    name: "SQL Tutorial",
    provider: "W3Schools",
    url: "https://www.w3schools.com/sql/"
  },
  {
    keys: ["html", "css", "web development"],
    name: "Web Development Learning",
    provider: "MDN Web Docs",
    url: "https://developer.mozilla.org/en-US/docs/Learn"
  },
  {
    keys: ["machine learning", " ml", "data science"],
    name: "Machine Learning Resources",
    provider: "Google for Developers",
    url: "https://developers.google.com/machine-learning"
  },
  {
    keys: ["ui/ux", "design"],
    name: "UX Design Learning",
    provider: "Google UX Design",
    url: "https://grow.google/certificates/ux-design/"
  }
];

function getResource(skill) {
  const value = String(skill || "").toLowerCase();

  return (
    resources.find(resource =>
      resource.keys.some(key => value.includes(key))
    ) || {
      name: `Explore ${skill}`,
      provider: "Microsoft Learn",
      url: "https://learn.microsoft.com/training/"
    }
  );
}

function App() {
  const [page, setPage] = useState("resume");
  const [resumeData, setResumeData] = useState(null);
  const [assessmentData, setAssessmentData] = useState(null);

  const loadData = () => {
    try {
      setResumeData(
        JSON.parse(localStorage.getItem("careerDNAResume") || "null")
      );
    } catch {
      setResumeData(null);
    }

    try {
      setAssessmentData(
        JSON.parse(localStorage.getItem("careerDNAAssessment") || "null")
      );
    } catch {
      setAssessmentData(null);
    }
  };

  useEffect(() => {
    loadData();

    const update = () => loadData();

    window.addEventListener("careerDNAResumeUpdated", update);

    return () => {
      window.removeEventListener("careerDNAResumeUpdated", update);
    };
  }, []);

  const navigate = target => {
    loadData();
    setPage(target);
  };

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => navigate("resume")}>
          <span className="brand-mark">CD</span>
          <span>CareerDNA <strong>AI</strong></span>
        </button>

        <nav className="main-nav">
          <button
            className={`nav-link ${page === "resume" ? "active" : ""}`}
            onClick={() => navigate("resume")}
          >
            Resume Analyzer
          </button>

          <button
            className={`nav-link ${page === "assessment" ? "active" : ""}`}
            onClick={() => navigate("assessment")}
          >
            Career Assessment
          </button>

          <button
            className={`nav-link ${page === "dashboard" ? "active" : ""}`}
            onClick={() => navigate("dashboard")}
          >
            Dashboard
          </button>
        </nav>
      </header>

      <main className="main-content">
        {page === "resume" && <ResumeAnalyzer />}

        {page === "assessment" && <Assessment />}

        {page === "dashboard" && (
          <Dashboard
            resumeData={resumeData}
            assessmentData={assessmentData}
          />
        )}
      </main>

      <footer className="site-footer">
        <span>CareerDNA AI</span>
        <span>Discover your strengths. Shape your direction.</span>
      </footer>
    </div>
  );
}

function Assessment() {
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);

  const question = questions[current];

  const choose = answer => {
    setAnswers(old => {
      const updated = [...old];
      updated[current] = answer;
      return updated;
    });
  };

  const finish = () => {
    const scores = {
      technical: 0,
      analytical: 0,
      creative: 0,
      communication: 0
    };

    answers.forEach(answer => {
      if ([
        "Building software",
        "Solving coding problems",
        "Artificial Intelligence",
        "Logical thinking",
        "Break it into logical steps"
      ].includes(answer)) {
        scores.technical++;
      }

      if ([
        "Analyzing data",
        "Finding patterns in data",
        "Data Science",
        "Analytical thinking",
        "Study the available information"
      ].includes(answer)) {
        scores.analytical++;
      }

      if ([
        "Designing interfaces",
        "Creating attractive designs",
        "Try creative approaches",
        "UI/UX Design",
        "Creativity"
      ].includes(answer)) {
        scores.creative++;
      }

      if ([
        "Managing people/projects",
        "Communicating with people",
        "Discuss it with others",
        "Business & Management",
        "Communication"
      ].includes(answer)) {
        scores.communication++;
      }
    });

    let best = "technical";

    ["analytical", "creative", "communication"].forEach(key => {
      if (scores[key] > scores[best]) {
        best = key;
      }
    });

    const careers = {
      technical: "Software Developer / AI Developer",
      analytical: "Data Scientist / Data Analyst",
      creative: "UI/UX Designer",
      communication: "Business / Project Management"
    };

    const data = {
      scores,
      career: careers[best]
    };

    localStorage.setItem(
      "careerDNAAssessment",
      JSON.stringify(data)
    );

    setResult(data);
  };

  if (result) {
    return (
      <section className="assessment-wrap">
        <div className="result-card">
          <div className="result-icon">✦</div>

          <p className="eyebrow">YOUR CAREERDNA PROFILE</p>

          <h1>Your next direction starts here.</h1>

          <p className="section-description">
            Your strongest matching career area based on your answers:
          </p>

          <div className="career-result">
            {result.career}
          </div>

          <h2 className="result-subtitle">Your interest profile</h2>

          <div className="score-list">
            {Object.entries(result.scores).map(([name, score]) => (
              <div key={name}>
                <div className="score-label">
                  <span>
                    {name[0].toUpperCase() + name.slice(1)}
                  </span>
                  <strong>{score} / 5</strong>
                </div>

                <div className="score-track">
                  <span style={{ width: `${score * 20}%` }} />
                </div>
              </div>
            ))}
          </div>

          <div className="result-actions">
            <button
              className="button-secondary"
              onClick={() => {
                setResult(null);
                setCurrent(0);
                setAnswers([]);
              }}
            >
              Retake assessment
            </button>

            <button
              className="button-primary"
              onClick={() => {
                window.dispatchEvent(
                  new Event("careerDNAResumeUpdated")
                );
              }}
            >
              Result saved ✓
            </button>
          </div>

          <p className="result-note">
            This is a simple rule-based interest profile, not a validated
            psychometric test.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="assessment-wrap">
      <div className="assessment-heading">
        <div>
          <p className="eyebrow">CAREER DISCOVERY</p>
          <h1>Discover your career DNA</h1>
          <p className="section-description">
            A short assessment to understand your interests and strengths.
          </p>
        </div>

        <div className="question-count">
          <strong>0{current + 1}</strong>
          <span>/ 05</span>
        </div>
      </div>

      <div className="assessment-card">
        <div className="progress-header">
          <span>YOUR PROGRESS</span>
          <strong>
            {Math.round((current + 1) / questions.length * 100)}% COMPLETE
          </strong>
        </div>

        <div className="progress-track">
          <span
            style={{
              width: `${(current + 1) / questions.length * 100}%`
            }}
          />
        </div>

        <div className="step-indicators">
          {questions.map((item, index) => (
            <div
              key={item.category}
              className={`step-item ${
                index < current ? "done" : ""
              } ${index === current ? "current" : ""}`}
            >
              <span>
                {index < current ? "✓" : `0${index + 1}`}
              </span>

              <small>
                {[
                  "Interests",
                  "Activities",
                  "Approach",
                  "Explore",
                  "Strengths"
                ][index]}
              </small>
            </div>
          ))}
        </div>

        <div className="question-content">
          <p className="eyebrow">{question.category}</p>

          <h2>{question.question}</h2>

          <p className="section-description">
            {question.description}
          </p>

          <div className="answer-grid">
            {question.options.map(([label, detail, icon]) => (
              <button
                type="button"
                key={label}
                className={`answer-option ${
                  answers[current] === label ? "selected" : ""
                }`}
                onClick={() => choose(label)}
                aria-pressed={answers[current] === label}
              >
                <span className="answer-icon">{icon}</span>

                <span className="answer-copy">
                  <strong>{label}</strong>
                  <small>{detail}</small>
                </span>

                <span className="answer-radio">
                  {answers[current] === label ? "✓" : ""}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div className="assessment-controls">
          <button
            className="button-secondary"
            disabled={current === 0}
            onClick={() => setCurrent(value => Math.max(0, value - 1))}
          >
            ← Previous
          </button>

          <span className="save-hint">
            Your answers stay in this session.
          </span>

          <button
            className="button-primary"
            disabled={!answers[current]}
            onClick={() => {
              if (current < questions.length - 1) {
                setCurrent(value => value + 1);
              } else {
                finish();
              }
            }}
          >
            {current === questions.length - 1
              ? "View my results"
              : "Continue"} →
          </button>
        </div>
      </div>
    </section>
  );
}

function Dashboard({ resumeData, assessmentData }) {
  const [completed, setCompleted] = useState([]);
  const [name, setName] = useState("");
  const [provider, setProvider] = useState("");
  const [url, setUrl] = useState("");

  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("careerDNACompletedCertificates") || "[]"
      );

      setCompleted(Array.isArray(saved) ? saved : []);
    } catch {
      setCompleted([]);
    }
  }, []);

  const saveCompleted = items => {
    setCompleted(items);

    localStorage.setItem(
      "careerDNACompletedCertificates",
      JSON.stringify(items)
    );
  };

  const addCompleted = event => {
    event.preventDefault();

    if (!name.trim()) return;

    let link = url.trim();

    if (link && !/^https?:\/\//i.test(link)) {
      link = `https://${link}`;
    }

    const newCertificate = {
      id: `custom-${Date.now()}`,
      name: name.trim(),
      provider: provider.trim() || "Not specified",
      url: link
    };

    saveCompleted([...completed, newCertificate]);

    setName("");
    setProvider("");
    setUrl("");
  };

  const removeCertificate = id => {
    saveCompleted(completed.filter(item => item.id !== id));
  };

  const skills = Array.isArray(resumeData?.skills)
    ? resumeData.skills
    : [];

  const gaps = Array.isArray(resumeData?.skill_gap)
    ? resumeData.skill_gap
    : [];

  const roadmap = Array.isArray(resumeData?.learning_roadmap)
    ? resumeData.learning_roadmap
    : [];

  const addSuggested = item => {
    if (!completed.some(certificate => certificate.id === item.id)) {
      saveCompleted([
        ...completed,
        {
          id: item.id,
          name: item.name,
          provider: item.provider,
          url: item.url
        }
      ]);
    }
  };

  return (
    <section className="dashboard-page">
      <p className="eyebrow">CAREER OVERVIEW</p>

      <h1>Your CareerDNA Dashboard</h1>

      <p className="section-description">
        Your profile, learning resources and certification progress in one place.
      </p>

      <div className="dashboard-grid">

        <article className="dashboard-card">
          <p className="card-kicker">PLACEMENT READINESS</p>

          {resumeData ? (
            <>
              <div className="dashboard-score">
                {resumeData.resume_score || 0}
                <span>/100</span>
              </div>

              <p className="muted">
                Score returned by your resume analyzer.
              </p>
            </>
          ) : (
            <p className="muted">
              Analyze your resume to see your readiness information.
            </p>
          )}
        </article>

        <article className="dashboard-card">
          <p className="card-kicker">CAREER DIRECTION</p>

          <h2 className="dashboard-career">
            {resumeData?.career_recommendation ||
              assessmentData?.career ||
              "Complete your resume analysis and career assessment"}
          </h2>

          <p className="muted">
            Use this as a starting point and compare it with your interests.
          </p>
        </article>

        <article className="dashboard-card">
          <p className="card-kicker">SKILLS DETECTED</p>

          <div className="tag-list">
            {skills.length ? (
              skills.map((skill, index) => (
                <span className="tag" key={`${skill}-${index}`}>
                  {skill}
                </span>
              ))
            ) : (
              <p className="muted">
                No skills were returned by the resume analyzer.
              </p>
            )}
          </div>
        </article>

        <article className="dashboard-card">
          <p className="card-kicker">SKILL GAPS</p>

          <div className="tag-list">
            {gaps.length ? (
              gaps.map((skill, index) => (
                <span
                  className="tag tag-warning"
                  key={`${skill}-${index}`}
                >
                  {skill}
                </span>
              ))
            ) : (
              <p className="muted">
                No skill-gap information is available yet.
              </p>
            )}
          </div>
        </article>

        {/* LEARNING ROADMAP */}
        <article className="dashboard-card full-width">
          <div className="section-title-row">
            <div>
              <p className="card-kicker">YOUR NEXT STEPS</p>
              <h2 className="panel-title">Learning roadmap</h2>
            </div>
            <span className="panel-icon">↗</span>
          </div>

          {roadmap.length > 0 ? (
            <div className="roadmap-list">
              {roadmap.map((item, index) => {
                const skill =
                  typeof item === "string" ? item : item.skill;

                const resource = getResource(skill);

                return (
                  <div className="roadmap-item" key={index}>
                    <span className="roadmap-number">
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <div className="roadmap-content">
                      <h3>{skill || "Recommended learning topic"}</h3>

                      {typeof item !== "string" &&
                        item.recommendation && (
                          <p>{item.recommendation}</p>
                        )}

                      <p className="muted">
                        Learn through {resource.provider}
                      </p>

                      <a
                        className="resource-link"
                        href={resource.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Start learning ↗
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted">
              Your learning roadmap will appear when recommendations
              are available from your resume analysis.
            </p>
          )}
        </article>

        {/* CAREER ASSESSMENT */}
        <article className="dashboard-card full-width">
          <p className="card-kicker">CAREERDNA PROFILE</p>
          <h2 className="panel-title">Assessment results</h2>

          {assessmentData ? (
            <>
              <h3 className="dashboard-career">
                {assessmentData.career}
              </h3>

              <div className="score-list">
                {Object.entries(
                  assessmentData.scores || {}
                ).map(([key, value]) => (
                  <div key={key}>
                    <div className="score-label">
                      <span>
                        {key.charAt(0).toUpperCase() + key.slice(1)}
                      </span>
                      <strong>{value} / 5</strong>
                    </div>

                    <div className="score-track">
                      <span
                        style={{
                          width: `${Math.min(value * 20, 100)}%`
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <p className="muted">
              Complete the CareerDNA assessment to view your results.
            </p>
          )}
        </article>

        {/* CERTIFICATE SUGGESTIONS */}
        <article className="dashboard-card full-width">
          <p className="card-kicker">CAREER DEVELOPMENT</p>
          <h2 className="panel-title">Recommended certificates</h2>

          <p className="muted">
            Explore these learning and certification opportunities.
            Check each provider for current fees and eligibility.
          </p>

          <div className="certificate-grid">
            {certificateSuggestions.map(item => {
              const isAdded = completed.some(
                certificate => certificate.id === item.id
              );

              return (
                <div className="certificate-item" key={item.id}>
                  <h3>{item.name}</h3>
                  <p className="muted">{item.provider}</p>
                  <p>{item.description}</p>
                  <small>{item.note}</small>

                  <div className="certificate-actions">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="resource-link"
                    >
                      Visit website ↗
                    </a>

                    <button
                      type="button"
                      className="button-secondary"
                      disabled={isAdded}
                      onClick={() => addSuggested(item)}
                    >
                      {isAdded ? "Added ✓" : "Add to my list"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </article>

        {/* ADD COMPLETED CERTIFICATES */}
        <article className="dashboard-card full-width">
          <p className="card-kicker">YOUR ACHIEVEMENTS</p>
          <h2 className="panel-title">My certificates</h2>

          <p className="muted">
            Add certificates you have already completed.
          </p>

          <form className="certificate-form" onSubmit={addCompleted}>
            <label>
              Certificate name
              <input
                type="text"
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Enter certificate name"
                required
              />
            </label>

            <label>
              Provider
              <input
                type="text"
                value={provider}
                onChange={event => setProvider(event.target.value)}
                placeholder="e.g. Microsoft, Coursera, Cisco"
              />
            </label>

            <label>
              Certificate URL (optional)
              <input
                type="text"
                value={url}
                onChange={event => setUrl(event.target.value)}
                placeholder="https://example.com"
              />
            </label>

            <button type="submit" className="button-primary">
              + Add certificate
            </button>
          </form>

          <div className="my-certificates">
            {completed.length > 0 ? (
              completed.map(certificate => (
                <div
                  className="certificate-row"
                  key={certificate.id}
                >
                  <div>
                    <h3>{certificate.name}</h3>
                    <p className="muted">{certificate.provider}</p>

                    {certificate.url && (
                      <a
                        href={certificate.url}
                        target="_blank"
                        rel="noreferrer"
                        className="resource-link"
                      >
                        View certificate ↗
                      </a>
                    )}
                  </div>

                  <button
                    type="button"
                    className="button-secondary"
                    onClick={() =>
                      saveCompleted(
                        completed.filter(
                          item => item.id !== certificate.id
                        )
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))
            ) : (
              <p className="muted">
                Your completed certificates will appear here.
              </p>
            )}
          </div>
        </article>
      </div>
    </section>
  );
}

export default App;