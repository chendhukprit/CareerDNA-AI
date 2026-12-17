import io
import zipfile
from unittest.mock import patch

from PIL import Image, ImageDraw, ImageFont
from pypdf import PdfWriter

import app
from testbase import DatabaseTest
from test_pdf import pdf

LINES = [
    "Alex Student",
    "Skills",
    "Python SQL Git",
    "Projects",
    "Built a reporting dashboard to track monthly sales",
    "and reduced manual data entry by 30 percent.",
    "Created automated tests for customer records.",
    "Education",
    "Bachelor of Science in Computer Science",
    "Experience",
    "Worked with a team to document software releases,",
    "review code and deliver reliable database updates.",
]


def image_bytes(fmt):
    image = Image.new("RGB", (1400, 1800), "white")
    draw = ImageDraw.Draw(image)
    font = ImageFont.load_default(size=42)
    for n, line in enumerate(LINES):
        draw.text((80, 80+n*80), line, fill="black", font=font)
    buf = io.BytesIO()
    image.save(buf, fmt, resolution=160)
    return buf.getvalue()


def word_bytes(xml=None):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as doc:
        doc.writestr("word/document.xml", xml or (
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'
            + "".join("<w:p><w:r><w:t>"+line+"</w:t></w:r></w:p>" for line in LINES)
            + "</w:body></w:document>"))
    return buf.getvalue()


class Formats(DatabaseTest):
    def setUp(self):
        super().setUp()
        self.client = app.app.test_client()
        self.headers = {"X-Career": "1"}
        self.enroll(self.client, json=dict(email="reader@example.org",
                         password="synthetic-test-user", name="Test"), headers=self.headers)

    def upload(self, data, ext):
        response = self.client.post("/api/upload-resume", headers=self.headers,
                                    data={"resume": (io.BytesIO(data), "sample."+ext)})
        try:
            return response.status_code, response.json
        finally:
            response.request.close()
            response.request.input_stream.close()
            response.close()

    def analyze(self, data, ext, ocr):
        status, body = self.upload(data, ext)
        self.assertEqual(status, 200, body.get("message"))
        self.assertEqual(body["ocr"], ocr)
        self.assertIn("Python", body["skills"])
        self.assertIn("SQL", body["skills"])
        self.assertIsNotNone(body["ats"])
        return body

    def test_searchable(self):
        self.analyze(pdf(" ".join(LINES).encode()).read(), "pdf", False)

    def test_scanned(self):
        self.analyze(image_bytes("PDF"), "pdf", True)

    def test_mixed(self):
        writer = PdfWriter()
        writer.append(pdf(b"Docker Kubernetes JavaScript and cloud infrastructure automation"))
        writer.append(io.BytesIO(image_bytes("PDF")))
        buf = io.BytesIO()
        writer.write(buf)
        result = self.analyze(buf.getvalue(), "pdf", True)
        self.assertIn("Docker", result["skills"])
        self.assertLess(result["preview"].index("Docker"), result["preview"].index("Python"))

    def test_photos(self):
        for ext in ("jpg", "JPEG", "png"):
            with self.subTest(ext=ext):
                self.analyze(image_bytes("PNG" if ext == "png" else "JPEG"), ext, True)

    def test_word(self):
        self.analyze(word_bytes(), "docx", False)

    def test_invalid(self):
        for data, ext in [(b"bad", "png"), (b"bad", "docx"),
                          (word_bytes("<!DOCTYPE doc><doc/>"), "docx"), (b"abc", "doc")]:
            self.assertIn(self.upload(data, ext)[0], (400, 422))

    def test_request_limit(self):
        status, body = self.upload(b"x" * (6 * 1024**2), "pdf")
        self.assertEqual(status, 413)
        self.assertIn("5 MiB", body["message"])

    def test_busy(self):
        with app.reader_slot, patch("app.subprocess.run") as worker:
            self.assertEqual(self.upload(b"abc", "jpg")[0], 429)
            worker.assert_not_called()
