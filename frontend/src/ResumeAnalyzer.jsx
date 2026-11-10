import React, { useState } from "react";

function ResumeAnalyzer() {
  const [file, setFile] = useState(null);
  const [result, setResult] = useState(null);
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0];

    setFile(selectedFile || null);
    setResult(null);
  };

  const analyzeResume = async () => {
    if (!file) {
      alert("Please select a resume first.");
      return;
    }

    const formData = new FormData();
    formData.append("resume", file);

    setUploading(true);
    setResult(null);

    try {
      const response = await fetch(
        "http://127.0.0.1:5000/api/upload-resume",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok || data.status !== "success") {
        alert(data.message || "Resume analysis failed.");
        setUploading(false);
        return;
      }

      const finalResult = {
        ...data,

        skills: Array.isArray(data.skills)
          ? data.skills
          : [],

        skill_gap: Array.isArray(data.skill_gap)
          ? data.skill_gap
          : [],

        learning_roadmap: Array.isArray(
          data.learning_roadmap
        )
          ? data.learning_roadmap
          : [],
      };

      setResult(finalResult);

      localStorage.setItem(
        "careerDNAResume",
        JSON.stringify(finalResult)
      );

      window.dispatchEvent(
        new Event("careerDNAResumeUpdated")
      );
    } catch (error) {
      console.error("Resume analysis error:", error);

      alert(
        "Cannot connect to backend. Make sure Flask is running."
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div style={styles.card}>

        <h1 style={styles.title}>
          CareerDNA AI
        </h1>

        <h2 style={styles.subtitle}>
          Resume Analyzer
        </h2>

        <p style={styles.description}>
          Upload your resume to analyze your skills,
          career readiness, skill gaps and personalized
          learning roadmap.
        </p>

        {/* FILE UPLOAD */}

        <input
          type="file"
          accept=".pdf"
          onChange={handleFileChange}
          style={styles.fileInput}
        />

        {file && (
          <div style={styles.fileBox}>

            <p>
              <strong>Selected Resume:</strong>{" "}
              {file.name}
            </p>

            <button
              style={{
                ...styles.button,
                opacity: uploading ? 0.7 : 1,
              }}
              onClick={analyzeResume}
              disabled={uploading}
            >
              {uploading
                ? "Analyzing Resume..."
                : "Analyze Resume"}
            </button>

          </div>
        )}

        {/* RESULT */}

        {result && (
          <div style={styles.resultBox}>

            <h2 style={styles.resultTitle}>
              Resume Analysis Result
            </h2>

            <p>
              <strong>Resume:</strong>{" "}
              {result.filename || file?.name}
            </p>

            {/* PLACEMENT SCORE */}

            <h3>
              Placement Readiness Score
            </h3>

            <div style={styles.score}>
              {result.resume_score || 0} / 100
            </div>

            {/* CAREER */}

            <h3>
              Recommended Career
            </h3>

            <div style={styles.career}>
              {result.career_recommendation ||
                "Software Developer"}
            </div>

            {/* SKILLS */}

            <h3>
              Skills Detected
            </h3>

            {result.skills.length > 0 ? (
              <div>
                {result.skills.map(
                  (skill, index) => (
                    <span
                      key={index}
                      style={styles.skill}
                    >
                      {skill}
                    </span>
                  )
                )}
              </div>
            ) : (
              <p>
                No skills detected.
              </p>
            )}

            {/* SKILL GAP */}

            <h3>
              Skill Gap
            </h3>

            {result.skill_gap.length > 0 ? (
              <div>
                {result.skill_gap.map(
                  (skill, index) => (
                    <span
                      key={index}
                      style={styles.gap}
                    >
                      {skill}
                    </span>
                  )
                )}
              </div>
            ) : (
              <p>
                No major skill gaps detected.
              </p>
            )}

            {/* LEARNING ROADMAP */}

            <h3>
              Personalized Learning Roadmap
            </h3>

            {result.learning_roadmap.length > 0 ? (
              <div>
                {result.learning_roadmap.map(
                  (item, index) => (
                    <div
                      key={index}
                      style={styles.roadmap}
                    >
                      <div style={styles.roadmapTitle}>
                        {index + 1}.{" "}
                        {typeof item === "string"
                          ? item
                          : item?.skill ||
                            "Recommended Skill"}
                      </div>

                      {typeof item !== "string" &&
                        item?.recommendation && (
                          <p style={styles.roadmapText}>
                            {item.recommendation}
                          </p>
                        )}
                    </div>
                  )
                )}
              </div>
            ) : (
              <div style={styles.noRoadmap}>
                <p>
                  Learning roadmap will be generated
                  from your identified skill gaps.
                </p>
              </div>
            )}

            {/* SUCCESS */}

            <div style={styles.success}>
              ✓ Resume analyzed successfully.
            </div>

          </div>
        )}

      </div>
    </div>
  );
}

/* =========================
   STYLES
========================= */

const styles = {
  container: {
    minHeight: "100vh",
    background: "#f5f7fb",
    padding: "40px 20px",
    fontFamily: "Arial, sans-serif",
  },

  card: {
    maxWidth: "800px",
    margin: "0 auto",
    background: "white",
    padding: "40px",
    borderRadius: "16px",
    boxShadow:
      "0 4px 20px rgba(0,0,0,0.1)",
    textAlign: "center",
  },

  title: {
    marginBottom: "5px",
    fontSize: "42px",
  },

  subtitle: {
    marginTop: "5px",
    fontSize: "28px",
  },

  description: {
    color: "#555",
    lineHeight: "1.6",
  },

  fileInput: {
    marginTop: "20px",
  },

  fileBox: {
    marginTop: "25px",
  },

  button: {
    padding: "13px 28px",
    background: "#2196f3",
    color: "white",
    border: "none",
    borderRadius: "7px",
    cursor: "pointer",
    fontSize: "16px",
  },

  resultBox: {
    marginTop: "35px",
    padding: "30px",
    border: "1px solid #ddd",
    borderRadius: "12px",
    background: "#f8fafc",
    textAlign: "left",
  },

  resultTitle: {
    textAlign: "center",
  },

  score: {
    fontSize: "44px",
    fontWeight: "bold",
    textAlign: "center",
    margin: "20px 0",
    color: "#2563eb",
  },

  skill: {
    display: "inline-block",
    padding: "8px 13px",
    margin: "5px",
    background: "#e3f2fd",
    borderRadius: "20px",
  },

  gap: {
    display: "inline-block",
    padding: "8px 13px",
    margin: "5px",
    background: "#ffebee",
    color: "#c62828",
    borderRadius: "20px",
  },

  career: {
    padding: "16px",
    background: "#e8f5e9",
    color: "#1b5e20",
    borderRadius: "8px",
    fontSize: "20px",
    fontWeight: "bold",
    textAlign: "center",
  },

  roadmap: {
    padding: "16px",
    margin: "10px 0",
    background: "#f1f8e9",
    borderLeft: "5px solid #4caf50",
    borderRadius: "8px",
  },

  roadmapTitle: {
    fontSize: "17px",
    fontWeight: "bold",
  },

  roadmapText: {
    marginBottom: "0",
    color: "#555",
    lineHeight: "1.5",
  },

  noRoadmap: {
    padding: "15px",
    background: "#fff8e1",
    borderRadius: "8px",
  },

  success: {
    marginTop: "25px",
    padding: "12px",
    background: "#e8f5e9",
    color: "#2e7d32",
    borderRadius: "8px",
    textAlign: "center",
    fontWeight: "bold",
  },
};

export default ResumeAnalyzer;