import unittest
from datetime import date, timedelta

from backend.app.vendor_intelligence import build_vendor_intelligence


class VendorIntelligenceTests(unittest.TestCase):
    def test_benefit_is_potential_not_legal_eligibility_and_killer_risk_is_actionable(self):
        matrix = {
            "requirements": [
                {"id": "r1", "category": "MSME", "clause_ref": "EMD-01", "text": "MSE vendors may claim EMD exemption with Udyam certificate", "expected_evidence_type": "UDYAM", "confidence": 0.95, "extraction_status": "HIGH", "mandatory": False},
                {"id": "r2", "category": "FINANCIAL", "clause_ref": "FIN-01", "text": "Mandatory turnover of 2 Cr", "expected_evidence_type": "AUDITED_FINANCIAL", "confidence": 0.95, "extraction_status": "HIGH", "mandatory": True},
            ],
            "evaluations": [
                {"requirement_id": "r1", "status": "REVIEW", "explanation": "Potential provision", "evidence": []},
                {"requirement_id": "r2", "status": "MISSING", "explanation": "No qualifying evidence", "evidence": []},
            ],
        }
        result = build_vendor_intelligence(matrix, [])
        benefit = result["benefits"][0]
        self.assertEqual(benefit["applicability"], "POTENTIALLY_APPLICABLE")
        self.assertIn("not a legal exemption", benefit["disclaimer"])
        self.assertEqual(result["readiness"]["status"], "ACTION_REQUIRED")
        self.assertTrue(any(risk["severity"] == "CRITICAL" for risk in result["risks"]))
        self.assertIn("financial evidence", " ".join(action["action"] for action in result["readiness"]["actions"]))

    def test_ambiguous_benefit_requires_review_and_expiry_uses_tender_deadline(self):
        deadline = (date.today() + timedelta(days=60)).strftime("%d/%m/%Y")
        matrix = {
            "requirements": [{"id": "r1", "category": "MII", "clause_ref": "MII-01", "text": f"Make in India preference wording is unclear; bid deadline {deadline}", "expected_evidence_type": "DECLARATION", "confidence": 0.4, "extraction_status": "REVIEW", "mandatory": True}],
            "evaluations": [{"requirement_id": "r1", "status": "REVIEW", "explanation": "Low confidence", "evidence": []}],
        }
        expiry = (date.today() + timedelta(days=30)).isoformat()
        evidence = [{"id": "e1", "filename": "iso.pdf", "document_type": "ISO_CERTIFICATE", "expiry_date": expiry}]
        result = build_vendor_intelligence(matrix, evidence)
        self.assertEqual(result["benefits"][0]["applicability"], "REVIEW_REQUIRED")
        self.assertEqual(result["expiry"][0]["state"], "EXPIRES_BEFORE_BID_DEADLINE")
        self.assertEqual(result["readiness"]["status"], "ACTION_REQUIRED")


if __name__ == "__main__":
    unittest.main()
