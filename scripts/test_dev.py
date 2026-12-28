import contextlib
import importlib.util
import io
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("dev", Path(__file__).with_name("dev.py"))
dev = importlib.util.module_from_spec(spec)
spec.loader.exec_module(dev)

class DevTests(unittest.TestCase):
    def test_registry(self):
        projects = dev.registry()
        self.assertIn("tynas", projects)
        self.assertIn("honeyguard", projects)
        for name, project in projects.items():
            self.assertTrue(name.isalnum())
            for run in project["quick"] + project["full"]:
                self.assertIn(run, project["suites"])
            for command in project["suites"].values():
                self.assertIsInstance(command, list)
                self.assertTrue(command and all(isinstance(x, str) for x in command))

    def test_bounded_discovery_and_assets(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(dev, "ROOT", Path(tmp)):
            base = Path(tmp) / "sample"
            (base / "assets").mkdir(parents=True)
            (base / "data").mkdir()
            (base / "node_modules").mkdir()
            (base / "index.html").write_text("hi")
            (base / "app.js").write_text("code")
            (base / "data" / "large.json").write_text("[]")
            (base / "node_modules" / "hidden.js").write_text("")
            (base / "assets" / "image.webp").write_bytes(b"test")
            (base / "assets" / "voice.mp3").write_bytes(b"audio")
            (base / "assets" / "outside.jpg").symlink_to(Path(tmp) / "missing")
            project = {"entry": "index.html", "key_files": ["app.js"], "suites": {}}
            result = dev.inspect_project("sample", project, 1)
            self.assertEqual(result["source_file_count"], 2)
            self.assertTrue(result["truncated"])
            self.assertTrue(result["entry_present"])
            found = dev.assets("sample", "image", 1)
            self.assertEqual(found["total"], 1)
            self.assertEqual(found["items"][0]["bytes"], 4)

    def test_dispatcher_preserves_failure(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(dev, "ROOT", Path(tmp)):
            (Path(tmp) / "sample").mkdir()
            with contextlib.redirect_stdout(io.StringIO()) as out:
                status = dev.run_suite("sample", "bad", [sys.executable, "-c", "print('diagnostic'); raise SystemExit(7)"], False)
            self.assertEqual(status, 7)
            self.assertIn("diagnostic", out.getvalue())
            self.assertIn("FAIL", out.getvalue())

    def test_unregistered_is_not_pass(self):
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(dev.main(["test", "moyu"]), 2)

    def test_changed_rename(self):
        payload = b" M honeyguard/main.mjs\0R  odyssey/new.js\0starwood/old.js\0?? README.md\0"
        with patch.object(dev.subprocess, "run", return_value=subprocess.CompletedProcess([], 0, payload, b"")):
            result = dev.changed()
        self.assertEqual(result["count"], 3)
        self.assertEqual(result["files"][1]["from"], "starwood/old.js")
        self.assertEqual(result["projects"], ["honeyguard", "odyssey", "shared", "starwood"])

if __name__ == "__main__":
    unittest.main()
