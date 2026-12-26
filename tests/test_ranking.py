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
