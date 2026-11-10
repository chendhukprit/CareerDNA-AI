import { useState } from "react"

function Resume() {
  const [file, setFile] = useState(null)

  const handleFileChange = (event) => {
    const selectedFile = event.target.files[0]

    if (selectedFile) {
      setFile(selectedFile)
    }
  }

  return (
    <div>
      <h2>Resume Intelligence</h2>

      <p>
        Upload your resume to create your personalized career profile.
      </p>

      <input
        type="file"
        accept=".pdf,.doc,.docx"
        onChange={handleFileChange}
      />

      {file && (
        <div>
          <h3>Resume Selected</h3>

          <p>
            File: <strong>{file.name}</strong>
          </p>

          <p>
            Your resume is ready for analysis.
          </p>

          <button>
            Analyze Resume
          </button>
        </div>
      )}
    </div>
  )
}

export default Resume