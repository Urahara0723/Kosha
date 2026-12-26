import sqlite3
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path
from unittest.mock import patch
from kosha import products


class ProductTests(unittest.TestCase):
    def test_stock(self):
        rows = [dict(productName='A', price=Decimal('19.5'), inStock=True, stockCount=0),
                dict(productName='B', price=22, inStock=True), dict(productName='C', price=None)]
        self.assertEqual([(r['price'],r['available']) for r in products.listings(rows)],
                         [(2200, True),(1950, False)])

    def test_billing_guard_and_cache(self):
        def fake(store, token, params=None):
            if params is None:
                return dict(billing_model='per_record', price_from=False,
                            price_per_record=Decimal('0.0002'), parameters={'maxResults':{'limit':'results'}})
            self.assertEqual(params['maxResults'],5)
            return dict(status='completed',data=[])
        with tempfile.TemporaryDirectory() as tmp, patch.object(products,'DB',Path(tmp)/'test.db'), \
                patch.object(products,'CACHE',{}), patch.object(products,'api_key',return_value='test'), \
                patch.object(products,'call',side_effect=fake) as mock:
            with self.assertRaises(ValueError):
                products.search('rice','110065')
            mock.assert_not_called()
            products.DB.touch()
            products.search('Rice','110065')
            self.assertTrue(products.search('rice','110065')['cached'])
            self.assertEqual(mock.call_count,6)
            db=sqlite3.connect(products.DB)
            self.assertEqual(db.execute('SELECT SUM(paise) FROM reservations').fetchone()[0],300)
            db.close()
