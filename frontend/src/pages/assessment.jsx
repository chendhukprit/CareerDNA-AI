import React, { useState } from "react";

const questions = [
  {
    question: "Which type of work do you enjoy most?",
    options: [
      { text: "Building software", type: "technical" },
      { text: "Analyzing data", type: "analytical" },
      { text: "Designing interfaces", type: "creative" },
      { text: "Managing people/projects", type: "communication" },
    ],
  },
  {
    question: "Which activity interests you more?",
    options: [
      { text: "Solving coding problems", type: "technical" },
      { text: "Finding patterns in data", type: "analytical" },
      { text: "Creating attractive designs", type: "creative" },
      { text: "Communicating with people", type: "communication" },
    ],
  },
  {
    question: "How do you usually solve a difficult problem?",
    options: [
      { text: "Break it into logical steps", type: "technical" },
      { text: "Study the available information", type: "analytical" },
      { text: "Try creative approaches", type: "creative" },
      { text: "Discuss it with others", type: "communication" },
    ],
  },
  {
    question: "Which area would you like to learn more about?",
    options: [
      { text: "Artificial Intelligence", type: "technical" },
      { text: "Data Science", type: "analytical" },
      { text: "UI/UX Design", type: "creative" },
      { text: "Business & Management", type: "communication" },
    ],
  },
  {
    question: "What is your strongest quality?",
    options: [
      { text: "Logical thinking", type: "technical" },
      { text: "Analytical thinking", type: "analytical" },
      { text: "Creativity", type: "creative" },
      { text: "Communication", type: "communication" },
    ],
  },
];

function Assessment() {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);

  const selectAnswer = (option) => {
    const updatedAnswers = [...answers];
    updatedAnswers[currentQuestion] = option;
    setAnswers(updatedAnswers);
  };

  const finishAssessment = () => {
    const scores = {
      technical: 0,
      analytical: 0,
      creative: 0,
      communication: 0,
    };

    answers.forEach((answer) => {
      if (answer) {
        scores[answer.type]++;
      }
    });

    const strongestType = Object.keys(scores).reduce((a, b) =>
      scores[a] > scores[b] ? a : b
    );

    const careerMap = {
      technical: "AI / Software Developer",
      analytical: "Data Scientist / Data Analyst",
      creative: "UI/UX Designer",
      communication: "Business / Project Management",
    };

    setResult({
      scores,
      career: careerMap[strongestType],
    });
  };

  const nextQuestion = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    } else {
      finishAssessment();
    }
  };

  if (result) {
    return (
      <div style={styles.container}>
        <div style={styles.card}>
          <h1>CareerDNA Result</h1>

          <p style={styles.resultText}>
            Based on your answers, your recommended career is:
          </p>

          <div style={styles.career}>
            {result.career}
          </div>

          <h2>Your CareerDNA Profile</h2>

          <p>Technical: {result.scores.technical} / 5</p>
          <p>Analytical: {result.scores.analytical} / 5</p>
          <p>Creative: {result.scores.creative} / 5</p>
          <p>Communication: {result.scores.communication} / 5</p>

          <button
            style={styles.next}
            onClick={() => {
              setCurrentQuestion(0);
              setAnswers([]);
              setResult(null);
            }}
          >
            Retake Assessment
          </button>
        </div>
      </div>
    );
  }

  const question = questions[currentQuestion];

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1>CareerDNA Assessment</h1>

        <p style={styles.progress}>
          Question {currentQuestion + 1} of {questions.length}
        </p>

        <h2>{question.question}</h2>

        <div>
          {question.options.map((option, index) => (
            <button
              key={index}
              onClick={() => selectAnswer(option)}
              style={{
                ...styles.option,
                background:
                  answers[currentQuestion]?.text === option.text
                    ? "#2563eb" : "#fff",
                color: answers[currentQuestion]?.text === option.text ? "#fff" : "#172542"
              }}
            >{option.text}</button>
          ))}
        </div>
        <button style={styles.next} disabled={!answers[currentQuestion]} onClick={nextQuestion}>Continue</button>
      </div>
    </div>
  )
}
const styles = {
 container:{padding:20},card:{maxWidth:720,margin:"auto"},progress:{fontWeight:600},
 option:{display:"block",padding:14,marginBottom:8},next:{padding:14},career:{fontWeight:700},resultText:{fontSize:16}
}
export default Assessment
