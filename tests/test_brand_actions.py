from unittest import TestCase
from unittest.mock import patch
from kosha.ask import ask
from kosha.brands import contains_brand, propose_brand, search_label


class BrandActions(TestCase):
    def setUp(self):
        self.plan=dict(goal='Food',budget=250,items=[
            dict(name='Country Delight Protein Milk',quantity='1 pack',brand='Country Delight'),
            dict(name='Protein Bar',quantity='2 pieces')])

    def test_aliases(self):
        self.assertTrue(contains_brand('SuperYou Bar','Super You'))
        self.assertTrue(contains_brand('RiteBite Max Protein','Right Bite'))
        self.assertFalse(contains_brand('SuperYouth','SuperYou'))
        self.assertEqual(search_label('Country Delight Milk','Country Delight'),'Country Delight Milk')

    @patch('kosha.ask.chat_json')
    def test_direct(self,model):
        reply=ask(dict(action='edit',plan=self.plan,
                       message='Help me buy the protein bar of Right Bite and not Super You.'))
        self.assertEqual(reply['change']['index'],1)
        self.assertEqual(reply['shopping']['items'][0],self.plan['items'][0])
        self.assertEqual(reply['shopping']['items'][1],dict(name='RiteBite Protein Bar',
                         quantity='2 pieces',brand='RiteBite',excludeVariant='SuperYou'))
        self.assertEqual(self.plan['items'][1]['name'],'Protein Bar')
        model.assert_not_called()

    @patch('kosha.ask.chat_json')
    def test_structured(self,model):
        model.return_value=(dict(action='replace_brand',product='Protein Bar',brand='Right Bite',
                                exclude='Super You'),43)
        reply=ask(dict(action='edit',plan=self.plan,message='SuperYou nahi, Right Bite chahiye'))
        self.assertEqual(reply['tokens'],43)
        self.assertEqual(reply['shopping']['budget'],250)
        self.assertEqual(reply['change']['brand'],'RiteBite')

    def test_refuse_ambiguity_or_conflict(self):
        self.assertIsNone(propose_brand(self.plan,'Protein Bar','Right Bite','RiteBite'))
        self.plan['items'].append(dict(name='Chocolate Protein Bar',quantity='1 piece'))
        self.assertIsNone(propose_brand(self.plan,'Protein Bar','Right Bite','SuperYou'))
