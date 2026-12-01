"""Validate the policy schema, the unpublished case and the repository documents."""
import hashlib
import json
from pathlib import Path
import unittest

from jsonpointer import resolve_pointer
from jsonschema import Draft202012Validator, FormatChecker

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = json.loads((ROOT / "docs/rule-set.schema.json").read_text())
VALIDATOR = Draft202012Validator(SCHEMA, format_checker=FormatChecker())
RULES = ("case_authorities", "freeze_notice", "unfreeze_notice", "clawback_notice",
         "p2p_identity_check", "min_reserve_bps")
# Only the byte-identical build-week documents may omit the version.
LEGACY = {
    "3ab06defef7ae811a237787e9ae547210cd506257e773b7f9cc09c7384db4ca6",
    "f4f150b34db29c9ae6d17a743245da20e89ff648243acb4ed7b1577322401210",
}


class RuleFiles(unittest.TestCase):
    def test_schema(self):
        Draft202012Validator.check_schema(SCHEMA)

    def test_pending_policy(self):
        rule = dict(value=None, source="bulletin", ref="Publication index", checked="2000-01-01",
                    note="Mock regulator has yet to publish the operating rules.")
        policy = dict(schema_version=2, jurisdiction="XX", name="Mock jurisdiction", checked=rule["checked"],
                      sources={"bulletin": dict(issuer="Mock regulator", title="Index", url="https://example.org/rules")})
        for key in RULES:
            policy[key] = rule.copy()
        VALIDATOR.validate(policy)
        del policy["min_reserve_bps"]["ref"]
        self.assertFalse(VALIDATOR.is_valid(policy))

    def test_repository(self):
        paths = sorted((ROOT / "rules").glob("*.json"))
        self.assertTrue(paths, "no rule sets")
        for path in paths:
            with self.subTest(file=path.name):
                raw = path.read_bytes()
                policy = json.loads(raw)
                VALIDATOR.validate(policy)
                if "schema_version" not in policy:
                    self.assertIn(hashlib.sha256(raw).hexdigest(), LEGACY, "new or edited policies require schema_version 2")
                self.assertEqual(path.stem, policy["jurisdiction"].lower())
                for key in RULES:
                    if key in policy:
                        entry = policy[key]
                        self.assertIn(entry["source"], policy["sources"])
                        for pointer, citation in entry.get("citations", {}).items():
                            resolve_pointer(entry["value"], pointer)
                            self.assertIn(citation["source"], policy["sources"])


if __name__ == "__main__":
    unittest.main()
