import os
import unittest
import tempfile
from pathlib import Path
from unittest.mock import patch
from accounts import setup
from flask import Flask

class DatabaseTest(unittest.TestCase):
    def setUp(self):
        from app import app
        folder=tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        path=str(Path(folder.name)/"test.sqlite")
        with patch.dict(os.environ,DATABASE_PATH=path,DATABASE_URL="",RENDER=""):
            setup(Flask('tests'))
        settings=patch.dict(app.config,DATABASE=path,SECURE=False,ACCOUNT_URL="")
        settings.start()
        self.addCleanup(settings.stop)

    def enroll(self, client, *, json, headers):
        response = client.post("/api/register",json={**json,"confirm":json["password"]},headers=headers)
        self.assertEqual(response.status_code,200)
        return response
