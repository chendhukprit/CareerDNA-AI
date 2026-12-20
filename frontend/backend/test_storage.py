"""Focused regression checks for hosted account storage startup."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from psycopg.conninfo import conninfo_to_dict, make_conninfo

import storage


POOLED = (
    "postgresql://student:sample_password@ep-example-123-pooler."
    "ap-southeast-1.aws.neon.tech/career?sslmode=require&channel_binding=require"
)


class HostedStorageTests(unittest.TestCase):
    def test_tls_options_override_neon_url_without_weakening_verification(self):
        with patch.dict(os.environ, {"PGSSLROOTCERT": "/etc/ssl/certs/ca-certificates.crt"}):
            with patch("psycopg.connect") as connect:
                storage.Postgres(POOLED)
        args, kwargs = connect.call_args
        options = conninfo_to_dict(make_conninfo(args[0], **{
            key: kwargs[key] for key in ("sslmode", "sslrootcert")
        }))
        self.assertEqual(options["sslmode"], "verify-full")
        self.assertEqual(options["sslrootcert"], "/etc/ssl/certs/ca-certificates.crt")
        self.assertEqual(options["channel_binding"], "require")

    def test_tls_errors_have_safe_specific_labels(self):
        cases = {
            "weak sslmode require may not be used with sslrootcert=system": "TLS option conflict",
            "root certificate file does not exist": "CA bundle unavailable",
            "server certificate does not match host name": "certificate hostname mismatch",
            "SSL error: certificate verify failed": "CA trust failure",
        }
        for message, expected in cases.items():
            with self.subTest(message=expected):
                self.assertEqual(storage.failure_kind(ValueError(message)), expected)

    def test_schema_uses_direct_neon_host_and_preserves_options(self):
        original = conninfo_to_dict(POOLED)
        schema = conninfo_to_dict(storage.schema_url(POOLED))
        self.assertEqual(schema.pop("host"), "ep-example-123.ap-southeast-1.aws.neon.tech")
        original.pop("host")
        self.assertEqual(schema, original)

    def test_non_neon_host_is_unchanged(self):
        url = "postgresql://student:sample_password@db.example.org/career"
        self.assertEqual(storage.schema_url(url), url)

    def test_setup_uses_direct_host_and_keeps_pooler_for_requests(self):
        seen = []

        class FakePostgres:
            def __init__(self, url):
                seen.append(conninfo_to_dict(url)["host"])

            def __enter__(self):
                return self

            def __exit__(self, *_):
                return False

            def execute(self, *_):
                pass

            def close(self):
                pass

        with tempfile.TemporaryDirectory() as folder:
            app = type("App", (), {"config": {"DATABASE": str(Path(folder) / "test.sqlite")}})()
            with patch.dict(os.environ, {"DATABASE_URL": POOLED}), patch.object(storage, "Postgres", FakePostgres):
                storage.setup_db(app)

        self.assertEqual(seen, ["ep-example-123.ap-southeast-1.aws.neon.tech"])
        self.assertEqual(app.config["ACCOUNT_URL"], POOLED)

    def test_startup_error_reports_phase_without_credentials(self):
        class BrokenPostgres:
            def __init__(self, *_):
                raise ValueError("password authentication failed for sample_password")

        with tempfile.TemporaryDirectory() as folder:
            app = type("App", (), {"config": {"DATABASE": str(Path(folder) / "test.sqlite")}})()
            with patch.dict(os.environ, {"DATABASE_URL": POOLED}), patch.object(storage, "Postgres", BrokenPostgres):
                with self.assertLogs(level="ERROR") as logs, self.assertRaises(RuntimeError) as raised:
                    storage.setup_db(app)

        output = str(raised.exception) + " ".join(logs.output)
        self.assertIn("connection", output)
        self.assertIn("authentication", output)
        self.assertNotIn("sample_password", output)
        self.assertNotIn("ep-example", output)


if __name__ == "__main__":
    unittest.main()
