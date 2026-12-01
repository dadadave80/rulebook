"""Validate the policy schema, the unpublished case and the repository documents."""
import hashlib
import json
from pathlib import Path
import unittest

from jsonpointer import JsonPointerException, resolve_pointer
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


def validate_citations(policy):
    for name in RULES:
        if name not in policy:  # Legacy files predate per-action notices.
            continue
        rule = policy[name]
        if rule["source"] not in policy["sources"]:
            raise ValueError(f"{name} cites an unknown source: {rule['source']}")
        for pointer, citation in rule.get("citations", {}).items():
            resolve_pointer(rule["value"], pointer)
            if citation["source"] not in policy["sources"]:
                raise ValueError(f"{name}{pointer} cites an unknown source: {citation['source']}")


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
                digest = hashlib.sha256(raw).hexdigest()
                snapshot = ROOT / "rules" / "archive" / (digest + ".json")
                self.assertEqual(raw, snapshot.read_bytes(), "current policy must have an immutable snapshot")
                self.assertEqual(path.stem, policy["jurisdiction"].lower())
                validate_citations(policy)

    def test_published_policy_requires_full_citations(self):
        for path in sorted((ROOT / "rules").glob("*.json")):
            policy = json.loads(path.read_text())
            for name in RULES:
                envelope = policy[name]
                for field in ("source", "ref", "checked"):
                    with self.subTest(file=path.name, rule=name, missing=field):
                        partial = {key: value for key, value in envelope.items() if key != field}
                        self.assertFalse(VALIDATOR.is_valid({**policy, name: partial}))
                for pointer, citation in envelope.get("citations", {}).items():
                    for field in ("source", "ref", "checked"):
                        with self.subTest(file=path.name, rule=name, pointer=pointer, missing=field):
                            incomplete = {key: value for key, value in citation.items() if key != field}
                            overrides = {**envelope["citations"], pointer: incomplete}
                            self.assertFalse(VALIDATOR.is_valid({**policy, name: {**envelope, "citations": overrides}}))

    def test_citation_must_resolve(self):
        rule = {"source": "bulletin", "value": ["mock"]}
        policy = {"sources": {"bulletin": {}}, "p2p_identity_check": rule}
        rule["citations"] = {"/0": {"source": "missing"}}
        with self.assertRaises(ValueError):
            validate_citations(policy)
        rule["citations"] = {"/1": {"source": "bulletin"}}
        with self.assertRaises(JsonPointerException):
            validate_citations(policy)

    def test_archived_policies_match_their_digest(self):
        archive = ROOT / "rules" / "archive"
        paths = sorted(archive.glob("*.json"))
        self.assertTrue(LEGACY.issubset({path.stem for path in paths}), "missing build-week policy")
        for path in paths:
            with self.subTest(file=path.name):
                raw = path.read_bytes()
                self.assertEqual(path.stem, hashlib.sha256(raw).hexdigest())
                policy = json.loads(raw)
                VALIDATOR.validate(policy)
                validate_citations(policy)
                if "schema_version" not in policy:
                    self.assertIn(path.stem, LEGACY)


if __name__ == "__main__":
    unittest.main()
