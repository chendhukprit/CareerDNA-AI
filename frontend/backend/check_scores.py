"""Exercise both production scoring functions with fictional resumes and one fixed vacancy."""
import json
from pathlib import Path
import subprocess
from skills import compatibility, detect_skills

base = """Campus applicant
Education
Bachelor of Science in Computer Science, Example College, 2026
Coursework included algorithms, relational databases, software design and team communication.
Skills
{}
Projects
{}
Collaborated with classmates to prepare a written report and demonstrate our solution
during the final semester review. Presented design decisions to faculty and recorded feedback.
{}"""
contact = "student@example.org\n+1 202 555 0137"
samples = [
    ("Vague", "Basic computing", "Worked on a project with other students.", ""),
    ("Repetition", "Python Python Python Python Python Python", "Helped with reports.\nHelped with reports.", ""),
    ("Coursework", "Python, SQL", "Created a Python library catalog using SQL for course assignments.", ""),
    ("Web", "HTML, CSS, JavaScript, React", "Built a React dashboard with CSS for the university library.", contact),
    ("Analyst", "SQL, Excel", "Analyzed 800 records using SQL and built reports in Excel.",contact),
    ("Intern", "Python, SQL, Git", "Automated 18 reports using Python and SQL.\nReduced manual work by 5 hours per week.",contact),
    ("Operations", "Docker, Git, Linux", "Deployed a Docker service on Linux for a student team.\nTested 20 releases with peers.", ""),
    ("Designer", "Figma", "Designed a mobile prototype in Figma.\nConducted interviews with 12 students to improve navigation.", contact),
    ("Testing", "Java, Testing, Git", "Wrote 90 tests for a Java application using Git.\nReduced missed defects by 25% through reviews.", ""),
    ("Capstone", "Python, SQL, Git, Docker", "Built a Python service with SQL for 500 users.\nDeployed with Docker and Git and reduced latency by 40%.\nDocumented the benchmark method and shared reproducible results with the class for review.",contact),
]
cases = []
for name, skills, project, details in samples:
    text = base.format(skills, project, details)
    found = detect_skills(text)
    ats = compatibility(text, found)
    assert ats == compatibility(text, found)
    assert [row["possible"] for row in ats["rows"]] == [15,10,10,20,15,15,5,5,5]
    assert all(row["points"]==row["possible"] or row["advice"] for row in ats["rows"])
    cases.append(dict(name=name,detected=found,ats=ats))
subprocess.run(["node","--input-type=module","-e", """
import {coverage,jobScore} from './src/application.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
for (const resume of JSON.parse(readFileSync(0,'utf8'))) {
 const {found,missing,terms}=coverage('Required skills: Python, SQL, Git, Docker',{resume});
 const applied=found.filter(x=>resume.ats.applied.includes(x));
 const score=jobScore(resume.ats,terms,found,applied);
 assert.equal(terms.length,4);
 assert.equal(found.length+missing.length,4);
 assert.equal(score,jobScore(resume.ats,terms,found,applied));
 assert.equal(score,Math.round(resume.ats.score*0.4+found.length*11.25+applied.length*3.75));
 console.log(resume.name,resume.ats.score,score,found.join(','));
}
"""],cwd=Path(__file__).resolve().parents[1],input=json.dumps(cases),text=True,check=True)
