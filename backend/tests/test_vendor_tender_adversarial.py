import unittest

from backend.app.vendor_tender import (
    TenderRequirementExtractor,
    conflicting_requirement_ids,
    evidence_matches,
    evaluate_vendor_requirement,
)


def evidence(evidence_id="e1", lifecycle="VALID", field="annual_turnover", value=None, document_type="AUDITED_FINANCIAL"):
    return {
        "id": evidence_id, "filename": f"{evidence_id}.pdf", "sha256": evidence_id * 64,
        "current_version_id": f"v-{evidence_id}", "lifecycle_status": lifecycle, "document_type": document_type,
        "current_version": {"extractions": [{"field": field, "raw_value": value or "₹1 Cr", "normalized_value": value or {"amount": "10000000", "currency": "INR"}, "confidence": 0.99, "source_document": f"{evidence_id}.pdf", "page": 2, "bbox": [1, 2, 3, 4]}]},
    }


class VendorTenderAdversarialTests(unittest.TestCase):
    def test_unsafe_gemini_rule_operator_becomes_review_and_never_decision(self):
        extractor = TenderRequirementExtractor(object(), object())
        parsed = extractor._parse({"requirements": [{
            "requirement_id": "R1", "category": "FINANCIAL", "clause_ref": "4.1", "text": "Ambiguous turnover wording",
            "normalized_value": "1 Cr", "mandatory": True, "expected_evidence_type": "AUDITED_FINANCIAL",
            "rule": {"field": "annual_turnover", "operator": "PASS", "expected": "1 Cr"}, "confidence": 0.99,
            "source_document": "tender.pdf", "page": 4, "bbox": [0, 0, 0, 0],
        }]}, "tender.pdf", [(612, 792)])
        self.assertIsNone(parsed[0].rule)
        self.assertEqual(parsed[0].extraction_status, "REVIEW")
        result = evaluate_vendor_requirement({"id": "R1", "mandatory": True, "confidence": 0.5, "extraction_status": "REVIEW", "normalized_value": "1 Cr", "rule": None, "category": "FINANCIAL", "expected_evidence_type": "AUDITED_FINANCIAL", "text": "Ambiguous"}, [({"category": "FINANCIAL", "name": "turnover"}, evidence())])
        self.assertEqual(result["status"], "REVIEW")
        self.assertNotIn("PASS", result["vendor_value"] or {})
        missing_low_confidence = evaluate_vendor_requirement({"id": "R2", "mandatory": True, "confidence": 0.2, "extraction_status": "REVIEW", "normalized_value": "1 Cr", "rule": None, "category": "FINANCIAL", "expected_evidence_type": "AUDITED_FINANCIAL", "text": "Ambiguous"}, [])
        self.assertEqual(missing_low_confidence["status"], "REVIEW")

    def test_conflicting_clauses_are_flagged_but_multiple_compatible_thresholds_are_not(self):
        conflicting = conflicting_requirement_ids([
            {"id": "r1", "clause_ref": "4.1", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}},
            {"id": "r2", "clause_ref": "7.2", "rule": {"field": "annual_turnover", "operator": "<=", "expected": "50 Lakh"}},
        ])
        self.assertEqual(set(conflicting), {"r1", "r2"})
        compatible = conflicting_requirement_ids([
            {"id": "r1", "clause_ref": "4.1", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}},
            {"id": "r2", "clause_ref": "7.2", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "50 Lakh"}},
        ])
        self.assertFalse(compatible)

    def test_matching_rejects_unrelated_capability_descriptor(self):
        requirement = {"category": "FINANCIAL", "expected_evidence_type": "AUDITED_FINANCIAL", "text": "turnover", "rule": {"field": "annual_turnover"}}
        unrelated = evidence(document_type="TECHNICAL_DECLARATION")
        self.assertFalse(evidence_matches(requirement, {"category": "TECHNICAL", "name": "CNC machining"}, unrelated))
        related = evidence(document_type="AUDITED_FINANCIAL")
        self.assertTrue(evidence_matches(requirement, {"category": "FINANCIAL", "name": "Annual turnover"}, related))

    def test_expired_and_conflicting_vendor_evidence_never_pass(self):
        requirement = {"id": "r1", "mandatory": True, "confidence": 0.99, "extraction_status": "HIGH", "normalized_value": "1 Cr", "category": "FINANCIAL", "expected_evidence_type": "AUDITED_FINANCIAL", "text": "turnover", "rule": {"field": "annual_turnover", "operator": ">=", "expected": "1 Cr"}}
        expired = evaluate_vendor_requirement(requirement, [({"category": "FINANCIAL", "name": "Annual turnover"}, evidence(lifecycle="EXPIRED"))])
        self.assertEqual(expired["status"], "EXPIRED")
        conflict = evaluate_vendor_requirement(requirement, [({"category": "FINANCIAL", "name": "Annual turnover"}, evidence("e1", value={"amount": "10000000"})), ({"category": "FINANCIAL", "name": "Annual turnover"}, evidence("e2", value={"amount": "20000000"}))])
        self.assertEqual(conflict["status"], "CONFLICT")
        self.assertEqual(len(conflict["evidence"]), 2)

    def test_bbox_zero_is_unavailable_not_fabricated(self):
        extractor = TenderRequirementExtractor(object(), object())
        parsed = extractor._parse({"requirements": [{"text": "Identity", "bbox": [0, 0, 0, 0], "page": 7, "confidence": 0.9}]}, "tender.pdf", [(612, 792)])
        self.assertIsNone(parsed[0].bbox)
        self.assertEqual(parsed[0].page, 7)


if __name__ == "__main__":
    unittest.main()
