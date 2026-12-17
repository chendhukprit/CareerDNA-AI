import json
import unittest
from pathlib import Path

from skills import detect_skills, VOCABULARY
from live import parse_jobs


class SkillsTests(unittest.TestCase):
    def test_shared_cases(self):
        cases = Path(__file__).resolve().parents[1] / "skill-cases.json"
        for content, expected in json.loads(cases.read_text(encoding="utf-8")):
            with self.subTest(text=content):
                self.assertCountEqual(detect_skills(content), expected)
                row = dict(title="Intern", isListed=True, descriptionPlain=content,
                           jobUrl="https://jobs.ashbyhq.com/test/1", publishedAt="2026-01-01")
                feed = parse_jobs("Test", json.dumps({"jobs":[row]}))
                self.assertCountEqual(list(filter(None, feed[0]["Skills"].split(", "))), expected)

    def test_aliases(self):
        for name, aliases in VOCABULARY.items():
            for term in [name, *aliases]:
                with self.subTest(term=term):
                    self.assertEqual(detect_skills(term), [name])

    def test_context_and_sections(self):
        from skills import evidence, sections
        sample = "I excel at logistics and react to changes.\nGrade C\nSkills: React.js, JS, Python, python, teamwork\nEducation\nBSc\nProjects: Lab dashboard\nCertifications\nExample"
        self.assertCountEqual(detect_skills(sample), ["React","JavaScript","Python","Teamwork"])
        self.assertIn("React.js", evidence(sample)["React"])
        self.assertEqual(sections(sample), {"education":["BSc"],"projects":["Lab dashboard"],"certifications":["Example"]})

    def test_general_estimate(self):
        from skills import compatibility
        self.assertIsNone(compatibility("Python SQL",["SQL"]))
        sample="Education\nDegree\nProjects\nBuilt 3 applications\nSkills\nPython\nabc@example.org\n9876543210\n"+" ".join("topic"+str(i) for i in range(96))
        report=compatibility(sample,["Python"])
        self.assertEqual(report["score"],95)
        sample=sample.replace(" topic45","\ntopic45")
        self.assertEqual(compatibility(sample,["Python"])["score"],100)
        self.assertEqual(compatibility(sample.replace("abc@example.org",""),["Python"])["score"],92)
        self.assertEqual(detect_skills("No experience with Java\nPython, python"),["Python"])

    def test_dates_are_not_impact_or_contact_details(self):
        from skills import compatibility
        text = "Professional Experience\nBuilt in 2024\nStudent ID 1234567890\n" + " ".join("topic"+str(i) for i in range(65))
        rows = {x["label"]:x["points"] for x in compatibility(text,[])["rows"]}
        self.assertEqual(rows["Phone"],0)
        self.assertEqual(rows["Measurable actions"],0)
        self.assertEqual(rows["Experience or projects"],15)
