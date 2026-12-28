import unittest

from kosha.live import amount, offers_for, alternative_packs
from evaluation.products import evaluate


def listing(title, pack):
    return {'stores': {'store': {'rows': [dict(name=title, pack=pack, price=1000, available=True)]}}}


class ShoppingRegressions(unittest.TestCase):
    def test_names(self):
        for case in evaluate():
            with self.subTest(case=case):
                self.assertEqual(case['actual'], case['expected'])

    def test_explicit_pack_size(self):
        for pack, count in [('330 ml', 6), ('3 × 330 ml', 2), ('1.98 L', None),
                            ('4 x 330 ml', None), ('6 x 0.33 L', 1)]:
            with self.subTest(pack=pack):
                result = offers_for('Cola', '6 x 330 ml', listing('Cola', pack))
                self.assertEqual(result[0]['count'] if result else None, count)

    def test_container_units(self):
        self.assertNotEqual(amount('2 cans'), amount('2 bottles'))
        self.assertIsNone(amount('1.5 jars'))
        self.assertEqual(amount('3 loaves'), ('loaf', 3))
        self.assertFalse(offers_for('Bread', '2 loaves', listing('Bread', '400 g')))

    def test_derivatives_cannot_bypass_filters(self):
        for term, title in [('Lemon','Lemon Dishwash Gel'),('Dairy Milk','Dairy Milk Cookies'),
                            ('Bread','Bread Crumbs'),('Coriander leaves','Dhania Whole')]:
            with self.subTest(title=title):
                data = listing(title, '250 g')
                self.assertFalse(offers_for(term, '1 pack', data, semantic=True))
                self.assertFalse(alternative_packs(term, data))
