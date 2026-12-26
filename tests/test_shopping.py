import unittest
from unittest.mock import patch
from kosha.shopping import shopping_plan
from kosha.voice import speak


class ShoppingTests(unittest.TestCase):
    def test_recipe(self):
        result = shopping_plan(dict(goal="Pasta", people=4, budget=500, owned=["Butter"],
            constraints=["Vegetarian"], items=[dict(name="butter", quantity="50 g"),
            dict(name="Penne", quantity="400 g")]))["shopping"]
        self.assertEqual(result["items"], [dict(name="Penne", quantity="400 g")])
        self.assertNotIn("sample", result)

    def test_no_chocolate_substitution(self):
        result = shopping_plan(dict(goal="Chocolate", budget=100, items=[
            dict(name="Dairy Milk", id="milk", packs=1, quantity="1 bar")]))
        self.assertNotIn("sample", result["shopping"])

    def test_exact_match(self):
        result = shopping_plan(dict(goal="Breakfast", budget=150, items=[
            dict(name="Amul Milk", id="milk", brand="Amul", packs=1, quantity="1 L"),
            dict(name="Bread", id="bread", packs=1, quantity="400 g")]))
        self.assertEqual(result["shopping"]["sample"]["total"],14500)

    def test_clarification(self):
        self.assertEqual(shopping_plan({"question":"How many people?"}),{"question":"How many people?"})

    def test_bad_response(self):
        with self.assertRaises(ValueError):
            shopping_plan(dict(goal="party",budget=-1,items=[]))

    def test_speech_validation(self):
        with self.assertRaises(ValueError):
            speak("", "hi-IN")

    @patch("kosha.voice.key", return_value="fake")
    @patch("kosha.voice.request.build_opener")
    def test_speech(self, opener, key):
        opener.return_value.open.return_value.__enter__.return_value.read.return_value=b'{"audios":["UklGRg=="]}'
        self.assertEqual(speak("Pasta","en-IN")["audio"],"UklGRg==")
