import json
import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from unittest.mock import patch
from app import app
from test_accounts import H, USER
from testbase import DatabaseTest
import http.client
import mentor


class LocalModelTest(DatabaseTest):
    def setUp(self):
        super().setUp()
        settings = patch.dict(os.environ, AI_PROVIDER="ollama", AI_MODEL="test-model",
                              AI_KEY="", AI_DAILY_LIMIT="100")
        settings.start()
        self.addCleanup(settings.stop)
        self.client = app.test_client()
        response = self.enroll(self.client, json=USER, headers=H)
        self.assertEqual(response.json["provider"], "Ollama")
        self.assertTrue(response.json["ai"])

    def test_transport(self):
        requests = []
        class Receiver(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_POST(self):
                payload = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                requests.append((self.path, self.headers, payload))
                self.send_response(200 if len(requests)==1 else 302)
                self.send_header("Location", "https://example.org")
                self.end_headers()
                self.wfile.write(b'{"message":{"content":"test response"}}')

        original = http.client.HTTPConnection
        with HTTPServer(("127.0.0.1",0), Receiver) as server:
            def connect(host, port, timeout):
                self.assertEqual((host, port), ("127.0.0.1",11434))
                return original(host, server.server_port, timeout=timeout)
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            try:
                with patch("mentor.http.client.HTTPConnection",side_effect=connect), patch("mentor.openai_chat") as cloud:
                    for status in (200,502):
                        result=self.client.post("/api/mentor",json={"prompt":"Career options"},headers=H)
                        self.assertEqual(result.status_code,status)
                        if status==200:
                            self.assertEqual(result.json["answer"],"test response")
                    cloud.assert_not_called()
            finally:
                server.shutdown()
                thread.join()
        self.assertEqual(len(requests),2)
        path,headers,data=requests[0]
        self.assertEqual(path,"/api/chat")
        self.assertNotIn("Authorization",headers)
        self.assertFalse(data["stream"])
        self.assertEqual(data["model"],"test-model")
        self.assertEqual(data["messages"][1]["content"],"Career options")

    def test_provider_change(self):
        with patch("mentor.local_chat") as local:
            res=self.client.post("/api/mentor",json={"provider":"OpenAI","prompt":"hello"},headers=H)
            self.assertEqual(res.status_code,409)
            local.assert_not_called()
        with patch.dict(os.environ,AI_PROVIDER="unknown"):
            self.assertFalse(self.client.get("/api/me").json["ai"])
            self.assertEqual(self.client.post("/api/mentor",json={"prompt":"hello"},headers=H).status_code,503)

    def test_health_requires_login_and_checks_model(self):
        self.assertEqual(app.test_client().get("/api/mentor/health").status_code, 401)
        with patch("mentor.connection") as connect:
            response = connect.return_value.getresponse.return_value
            response.status = 200
            for name, ready in [("different",False),("test-model:latest",True)]:
                response.read.return_value=json.dumps({"models":[{"name":name}]}).encode()
                result = self.client.get("/api/mentor/health")
                self.assertEqual(result.json,dict(ready=ready,provider="Ollama"))
                connect.return_value.request.assert_called_with("GET","/api/tags")
            connect.side_effect = TimeoutError()
            self.assertFalse(self.client.get("/api/mentor/health").json["ready"])

    def test_follow_up_context(self):
        with patch("mentor.local_chat",return_value="response") as local:
            for history,status in [(["single"],400),([{}, "ok"],400),(["x"]*8,400),(["Explain joins","A join links rows."],200)]:
                res=self.client.post("/api/mentor",json=dict(prompt="Example?",history=history),headers=H)
                self.assertEqual(res.status_code,status)
            self.assertEqual([m["role"] for m in local.call_args.args[1]],["system","user","assistant","user"])
            self.assertEqual(local.call_count,1)

    def test_gemini_transport(self):
        settings=dict(AI_PROVIDER="gemini",GEMINI_API_KEY="fixture-secret",GEMINI_MODEL="")
        with patch.dict(os.environ,settings), patch("mentor.gemini_settings",return_value=settings), patch("mentor.http.client.HTTPSConnection") as connect:
            server=connect.return_value
            response=server.getresponse.return_value
            response.status=200
            response.read.return_value=json.dumps({"name":"models/gemini-3.5-flash-lite","supportedGenerationMethods":["generateContent"]}).encode()
            result=self.client.get("/api/mentor/health")
            self.assertTrue(result.json["ready"])
            self.assertNotIn("fixture-secret",result.text)
            data=dict(provider="Gemini",history=["question","answer"],prompt="follow-up")
            response.read.return_value=json.dumps({"candidates":[{"finishReason":"STOP","content":{"parts":[{"thought":True,"text":"hidden"},{"text":"example"}]}}]}).encode()
            result=self.client.post("/api/mentor",json=data,headers=H)
            self.assertEqual(result.json,{"answer":"example"})
            method,path,raw,headers=server.request.call_args.args
            self.assertEqual(method,"POST")
            self.assertNotIn("fixture-secret",path)
            self.assertEqual(headers["x-goog-api-key"],"fixture-secret")
            self.assertEqual([x["role"] for x in json.loads(raw)["contents"]],["user","model","user"])
            response.read.return_value=b'{"candidates":[]}'
            self.assertEqual(self.client.post("/api/mentor",json=data,headers=H).status_code,502)
            for status,expected in [(302,502),(403,502),(429,429)]:
                response.status=status
                result=self.client.post("/api/mentor",json=data,headers=H)
                self.assertEqual(result.status_code,expected)
                self.assertNotIn("fixture-secret",result.text)

    def test_gemini_key_selects_provider_when_provider_setting_is_blank(self):
        settings = dict(AI_PROVIDER="", GEMINI_API_KEY="fixture-secret", GEMINI_MODEL="")
        with patch.dict(os.environ, settings), patch("mentor.gemini_settings", return_value=settings):
            self.assertEqual(mentor.provider(), "Gemini")
            with patch("mentor.gemini_request", return_value={
                "name": "models/gemini-3.5-flash-lite",
                "supportedGenerationMethods": ["generateContent"],
            }):
                result = self.client.get("/api/mentor/health")
                self.assertEqual(result.json["provider"], "Gemini")
                self.assertTrue(result.json["ready"])

    def test_missing_configuration_has_actionable_health_message(self):
        with patch.dict(os.environ, {"AI_PROVIDER": "unknown", "AI_MODEL": ""}):
            result = self.client.get("/api/mentor/health")
            self.assertFalse(result.json["ready"])
            self.assertIn("server configuration", result.json["message"])

    def test_server_environment_works_if_local_env_file_is_unreadable(self):
        with patch.dict(os.environ, {"AI_PROVIDER": "gemini", "GEMINI_API_KEY": "fixture-secret"}):
            with patch("mentor.Path.open", side_effect=PermissionError):
                settings = mentor.gemini_settings()
        self.assertEqual(settings["AI_PROVIDER"], "gemini")
        self.assertEqual(settings["GEMINI_API_KEY"], "fixture-secret")
