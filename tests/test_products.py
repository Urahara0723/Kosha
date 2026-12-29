import sqlite3
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path
from unittest.mock import patch
from kosha import products


class ProductTests(unittest.TestCase):
    def setUp(self):
        products._directories.clear()
        self.addCleanup(products._directories.clear)

    def test_stock(self):
        rows = [dict(productName='A', price=Decimal('19.5'), inStock=True, stockCount=0),
                dict(productName='B', price=22, inStock=True), dict(productName='C', price=None)]
        self.assertEqual([(r['price'],r['available']) for r in products.listings(rows)],
                         [(2200, True),(1950, False)])

    def test_billing_guard_and_cache(self):
        def fake(store, token, params=None):
            if params is None:
                return dict(billing_model='per_record', price_from=False,
                            price_per_record=Decimal('0.0002'), parameters={'maxResults':{'limit':'results'},'pincode':{'options':[{'value':'110065','parent':'New Delhi'}]}})
            self.assertEqual(params['maxResults'],3)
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
            self.assertTrue(products.search('rice','110065',cache_only=True,refresh=True)['cached'])
            self.assertEqual(mock.call_count,6)
            self.assertFalse(products.search('rice','110065',refresh=True)['cached'])
            self.assertEqual(mock.call_count,9)
            db=sqlite3.connect(products.DB)
            self.assertEqual(db.execute('SELECT SUM(paise) FROM reservations').fetchone()[0],600)
            db.close()

    def test_exhausted_ledger_preserves_cache_and_skips_network(self):
        import time
        with tempfile.TemporaryDirectory() as tmp, patch.object(products,'DB',Path(tmp)/'test.db'), \
                patch.object(products,'CACHE',{}), patch.object(products,'call') as network:
            products.reserve(products.DB, products.LIMIT_PAISE)
            products.CACHE[('rice','110065')] = (time.monotonic(), {'stores':{}})
            self.assertTrue(products.search('Rice','110065')['cached'])
            blocked=products.search('Olive Oil','110065')
            self.assertTrue(blocked['budgetBlocked'])
            self.assertEqual(blocked['ceilingPaise'],55000)
            self.assertNotIn(('olive oil','110065'),products.CACHE)
            network.assert_not_called()

    def test_restarts_and_edit_cache_miss_are_free(self):
        import time
        with tempfile.TemporaryDirectory() as tmp, patch.object(products,'DB',Path(tmp)/'test.db'), \
                patch.object(products,'CACHE',{}), patch.object(products,'call') as network:
            products.DB.touch()
            stores = {'zepto': {'rows': [{'name': 'Olive Oil', 'price': 1000}]}}
            products.disk_cache(('olive oil', '110065'), {'stores': stores})
            self.assertEqual(products.search('Olive Oil','110065')['stores'], stores)
            products.CACHE.clear()
            with patch.object(products.time, 'time', return_value=time.time()+601):
                with self.assertRaisesRegex(ValueError, 'No recent prices'):
                    products.search('Olive Oil','110065',cache_only=True)
            network.assert_not_called()

    def test_lowered_ceiling_preserves_existing_reservations(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(products,'DB',Path(tmp)/'test.db'), \
                patch.object(products,'CACHE',{}), patch.object(products,'call') as network:
            self.assertEqual(products.LIMIT_PAISE, 55000)
            with patch('kosha.mindcase_budget.LIMIT_PAISE', 200000):
                products.reserve(products.DB, 55600)
            self.assertTrue(products.search('Milk','110065')['budgetBlocked'])
            network.assert_not_called()
            with self.assertRaises(PermissionError):
                products.reserve(products.DB, 100)
            db = sqlite3.connect(products.DB)
            self.assertEqual(db.execute('SELECT SUM(paise) FROM reservations').fetchone()[0], 55600)
            db.close()

    def test_checkpoint_counts_later_attempts_and_preserves_originals(self):
        from kosha.mindcase_budget import accounted
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'test.db'
            db=sqlite3.connect(path)
            db.execute('CREATE TABLE reservations(paise INTEGER)')
            db.executemany('INSERT INTO reservations VALUES (?)', [(100,)]*296)
            db.execute('CREATE TABLE billing_checkpoint(id INTEGER PRIMARY KEY,through_id INTEGER,reported_paise INTEGER)')
            db.execute('INSERT INTO billing_checkpoint VALUES (1,200,2000)')
            db.commit()
            self.assertEqual(accounted(db),11600)
            self.assertEqual(products.reserve(path,33400),10000)
            self.assertEqual(products.reserve(path,10000),0)
            with self.assertRaises(PermissionError):
                products.reserve(path,1)
            self.assertEqual(accounted(db),55000)
            self.assertEqual(db.execute('SELECT count(*) FROM reservations').fetchone()[0],298)
            db.close()

    def test_expanded_terms(self):
        q=products.product_terms("country dellight high protein milk")
        self.assertEqual(products.expanded_terms(q),"Country Delight Cow Milk")
        self.assertEqual(products.expanded_terms(q+" chocolate"),q+" chocolate")
        self.assertEqual(products.expanded_terms("Amul Gold Milk"),"Amul Gold Milk")

    def test_produce_terms(self):
        from kosha.live import matches_name, amount
        for local, canonical in [('aloo','Potato'),('pyaaz','Onion'),('tamatar','Tomato'),
                                 ('nimbu','Lemon'),('dhaniya','Coriander Leaves')]:
            self.assertEqual(products.product_terms(local),canonical)
            self.assertTrue(matches_name(canonical,local))
            self.assertNotEqual(products.expanded_terms(canonical),canonical)
        for q in ['Coriander powder','Dhaniya seeds','Baby potato','Organic tomato']:
            self.assertEqual(products.product_terms(q),q)
        for q, name in [('Potato','Potato chips'),('Coriander Leaves','Dhania seeds'),
                        ('Coriander Leaves','Coriander powder'),('Lemon','Lemon with Mint Leaves')]:
            self.assertFalse(matches_name(q,name))
        self.assertEqual(amount('2 bunches'),('bunch',2))
        self.assertIsNone(amount('1.5 bunch'))
