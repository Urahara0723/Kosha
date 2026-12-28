import unittest
from evaluation.run import BASE, load, score, quantity, fee_result


class Evaluation(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.rows = load(BASE/'kosha_queries.jsonl')

    def test_budget_and_product_failures(self):
        row = self.rows['K001-en']
        got = score(row, dict(budget=None), dict(intent='search', targets=['chocolate:1 pc'], budget_inr=150))
        self.assertIn('Model quantity', got['failed'])
        self.assertIn('Budget detector', got['failed'])
        self.assertNotIn('Model products', got['failed'])

    def test_no_invented_model_score(self):
        got = score(self.rows['K001-hi'], dict(budget=None))
        self.assertFalse(any(c['name'].startswith('Model') for c in got['checks']))

    def test_preserve_pack_structure(self):
        self.assertNotEqual(quantity('2 x 750 ml'), quantity('1.5 L'))
        self.assertEqual(quantity('2 x 750 ml'), quantity('2 × 0.75 L'))

    def test_checkout(self):
        self.assertEqual(fee_result(self.rows['K048-mix']['context']), ['Zepto',165.0])

    def test_wrong_control(self):
        got = score(self.rows['K042-en'], dict(budget=None, reply='cancel'))
        self.assertIn('Pending reply', got['failed'])
