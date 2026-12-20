import unittest
from unittest.mock import patch

import check


class Routing(unittest.TestCase):
    def test_scope(self):
        apps = "demo/mock-apps/"
        for path, extra in [
            ("README.md", set()),
            ("tests/contracts/world.test.mjs", set()),
            (apps + "node/pizza/a.js", {"pizza", "browser"}),
            (apps + "node/marketplace/a.js", {"marketplace", "browser"}),
            (apps + "dotnet/insurance-claims/a.cs", {"insurance", "insurance-storage", "browser"}),
            (apps + "dotnet/bank/a.cs", {"bank", "bank-storage", "transport", "browser"}),
            ("demo/interop/alternate/a.mjs", {"interop", "independence"}),
            ("tests/e2e/tests/a.ts", {"e2e", "browser"}),
        ]:
            with self.subTest(path=path):
                self.assertEqual(check.select([path]), {"contracts"} | extra)

    def test_fallback(self):
        for paths in ([], ["unknown"], ["tools/workspace.py"], ["integration/Makefile"]):
            self.assertEqual(check.select(paths), check.ALL)
        self.assertIn("native", check.select(["demo/mock-apps/dotnet/bank/tests/Bank.Tests.OfflineStrict/FrozenAppendix.json"]))
        self.assertEqual(check.plan("0" * 40), check.ALL)

    @patch("check.subprocess.check_output")
    def test_rename_keeps_deleted_side(self, git):
        git.side_effect = [b"", b"", b"demo/agent/old\nfile\0README.md\0"]
        self.assertEqual(check.plan("a" * 40), {"contracts", "agent", "browser"})
        self.assertIn("--no-renames", git.call_args.args[0])

    @patch("check.subprocess.check_output")
    def test_missing_base_or_first_workflow_run(self, git):
        from subprocess import CalledProcessError
        error = CalledProcessError(1, "git")
        for responses in ([error], [b"", error]):
            git.side_effect = responses
            self.assertEqual(check.plan("b" * 40), check.ALL)
