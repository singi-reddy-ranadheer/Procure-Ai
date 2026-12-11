import unittest
from backend.app.core.rules.engine import evaluate_rule, evaluate_rules
from backend.app.core.rules.types import Operator
from backend.app.domain.statuses import DecisionStatus

class RuleEngineTests(unittest.TestCase):
    def test_threshold_pass_and_fail(self):
        rule = {'field': 'amount', 'operator': '>=', 'expected': '₹1 Cr'}
        self.assertEqual(evaluate_rule(rule, {'amount': '1,42,00,000'}).status, DecisionStatus.PASS)
        self.assertEqual(evaluate_rule(rule, {'amount': '50 lakh'}).status, DecisionStatus.FAIL)

    def test_missing_ambiguous_malformed_and_low_confidence_review(self):
        rule = {'field': 'amount', 'operator': Operator.GREATER_THAN_OR_EQUAL, 'expected': 10}
        for document in ({}, {'amount': None}, {'amount': '₹not-money'}, {'amount': {'value': 10, 'confidence': 0.5}}):
            with self.subTest(document=document):
                self.assertEqual(evaluate_rule(rule, document).status, DecisionStatus.REVIEW)

    def test_evidence_pointer_is_included(self):
        result = evaluate_rule({'field': 'amount', 'operator': 'EXISTS', 'evidence_source': 'page-2'}, {'amount': 10})
        self.assertEqual(result.status, DecisionStatus.PASS)
        self.assertEqual(result.evidence[0].path, 'amount')
        self.assertEqual(result.evidence[0].source, 'page-2')

    def test_exists_and_contains(self):
        self.assertEqual(evaluate_rule({'field': 'name', 'operator': 'EXISTS'}, {'name': 'Ravi'}).status, DecisionStatus.PASS)
        self.assertEqual(evaluate_rule({'field': 'name', 'operator': 'CONTAINS', 'expected': 'av'}, {'name': 'Ravi'}).status, DecisionStatus.PASS)

    def test_aggregate_status_semantics(self):
        self.assertEqual(evaluate_rules([], {}).status, DecisionStatus.PASS)
        self.assertEqual(evaluate_rules([{'field': 'a', 'operator': '==', 'expected': 1}, {'field': 'b', 'operator': 'EXISTS'}], {'a': 0}).status, DecisionStatus.REVIEW)
        self.assertEqual(evaluate_rules([{'field': 'a', 'operator': '==', 'expected': 1}], {'a': 0}).status, DecisionStatus.FAIL)

if __name__ == '__main__':
    unittest.main()

