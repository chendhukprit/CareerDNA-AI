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
        with patch.dict(os.environ,DATABASE_PATH=path):
            setup(Flask('tests'))
        settings=patch.dict(app.config,DATABASE=path,SECURE=False)
        settings.start()
        self.addCleanup(settings.stop)
