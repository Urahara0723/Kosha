import unittest
from unittest.mock import patch

from kosha.live import offers_for
from kosha.ranking import rank, store_matches
from kosha.shopping import shopping_plan


def listing(name, pack, price):
    return dict(name=name, pack=pack, price=price*100, available=True)


class DrinkPrices(unittest.TestCase):
    def setUp(self):
        self.plan = dict(goal="Drinks", budget=20, items=[
            dict(name="Water Bottle", quantity="1 bottle"),
            dict(name="Fanta Soft Drink", quantity="1 bottle", brand="Fanta")])
        self.source = "Water bottle and 20 rupees Fanta bottle"

    def test_source_scope(self):
        for prefix in ["20 rupees", "₹20", "Rs. 20", "20 rupaye wali"]:
            parsed = shopping_plan(self.plan, self.source.replace("20 rupees", prefix))["shopping"]
            self.assertIsNone(parsed["budget"])
            water, soda = parsed["items"]
            self.assertEqual(water["name"], "Packaged Drinking Water")
            self.assertNotIn("maxUnitPrice", water)
            self.assertEqual(soda["maxUnitPrice"], 20)
        parsed = shopping_plan(self.plan,"Water and Fanta together under ₹20")["shopping"]
        self.assertEqual(parsed["budget"],20)
        self.assertNotIn("maxUnitPrice",parsed["items"][1])

    @patch('kosha.ranking.decide',side_effect=RuntimeError)
    @patch('kosha.ranking.classify',side_effect=RuntimeError)
    def test_observed_store_prices(self, *_):
        water,soda = shopping_plan(self.plan,self.source)['shopping']['items']
        data = {'stores':{'zepto':{'rows':[
            listing("Bisleri Packaged Drinking Water Bottle","2 ltr",30),
            listing("Jensons 1L Water Bottle Leak Proof Reusable Drinking Bottle","1 pc",182)]}}}
        data['offers']=rank(water['name'],water['quantity'],data,water)
        store_matches(water['name'],water['quantity'],data,water)
        self.assertEqual([o['price'] for o in data['offers']],[3000])
        self.assertFalse(data['alternatives'])
        data = {'stores':{'instamart':{'rows':[listing("Fanta PET Orange Sparkling Soft Drink","750 ml",28)]},
                          'blinkit':{'rows':[listing("Fanta Orange Soft Drink","750 ml",38),
                                             listing("Fanta Orange Soft Drink","2 x 750 ml",75),
                                             listing("Fanta Orange Zero Sugar Soft Drink","330 ml",219)]}}}
        data['offers']=rank(soda['name'],soda['quantity'],data,soda)
        store_matches(soda['name'],soda['quantity'],data,soda)
        self.assertFalse(data['offers'])
        self.assertEqual(data['storeMatches']['instamart']['issue'],'price')
        self.assertIn('₹8 above',data['storeMatches']['instamart']['reason'])
        self.assertNotIn(21900,[o['price'] for o in data['alternatives']])
        data['stores']['zepto']={'rows':[listing("Fanta PET Orange Soft Drink","250 ml",20)]}
        self.assertEqual([o['price'] for o in rank(soda['name'],soda['quantity'],data,soda)],[2000])

    def test_bottle_evidence(self):
        for title, size, expected in [
            ('Sprite PET Bottle','1 L',1),('Sprite Can','330 ml',0),
            ('Sprite','300 ml',0),('Sprite PET','2 x 500 ml',0),
            ('Sprite PET Bottle Pack of 2','500 ml',0)]:
            data={'stores':{'a':{'rows':[listing(title,size,20)]}}}
            self.assertEqual(len(offers_for('Sprite','1 bottle',data)),expected)
