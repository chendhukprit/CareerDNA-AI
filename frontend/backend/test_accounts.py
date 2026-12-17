import unittest
import io
from unittest.mock import patch
from pathlib import Path
import os
import tempfile
from app import app
from test_pdf import pdf
import sources

H={'X-Career':'1'}
USER=dict(name='Student',password='my-test-password',email='a@example.org')


from testbase import DatabaseTest
class AccountTests(DatabaseTest):
    def setUp(self):
        super().setUp()
        self.a=app.test_client()
        self.b=app.test_client()
        self.assertEqual(self.enroll(self.a,json=USER,headers=H).status_code,200)

    def test_auth(self):
        self.assertEqual(self.b.get('/api/me').status_code,401)
        self.assertEqual(self.a.post('/api/logout').status_code,403)
        self.assertEqual(self.a.post('/api/logout',headers=H).status_code,200)
        self.assertEqual(self.a.get('/api/me').status_code,401)
        for password,status in [('bad',400),('a wrong password',401),(USER['password'],200)]:
            r=self.a.post('/api/login',headers=H,json={**USER,'password':password})
            self.assertEqual(r.status_code,status)
        self.assertIn('HttpOnly',r.headers['Set-Cookie'])
        self.assertEqual(self.a.delete('/api/me',headers=H,json=USER).status_code,200)
        self.assertEqual(self.a.get('/api/me').status_code,401)

    def test_isolation(self):
        self.enroll(self.b,headers=H,json={**USER,'email':'b@example.org'})
        data=self.a.get('/api/me').json
        data['state']['applications']=[{'Title':'private'}]
        for client,status in [(self.a,200),(self.a,409),(self.b,409)]:
            self.assertEqual(client.put('/api/me',json=data,headers=H).status_code,status)
        self.assertNotIn('applications',self.b.get('/api/me').json['state'])

    def test_invalid_state_does_not_replace_saved_data(self):
        before = self.a.get("/api/me").json
        for invalid in [
            {"profile": {"Name": "Test", "Skills": {}}},
            {"applications": [{"Title":"Test", "Link":"javascript:void(0)"}]},
            {"completed": [None]},
            {"history": [42]},
            {"extra": {"Data Analyst": "SQL"}},
            {"resume": {"skills": [None]}},
            {"assessment": {"career":"Test", "scores":{"technical":5}}},
        ]:
            with self.subTest(invalid=invalid):
                changed = {**before, "state": {**before["state"], **invalid}}
                self.assertEqual(self.a.put("/api/me",json=changed,headers=H).status_code,400)
                self.assertEqual(self.a.get("/api/me").json,before)

    def test_uploads(self):
        for name,buf,status in [('file.txt',pdf(),400),('bad.pdf',io.BytesIO(b'bad'),400),
                                ('large.pdf',io.BytesIO(b'a'*5300000),413)]:
            r=self.a.post('/api/upload-resume',headers=H,data={'resume':(buf,name)})
            r.request.close()
            r.request.input_stream.close()
            self.assertEqual(r.status_code,status)

    def test_provider(self):
        with patch.dict(os.environ,AI_PROVIDER='openai',AI_KEY=''):
            self.assertEqual(self.a.post('/api/mentor',headers=H,json={'prompt':'help'}).status_code,503)
        with patch.dict(os.environ,AI_PROVIDER='openai',AI_KEY='test',AI_MODEL='test'),patch('urllib.request.urlopen',side_effect=TimeoutError):
            self.assertEqual(self.a.post('/api/mentor',headers=H,json={'prompt':'help'}).status_code,502)
            self.assertEqual(self.a.post('/api/mentor',headers=H,json={'prompt':''}).status_code,400)
        with patch.dict(os.environ,AI_PROVIDER='openai',AI_KEY='test',AI_MODEL='test'),patch('urllib.request.urlopen',return_value=io.BytesIO(b'{"choices":[{"message":{"content":"unit test"}}]}')):
            self.assertEqual(self.a.post('/api/mentor',headers=H,json={'prompt':'help'}).json['answer'],'unit test')

    def test_feed(self):
        import json
        with tempfile.TemporaryDirectory() as folder:
            path=Path(folder)/'feed.json'
            row=dict(Type='Jobs',Title='Test',Link='https://example.org',Source='Test')
            path.write_text(json.dumps([row,row]))
            with patch.dict(os.environ,CAREER_FEED=str(path)),patch.object(sources,'_refresh',0),patch.object(sources,'_cache',{}):
                self.assertEqual(len(self.a.get('/api/sources').json['items']),1)
                path.write_text('bad')
                sources._refresh=0
                self.assertIn('unavailable',self.a.get('/api/sources').json['status'])

