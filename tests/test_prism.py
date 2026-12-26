import io
import json
import unittest
from unittest.mock import patch
from kosha.prism import decide
from kosha.ranking import rank


class PrismTests(unittest.TestCase):
    def setUp(self):
        decide.cache_clear()
        self.addCleanup(decide.cache_clear)

    @patch("kosha.prism.key",return_value="offline")
    @patch("kosha.prism.request.build_opener")
    def test_batch(self, opener, key):
        answers={"priority":{"choice":"value"}}
        for i,values in enumerate([(0.01,0.98,0.01),(0.02,0.04,0.94),(0.96,0.03,0.01)]):
            answers[f"item_{i}"]={"probabilities":dict(zip(["reject","match","preferred"],values))}
        opener.return_value.open.return_value=io.BytesIO(json.dumps({"answers":answers}).encode())
        payload=json.dumps({"listings":[1,2,3]})
        self.assertEqual(decide(payload),({0,1},{1},"value"))
        decide(payload)
        self.assertEqual(opener.return_value.open.call_count,1)

    @patch("kosha.ranking.classify")
    @patch("kosha.ranking.decide",return_value=({1},set(),"price"))
    def test_primary(self, prism, chat):
        rows=[dict(name=n,price=p,pack="100 g",available=True)
              for n,p in [("Powder",100),("Chocolate",900)]]
        result={"stores":{"zepto":{"rows":rows}}}
        offers=rank("Chocolate","2 packs",result,{})
        self.assertEqual(offers[0]["price"],1800)
        self.assertEqual(result["ranker"],"Sarvam Prism")
        chat.assert_not_called()

    @patch("kosha.prism.key",return_value="offline")
    @patch("kosha.prism.request.build_opener")
    def test_uncertain(self, opener, key):
        answers={"priority":{"choice":"price"},"item_0":{"probabilities":{"reject":.4,"match":.6,"preferred":0}}}
        opener.return_value.open.return_value=io.BytesIO(json.dumps({"answers":answers}).encode())
        with self.assertRaisesRegex(ValueError,"Uncertain"):
            decide('{"listings":[1]}')
