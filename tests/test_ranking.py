import unittest
from unittest.mock import patch
from kosha.ranking import rank, classify


def data():
    return {"stores":{"zepto":{"rows":[
        dict(name=name,pack=pack,price=price,available=True,rating=stars)
        for name,pack,price,stars in [
            ("Cotton makeup pads","20 pcs",2000,None),
            ("Evereve Sanitary Pads XL","6 pcs",3400,4.1),
            ("Stayfree Sanitary Pads XXL","6 pcs",4900,4.8),
            ("Whisper Sanitary Pads XL","10 pcs",7000,4.2),
            ("Whisper Sanitary Pads XL","40 pcs",13000,4.9)]]}}}


class RankingTests(unittest.TestCase):
    def setUp(self):
        classify.cache_clear()
        unavailable = patch("kosha.ranking.decide", side_effect=RuntimeError("offline"))
        unavailable.start()
        self.addCleanup(unavailable.stop)

    @patch("kosha.ranking.chat_json",return_value=({"matches":[1,2,3,4],"priority":"rating"},20))
    def test_intent(self,model):
        for request,expected in [('best value',3400),('cheapest',3400),('highest rated',4900)]:
            r=data()
            offers=rank("sanitary pad","1 pack",r,dict(budget=100,request=request))
            self.assertEqual([o["price"] for o in offers if o.get("recommended")],[expected])
            self.assertNotIn(2000,[o["price"] for o in offers])
        self.assertEqual(offers[0]["unit"],"piece")

    @patch("kosha.ranking.chat_json",return_value=({"matches":[1,2,3,4],"priority":"value"},20))
    def test_value_and_cache(self,model):
        for _ in range(2):
            r=data()
            r["stores"]["zepto"]["rows"][1]["pack"]="4 pcs"
            offers=rank("sanitary pad","1 pack",r,dict(budget=100,request="best"))
            self.assertEqual(next(o["price"] for o in offers if o.get("recommended")),7000)
        self.assertEqual(model.call_count,1)

    @patch("kosha.ranking.chat_json",return_value=({"matches":[99],"priority":"price"},20))
    def test_invalid_model_ids(self,model):
        r=data()
        options=rank("sanitary pad","1 pack",r,{})
        self.assertEqual(len(options),4)
        self.assertIn("unavailable",r["ranking"])

    @patch("kosha.ranking.chat_json",return_value=({"matches":[0],"priority":"price"},20))
    def test_synonym(self,model):
        r={"stores":{"blinkit":{"rows":[dict(name="Chickpeas",pack="500 g",price=9000,available=True)]}}}
        self.assertEqual(rank("Kabuli chana","1 kg",r,{})[0]["price"],18000)

    @patch("kosha.ranking.chat_json",return_value=({"matches":[1],"priority":"price"},20))
    def test_budget(self,model):
        r=data()
        offers=rank("sanitary pad","1 pack",r,dict(budget=25))
        self.assertFalse(any(o.get("recommended") for o in offers))

class StoreMatchTests(unittest.TestCase):
    def test_roorkee_generic(self):
        from kosha.ranking import store_matches
        for query, name, pack in [('cold drinks','Pepsi Zero Sugar Soft Drink','300 ml'),
                                  ('cold drink','Sprite','750 ml'),
                                  ('cold drink','Coca-Cola Diet Coke','330 ml'),
                                  ('chips','Bingo! Potato Chips Thrilling Tomato','45 g'),
                                  ('chocolates','Cadbury Dairy Milk Chocolate Bar Pack','20.2 g')]:
            context = dict(request="Chocolates, chips and cold drink")
            r = {'stores':{'zepto':{'rows':[dict(name=name,price=4800,pack=pack,available=True)]}}}
            with patch('kosha.ranking.decide') as ai:
                r['offers'] = rank(query,'1 pack',r,context)
                ai.assert_not_called()
            store_matches(query,'1 pack',r,context)
            self.assertEqual(r['storeMatches']['zepto']['status'],'exact')

    def test_partial_match_keeps_alternatives_separate(self):
        from kosha.ranking import store_matches
        r={'stores':{'blinkit':{'rows':[dict(name='Coca-Cola Soft Drink',pack='300 ml',price=5000,available=True)]},
                     'zepto':{'rows':[dict(name='Pepsi Zero Sugar Soft Drink',pack='300 ml',price=4800,available=True)]},
                     'instamart':{'rows':[]}}}
        with patch('kosha.ranking.decide',return_value=({1},set(),'price')):
            r['offers']=rank('cold drink','1 pack',r,dict(request='Regular cold drink',preferences=['regular']))
        store_matches('cold drink','1 pack',r,{})
        self.assertEqual([v['status'] for v in r['storeMatches'].values()],['exact','alternative','unavailable'])
        self.assertEqual([o['store'] for o in r['offers']],['blinkit'])
        self.assertTrue(r['alternatives'][0]['alternative'])
        store_matches('cold drink','1 pack',r,dict(brand='Coca-Cola'))
        self.assertFalse(r['alternatives'])

    def test_unverified_quantity(self):
        from kosha.ranking import store_matches
        r={'stores':{'zepto':{'rows':[dict(name='Pepsi Zero Sugar Soft Drink',pack='300 ml',price=4800,available=True)]}},'offers':[]}
        store_matches('cold drink','2 pieces',r,{})
        self.assertIn('quantity',r['alternatives'][0]['difference'])

class DrinkTests(unittest.TestCase):
    def test_generic_request_keeps_multiple_drink_brands(self):
        from kosha.shopping import shopping_plan
        source='Dairy Milk chocolate, Marie biscuit, roses and a cold drink'
        item=dict(name='Coca-Cola cold drink',brand='Coca-Cola',quantity='1 pack')
        plan=dict(goal='Snacks',items=[item])
        self.assertEqual(shopping_plan(plan,source)['shopping']['items'],[dict(name='Soft drink',quantity='1 pack')])
        self.assertEqual(shopping_plan(plan,'Coca-Cola cold drink')['shopping']['items'],[item])
        rows=[dict(name=n,available=True,price=3000,pack='300 ml') for n in ['Coca-Cola','Pepsi','Sprite','Orange juice']]
        with patch('kosha.ranking.decide',side_effect=AssertionError):
            offers=rank('Soft drink','1 pack',{'stores':{'zepto':{'rows':rows}}},dict(request=source))
        self.assertEqual({o['name'] for o in offers},{'Coca-Cola','Pepsi','Sprite'})


class QuantityFitTests(unittest.TestCase):
    def test_share_uses_whole_packs(self):
        from kosha.live import offers_for
        for quantity, pack, expected in [('250 ml','1 L',.25), ('750 g','500 g',.75), ('3 pieces','2 pcs',.75)]:
            result = dict(stores={'zepto':dict(rows=[dict(name='Test item',pack=pack,price=2000,available=True)])})
            offer = offers_for('Test item',quantity,result,semantic=True)[0]
            self.assertEqual(offer['requestedShare'],expected)
