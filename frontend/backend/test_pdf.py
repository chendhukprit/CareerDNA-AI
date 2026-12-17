import io
import subprocess
from unittest.mock import patch
from pypdf import PdfWriter
from pypdf.generic import NameObject, DecodedStreamObject, DictionaryObject
from app import app

def pdf(content=b'Python SQL Projects Education'):
    writer=PdfWriter()
    page=writer.add_blank_page(400,400)
    font=DictionaryObject({NameObject('/Type'):NameObject('/Font'),NameObject('/Subtype'):NameObject('/Type1'),NameObject('/BaseFont'):NameObject('/Helvetica')})
    page[NameObject('/Resources')]=DictionaryObject({NameObject('/Font'):DictionaryObject({NameObject('/F1'):font})})
    stream=DecodedStreamObject()
    stream.set_data(b'BT /F1 12 Tf (' + content + b') Tj ET')
    page[NameObject('/Contents')]=stream
    buf=io.BytesIO()
    writer.write(buf)
    buf.seek(0)
    return buf

from testbase import DatabaseTest
class Extraction(DatabaseTest):
    headers = {"X-Career": "1"}

    def setUp(self):
        super().setUp()
        self.client=app.test_client()
        self.client.post("/api/register",json=dict(email="pdf@example.org",password="a-long-test-pass",name="Test"),headers=self.headers)

    def upload(self, stream):
        return self.client.post("/api/upload-resume",data={"resume":(stream,"sample.pdf")},headers=self.headers)

    def test_pdf(self):
        response = self.upload(pdf())
        self.assertIn("Python",response.json["skills"])
        self.assertEqual(response.json["career_recommendation"],"Python / Software Developer")

    def test_keyword_review(self):
        response = self.upload(pdf(b"TypeScript Node.js K8s Next.js C#"))
        analysis = response.json
        self.assertCountEqual(analysis["skills"],["TypeScript","Node.js","Next.js","Kubernetes","C#"])
        self.assertEqual(analysis["resume_score"],25)
        data = self.client.get("/api/me").json
        data["state"]["resume"] = analysis
        for excluded, status in [(["Java"],400),(["Node.js"],200)]:
            analysis["excluded"]=excluded
            saved=self.client.put("/api/me",json=data,headers=self.headers)
            self.assertEqual(saved.status_code,status)
        snapshot=self.client.get("/api/me").json["state"]["resume"]
        self.assertEqual(snapshot["excluded"],["Node.js"])
        self.assertEqual(snapshot["resume_score"],25)
        self.assertTrue(analysis["preview"])
        for field in ("text","preview","evidence","sections"):
            self.assertNotIn(field,snapshot)

    def test_size_boundary(self):
        limit = 5 * 1024**2
        data = pdf().getvalue()
        padding = b"%" + b"x" * (limit - len(data) - 2) + b"\n"
        padded = data.replace(b"startxref", padding + b"startxref")
        self.assertEqual(len(padded), limit)
        for content, expected in ((padded + b" ", 413), (padded, 200)):
            response = self.upload(io.BytesIO(content))
            response.request.close()
            response.request.input_stream.close()
            self.assertEqual(response.status_code, expected, response.json)

    def test_worker_errors(self):
        with patch("app.subprocess.run", side_effect=subprocess.TimeoutExpired("worker", 10)):
            response = self.upload(pdf())
            self.assertEqual(response.status_code, 422)
            self.assertIn("too long", response.json["message"])
        with patch("app.subprocess.run", side_effect=OSError("internal path")):
            response = self.upload(pdf())
            self.assertEqual(response.status_code, 503)
            self.assertNotIn("internal path", response.json["message"])
        self.assertEqual(self.upload(pdf(b"A" * 200001)).status_code, 422)

    def test_empty_encrypted_and_long_documents(self):
        for pages,protected,status in [(1,False,422),(1,True,400),(16,False,400)]:
            with self.subTest(pages=pages,protected=protected):
                writer=PdfWriter()
                for _ in range(pages):
                    writer.add_blank_page(400,400)
                if protected:
                    writer.encrypt("temporary-test-pass")
                buf=io.BytesIO()
                writer.write(buf)
                buf.seek(0)
                self.assertEqual(self.upload(buf).status_code,status)
