import unittest

from backend.app.corrigendum import (
    Corrigendum, EvaluationSnapshot, RequirementVersion, TenderVersion, analyze_impact, compare_requirements,
)


def requirement(expected, clause='4.2', rule_id='R-17', text=None, category='QUALIFICATION'):
    return RequirementVersion(clause, 'Average annual turnover', text or f'Average annual turnover must be at least {expected}.', category, rule_id, {'field': 'annual_turnover', 'operator': '>=', 'expected': expected})


def tender(version, requirements):
    return TenderVersion(f'v-{version}', 'tender-1', version, tuple(requirements), f'2026-01-0{version}T00:00:00+00:00')


class CorrigendumTests(unittest.TestCase):
    def setUp(self):
        self.original = tender(1, [requirement('1 Cr')])
        self.snapshot_a = EvaluationSnapshot('eval-a', self.original.id, 'A', 'PASS', ('R-17',), {'annual_turnover': {'value': '14200000', 'confidence': 0.99, 'source': 'turnover-a.pdf'}}, {'status': 'PASS', 'rules': {'R-17': {'field': 'annual_turnover', 'operator': '>=', 'expected': '1 Cr'}}}, '2026-01-02')
        self.snapshot_b = EvaluationSnapshot('eval-b', self.original.id, 'B', 'PASS', ('R-17',), {'annual_turnover': {'value': '25000000', 'confidence': 0.99, 'source': 'turnover-b.pdf'}}, {'status': 'PASS', 'rules': {'R-17': {'field': 'annual_turnover', 'operator': '>=', 'expected': '1 Cr'}}}, '2026-01-02')

    def test_threshold_increase_selectively_recalculates_and_preserves_before(self):
        revised = tender(2, [requirement('2 Cr')])
        analysis = analyze_impact(Corrigendum('c1', 'tender-1', self.original.id, revised.id, 'Threshold increase', '2026-01-03'), self.original, revised, [self.snapshot_a, self.snapshot_b])
        self.assertEqual(analysis.status, 'PENDING_OFFICER_REVIEW')
        self.assertEqual({item.bidder_id for item in analysis.affected_bidders}, {'A', 'B'})
        bidder_a = next(item for item in analysis.affected_bidders if item.bidder_id == 'A')
        self.assertEqual(bidder_a.old_status, 'PASS')
        self.assertEqual(bidder_a.new_status, 'FAIL')
        self.assertEqual(bidder_a.before['status'], 'PASS')

    def test_wording_only_and_deadline_do_not_affect_rules(self):
        wording = RequirementVersion('4.2', 'Average annual turnover', 'The bidder shall demonstrate average annual turnover of at least 1 Cr.', 'QUALIFICATION', 'R-17', {'field': 'annual_turnover', 'operator': '>=', 'expected': '1 Cr'})
        deadline = RequirementVersion('submission', 'Submission deadline', 'Deadline extended to 30 September.', 'DEADLINE')
        self.assertEqual(compare_requirements(self.original.requirements, (wording,)), [
            next(change for change in compare_requirements(self.original.requirements, (wording,)) if change.clause_id == '4.2')
        ])
        self.assertEqual(next(change for change in compare_requirements((deadline,), (RequirementVersion('submission', 'Submission deadline', 'Deadline extended to 30 October.', 'DEADLINE'),)) if change.clause_id == 'submission').change_type, 'DEADLINE_CHANGED')

    def test_requirement_added_and_removed_are_explicit(self):
        added = requirement('50 Lakh', '4.3', 'R-18')
        changes = compare_requirements(self.original.requirements, (*self.original.requirements, added))
        self.assertEqual(next(item for item in changes if item.clause_id == '4.3').change_type, 'RULE_ADDED')
        removed = compare_requirements(self.original.requirements, ())
        self.assertEqual(removed[0].change_type, 'RULE_REMOVED')

    def test_no_impact_for_non_rule_technical_change(self):
        old = RequirementVersion('tech-1', 'Pump capacity', 'Capacity 100 LPM', 'TECHNICAL')
        new = RequirementVersion('tech-1', 'Pump capacity', 'Capacity 120 LPM', 'TECHNICAL')
        analysis = analyze_impact(Corrigendum('c2', 'tender-1', 'v1', 'v2', 'Technical update', '2026-01-03'), tender(1, [old]), tender(2, [new]), [])
        self.assertEqual(analysis.status, 'NO_IMPACT')
        self.assertFalse(analysis.affected_bidders)


if __name__ == '__main__':
    unittest.main()
