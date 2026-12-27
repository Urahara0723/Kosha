import unittest
from unittest.mock import patch
from decimal import Decimal
from pathlib import Path
from tempfile import TemporaryDirectory

from kosha import products
from kosha.locations import resolve, validate_pin, coverage


class LocationTests(unittest.TestCase):
    def test_pin_validation(self):
        for pin in ('110065','247667','800001','560001'):
            validate_pin(pin)
        for pin in (None, 110065, '110', '000000', 'abcdef', '1100650'):
            with self.assertRaises(ValueError):
                validate_pin(pin)

    def test_nearest_not_numerically_closest(self):
        with patch('kosha.locations.points',return_value={'111111':(25,85),'111112':(25.07,85),'222222':(25.01,85)}):
            self.assertEqual(resolve('111111',{'111112':'A','222222':'B'})['pin'],'222222')
        self.assertIsNone(resolve('110065',{'800001':'Patna'}))
        with self.assertRaises(ValueError):
            coverage({'pincode':{'options_truncated':True}})

    def test_one_lookup_per_served_platform(self):
        searches={}
        def fake(store,token,params=None):
            if params is not None:
                searches[store]=params
                return {'status':'completed','data':[]}
            pin={'blinkit':'800001','zepto':'800010','instamart':'110065'}[store]
            return dict(billing_model='per_record',price_from=False,price_per_record=Decimal('0.0002'),
                        parameters={'maxResults':{'limit':'results'},'pincode':{'options':[{'value':pin,'parent':'Patna'}]}})
        with TemporaryDirectory() as tmp, patch.object(products,'DB',Path(tmp)/'ledger.db'), \
                patch.object(products,'CACHE',{}), patch.object(products,'_directories',{}), \
                patch.object(products,'api_key',return_value='test'),patch.object(products,'call',side_effect=fake):
            products.DB.touch()
            stores=products.search('Milk','800001')['stores']
            self.assertEqual(searches['blinkit']['pincode'],'800001')
            self.assertEqual(searches['zepto']['pincode'],'800010')
            self.assertEqual(searches['zepto']['city'],'Patna')
            self.assertTrue(stores['instamart']['unserved'])
            self.assertNotIn('instamart',searches)
            self.assertTrue(products.search('Milk','800001')['cached'])
            with self.assertRaises(ValueError):
                products.search('Milk','110065',cache_only=True)
