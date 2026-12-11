import unittest

from backend.app.audit import AuthorizationError, DecisionAction, OfficerRole, build_audit_event, create_decision, verify_chain


class AuditChainTests(unittest.TestCase):
    def test_empty_chain_is_not_verified(self):
        result = verify_chain([])
        self.assertFalse(result['valid'])
        self.assertEqual(result['reason'], 'No audit events recorded')

    def test_hash_chain_verifies_and_detects_tampering(self):
        first = create_decision('tender-1', 'FINDING', 'finding-1', DecisionAction.CONFIRM, 'REVIEW', 'REVIEW', 'officer-1', OfficerRole.PROCUREMENT_OFFICER, 'Confirmed evidence', '2026-01-01')
        second = create_decision('tender-1', 'FINDING', 'finding-1', DecisionAction.OVERRIDE, 'REVIEW', 'PASS', 'officer-2', OfficerRole.ADMIN, 'Validated source document', '2026-01-02')
        event_one = build_audit_event(1, 'GENESIS', first, '2026-01-01')
        event_two = build_audit_event(2, event_one['event_hash'], second, '2026-01-02')
        self.assertTrue(verify_chain([event_one, event_two])['valid'])
        event_two['payload']['reason'] = 'tampered'
        self.assertFalse(verify_chain([event_one, event_two])['valid'])

    def test_roles_and_override_reason_are_enforced(self):
        with self.assertRaises(AuthorizationError):
            create_decision('tender-1', 'FINDING', 'f1', 'OVERRIDE', 'FAIL', 'PASS', 'auditor', OfficerRole.AUDITOR, 'not allowed', 'now')
        with self.assertRaises(AuthorizationError):
            create_decision('tender-1', 'FINDING', 'f1', 'OVERRIDE', 'FAIL', 'PASS', 'officer', OfficerRole.PROCUREMENT_OFFICER, '', 'now')
        decision = create_decision('tender-1', 'FINDING', 'f1', 'CONFIRM', 'REVIEW', 'REVIEW', 'auditor', OfficerRole.AUDITOR, 'Confirmed', 'now')
        self.assertEqual(decision.action, DecisionAction.CONFIRM)


if __name__ == '__main__':
    unittest.main()
