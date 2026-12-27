import unittest
from unittest.mock import patch
from kosha.ask import ask

PLAN = dict(goal="Breakfast", items=[dict(name="Milk", quantity="1 L")], budget=100)

class AskTests(unittest.TestCase):
    @patch("kosha.ask.chat_json")
    def test_edit(self, chat):
        chat.return_value = (dict(PLAN, budget=80), 50)
        reply = ask(dict(plan=PLAN, action="edit", message="Lower my limit"))
        self.assertEqual(reply["shopping"]["budget"], 80)
        self.assertEqual(chat.call_args.kwargs["model"], "sarvam-105b")
        self.assertEqual(PLAN["budget"], 100)

    @patch("kosha.ask.chat_json")
    def test_review_cant_modify(self, chat):
        chat.return_value = (dict(issues=["Check size"], items=[]), 70)
        reply = ask(dict(plan=PLAN, action="review", picks=[None]))
        self.assertEqual(chat.call_args.kwargs["model"], "gemma4")
        self.assertNotIn("items", reply)
        self.assertEqual(reply["issues"], ["Check size"])

    @patch("kosha.ask.chat_json")
    def test_invalid(self, chat):
        with self.assertRaises(ValueError):
            ask(dict(plan=PLAN, action="review", picks=[]))
        chat.assert_not_called()
        chat.return_value = (dict(PLAN, items=[dict(name="Milk",quantity="unknown")]), 20)
        with self.assertRaises(ValueError):
            ask(dict(plan=PLAN, action="edit",message="more"))

    @patch("kosha.ask.chat_json")
    def test_clarification(self, chat):
        chat.return_value = ({"question":"Which brand?"}, 10)
        self.assertEqual(ask(dict(plan=PLAN, action="edit", message="replace milk"))["question"], "Which brand?")

    @patch("kosha.ask.chat_json")
    def test_language_roundtrip(self, chat):
        from kosha.languages import LANGUAGES, SPOKEN
        from kosha.streaming import speech_params
        from urllib.parse import parse_qs
        self.assertEqual((len(LANGUAGES),len(SPOKEN)),(23,11))
        self.assertTrue(SPOKEN <= LANGUAGES.keys())
        for code in LANGUAGES:
            with self.subTest(code=code):
                chat.return_value = (dict(answer="Test response"), 12)
                response=ask(dict(action="edit",plan=PLAN,language=code,message="Why?",history=["hello"]))
                self.assertNotIn("shopping",response)
                self.assertEqual(response["language"],code)
                self.assertIn("hello",chat.call_args.args[0])
                params=parse_qs(speech_params("/ask/"+code))
                self.assertEqual(params["mode"],["transcribe"])
                self.assertEqual(params["language_code"],[code])
        self.assertEqual(parse_qs(speech_params("/"))["mode"],["translate"])
        self.assertEqual(parse_qs(speech_params("/ask/auto"))["language_code"],["unknown"])

    @patch("kosha.ask.chat_json")
    def test_auto_answer(self, chat):
        chat.return_value=({"answer":"\u0928\u092e\u0938\u094d\u0924\u0947","language":"hi-IN"},12)
        result=ask(dict(plan=PLAN,action="edit",message="Why?"))
        self.assertEqual(result["language"],"hi-IN")
        self.assertNotIn("shopping",result)
        with self.assertRaises(ValueError):
            ask(dict(plan=PLAN,action="edit",message="test",language="invalid"))

    def test_read_aloud_guard(self):
        from kosha.voice import speak
        with self.assertRaises(ValueError):
            speak("Test","ur-IN")

    @patch("kosha.ask.chat_json")
    def test_pending_confirmation(self, chat):
        chat.return_value = ({"decision": "apply"}, 8)
        body = dict(action="edit", plan=PLAN, message="go ahead")
        with self.assertRaises(ValueError):
            ask(body)
        body["pending"] = dict(PLAN, budget=80)
        self.assertEqual(ask(body)["decision"], "apply")
        self.assertIn('"budget": 80', chat.call_args.args[0])

    @patch("kosha.ask.chat_json")
    def test_edit_keeps_omitted_fields(self, chat):
        chat.return_value = (dict(items=[dict(name="Bread", quantity="1 pack")]), 12)
        reply = ask(dict(action="edit", plan=PLAN, message="replace milk with bread"))
        self.assertEqual(reply["shopping"]["budget"], 100)

    @patch("kosha.ask.chat_json")
    def test_no_prose_receipts(self, chat):
        for message, answer in [("Please put milk in", "Added milk."),
                                ("Remove milk please", "Done!"),
                                ("Can you add bread?", "Absolutely.")]:
            chat.return_value = (dict(answer=answer), 12)
            reply = ask(dict(action="edit", plan=PLAN, message=message))
            self.assertNotIn("answer", reply)
            self.assertIn("Nothing changed", reply["question"])
