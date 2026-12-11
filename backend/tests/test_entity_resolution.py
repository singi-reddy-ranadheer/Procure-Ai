import unittest

from backend.app.entity_resolution import (
    DeterministicVerificationAdapter,
    EntityStatus,
    IdentifierEvidence,
    IdentifierKind,
    VerificationStatus,
    normalize_identifier,
    resolve_entities,
)


def evidence(kind, value, document="doc.pdf", page=1):
    return IdentifierEvidence(kind, value, "", document, page)


class EntityResolutionTests(unittest.TestCase):
    def test_exact_match(self):
        result = resolve_entities([
            evidence("PAN", "ABCDE1234F"), evidence("GSTIN", "07ABCDE1234F1Z5"),
            evidence("UDYAM", "UDYAM-DL-01-0000001"), evidence("BIDDER_NAME", "Meridian Industrial Systems Pvt Ltd"),
        ])
        self.assertEqual(result.status, EntityStatus.MATCH)
        self.assertTrue(all(item.status is EntityStatus.MATCH for item in result.comparisons))

    def test_formatting_differences_match(self):
        self.assertEqual(normalize_identifier("GSTIN", "07 ABCDE 1234F 1Z5"), "07ABCDE1234F1Z5")
        result = resolve_entities([evidence("PAN", "ABCDE 1234 F"), evidence("PAN", "ABCDE1234F", "second.pdf")])
        pan = next(item for item in result.comparisons if item.kind == "PAN")
        self.assertEqual(pan.status, EntityStatus.MATCH)

    def test_name_variation_is_explainable(self):
        result = resolve_entities([evidence("BIDDER_NAME", "Meridian Industrial Systems Pvt Ltd"), evidence("BIDDER_NAME", "Meridian Industrial Systems Private Limited", "incorporation.pdf")])
        name = next(item for item in result.comparisons if item.kind == "BIDDER_NAME")
        self.assertEqual(name.status, EntityStatus.MATCH)

    def test_conflicting_gst_pan_is_critical_and_has_evidence(self):
        result = resolve_entities([evidence("PAN", "ABCDE1234F", "pan.pdf", 2), evidence("GSTIN", "07ZZZZZ9999Z1Z5", "gst.pdf", 4)])
        self.assertEqual(result.status, EntityStatus.CRITICAL_INCONSISTENCY)
        link = next(item for item in result.comparisons if item.kind == "PAN_GSTIN_LINK")
        self.assertEqual({item.source_document for item in link.evidence}, {"pan.pdf", "gst.pdf"})

    def test_missing_and_uncertain_similarity_are_review(self):
        missing = resolve_entities([evidence("BIDDER_NAME", "Meridian Systems")])
        self.assertEqual(missing.status, EntityStatus.REVIEW)
        uncertain = resolve_entities([evidence("BIDDER_NAME", "Meridian Systems"), evidence("BIDDER_NAME", "Meridian Industrial Systems", "other.pdf")])
        name = next(item for item in uncertain.comparisons if item.kind == "BIDDER_NAME")
        self.assertEqual(name.status, EntityStatus.REVIEW)

    def test_verification_adapter_is_simulated_and_labeled(self):
        result = DeterministicVerificationAdapter(VerificationStatus.TIMEOUT).verify(evidence("PAN", "ABCDE1234F"))
        self.assertEqual(result.status, VerificationStatus.TIMEOUT)
        self.assertEqual(result.source, "SIMULATED_GOVERNMENT_PORTAL")


if __name__ == "__main__":
    unittest.main()
