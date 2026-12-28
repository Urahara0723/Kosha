import unittest
from unittest.mock import patch
from kosha.ask import ask


class AgentEdits(unittest.TestCase):
    def setUp(self):
        self.plan = dict(goal="Poha", people=10, budget=750, constraints=["vegetarian"], owned=[],
                         items=[dict(name="Poha", quantity="1 kg", brand="Tata"),
                                dict(name="Oil", quantity="250 ml"),
                                dict(name="Coriander Leaves", quantity="1 bunch")])

    def run_edit(self, edits, pending=None, base="pending"):
        with patch("kosha.ask.chat_json",return_value=({"edits":edits,"base":base},50)):
            return ask(dict(action="edit",plan=self.plan,pending=pending,message="Please adjust my list"))

    def test_multiple(self):
        p=self.run_edit([dict(op="owned",row=2),dict(op="owned",row=3),
                         dict(op="add",name="Lemon",quantity="2 pieces"),dict(op="budget",rupees=600)])["shopping"]
        self.assertEqual(p["items"],[self.plan["items"][0],dict(name="Lemon",quantity="2 pieces")])
        self.assertEqual(p["owned"],["Oil","Coriander Leaves"])
        self.assertEqual((p["people"],p["budget"],p["constraints"]),(10,600,["vegetarian"]))

    def test_correction(self):
        p=self.run_edit([dict(op="remove",row=2)])["shopping"]
        new=self.run_edit([dict(op="remove",row=3)],p,"current")["shopping"]
        self.assertEqual(new["items"],self.plan["items"][:2])
        updated=self.run_edit([dict(op="quantity",row=1,quantity="500 g")],p)["shopping"]
        self.assertEqual(updated["items"][0]["brand"],"Tata")
        self.assertEqual(len(updated["items"]),2)

    def test_atomic(self):
        for invalid in [dict(op="remove",row=0),dict(op="remove",row=2),
                        dict(op="quantity",row=3,quantity="banana"),dict(op="buy"),dict(op="budget",rupees=-5)]:
            r=self.run_edit([dict(op="remove",row=2),invalid])
            self.assertIn("question",r)
            self.assertNotIn("shopping",r)
