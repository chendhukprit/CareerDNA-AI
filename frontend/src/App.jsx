import RoleSummary from "./RoleSummary";

import Workspace from "./Workspace"
import React, { useState } from "react";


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

certificateSuggestions.push(
 ...[["SAP Learning","https://learning.sap.com/","Enterprise software"],["NPTEL","https://nptel.ac.in/","Engineering"],["SWAYAM","https://swayam.gov.in/","Multi-disciplinary"],["AWS Skill Builder","https://skillbuilder.aws/","Cloud computing"]].map(([provider,url,description])=>({id:provider,name:provider+" catalogue",url,provider,description,note:"Check provider for fees, level, duration and credential type."}))
)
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

resources.push(...[
 ["Power BI","Microsoft Learn","https://learn.microsoft.com/en-us/power-bi/fundamentals/desktop-getting-started"],
 ["Git","Pro Git","https://git-scm.com/book/en/v2/Getting-Started-About-Version-Control"],
 ["JavaScript","MDN","https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide"],
 ["PostgreSQL","PostgreSQL","https://www.postgresql.org/docs/current/tutorial.html"],
 ["Pandas","pandas","https://pandas.pydata.org/docs/getting_started/index.html"],
 ["NumPy","NumPy","https://numpy.org/doc/stable/user/absolute_beginners.html"]
].map(([skill,provider,url])=>({name:skill+" guide",provider,url,keys:[skill.toLowerCase()]})))
function getResource(skill) {
  const value = String(skill || "").toLowerCase();

  return (
    resources.find(resource=>resource.keys.includes(value)) || resources.find(resource =>
      resource.keys.some(key => value.includes(key))
    ) || {
      name: `Explore ${skill}`,
      provider: "Microsoft Learn",
      url: "https://learn.microsoft.com/en-us/training/browse/?terms="+encodeURIComponent(skill)
    }
  );
}

function App(){return <Workspace Assessment={Assessment} library={{resources,certificateSuggestions,getResource}}/>}

function Assessment(props) {
 const {save,initial}=props;
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(initial || null);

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

    save({assessment:data});
    setResult(data);
  };

  if (result) {
    return (
      <section className="assessment-wrap">
        <div className="result-card" aria-live="polite">


          <p className="eyebrow">Initial career interest recommendation</p>
          <RoleSummary {...props}/>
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

          </div>

        </div>
      </section>
    );
  }

  return (
    <section className="assessment-wrap">
      <div className="assessment-heading">
        <div>
          <p className="eyebrow">CAREER DISCOVERY</p>
          <h2>Discover your career DNA</h2>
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

        <div className="question-content" aria-live="polite">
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
                <span aria-hidden="true" className="answer-icon">{icon}</span>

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
            Your result saves to your account.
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
              ? "See my recommendation"
              : "Continue"} →
          </button>
        </div>
      </div>
    </section>
  );
}


export default App;
