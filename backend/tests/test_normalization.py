import unittest
from decimal import Decimal
from backend.app.core.rules.normalizer import normalize_money

class NormalizationTests(unittest.TestCase):
    def test_indian_money_formats(self):
        cases = {
            'Rs. 1,42,00,000/-': Decimal('14200000'),
            '₹1 Cr': Decimal('10000000'),
            '1,23,456': Decimal('123456'),
            '2.5 lakh': Decimal('250000'),
            '3.2 crore': Decimal('32000000'),
        }
        for value, amount in cases.items():
            with self.subTest(value=value):
                result = normalize_money(value)
                self.assertIsNotNone(result)
                self.assertEqual(result.amount, amount)
                self.assertEqual(result.currency, 'INR')

    def test_malformed_values_are_rejected(self):
        for value in ('1,2,34', '₹unknown', '1.2.3', True, 1.2, None):
            with self.subTest(value=value):
                self.assertIsNone(normalize_money(value))

if __name__ == '__main__':
    unittest.main()

