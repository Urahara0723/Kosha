import unittest
from unittest.mock import patch
from kosha.streaming import refine
from kosha.products import product_terms


class VoiceCleanup(unittest.TestCase):
    @patch("kosha.intent.chat_json")
    def test_segments(self, model):
        model.return_value = ({"text": "Amul milk, please."}, 20)
        self.assertEqual(refine(["um Amul", "milk please"], {}), "um Amul milk please")
        model.assert_not_called()

    @patch("kosha.intent.chat_json")
    def test_guard(self, model):
        for response in ["500 milk", "200 milk", ""]:
            model.return_value = ({"text": response}, 20)
            self.assertEqual(refine(["200 \u0926\u0942\u0927"]), "200 \u0926\u0942\u0927")

    @patch("kosha.intent.chat_json", side_effect=RuntimeError)
    def test_fallback(self, model):
        self.assertEqual(refine([]), "")
        model.assert_not_called()
        self.assertEqual(refine(["milk  ,", "bread"]), "milk  , bread")

    def test_no_secondary_translation(self):
        display = {}
        self.assertEqual(refine(["Pasta for five"], display), "Pasta for five")
        self.assertEqual(display, {})

    @patch("kosha.intent.chat_json")
    def test_translate_plan(self, model):
        from kosha.intent import extract
        model.side_effect = [({"goal":"\u092a\u093e\u0938\u094d\u0924\u093e"}, 7),
                             ({"goal":"Pasta","language":"hi-IN"}, 4)]
        self.assertEqual(extract("pasta banana hai"), ({"goal":"Pasta","language":"en-IN"},11))

    def test_block_untranslated_store_search(self):
        from kosha.products import search
        with self.assertRaisesRegex(ValueError, "English"):
            search("\u092a\u093e\u0938\u094d\u0924\u093e", "110065")

    @patch("kosha.intent.chat_json")
    def test_bare_product_keeps_name(self, model):
        self.assertEqual(refine(["Dairy Milk"]), "Dairy Milk")
        model.assert_not_called()

    @patch("kosha.intent.chat_json")
    def test_reject_brand_swap(self, model):
        model.return_value = ({"text":"I want Aashirvaad"}, 20)
        self.assertEqual(refine(["I want Dairy Milk please"]), "I want Dairy Milk please")

    def test_product_terms(self):
        self.assertEqual(product_terms("Um, mujhe Dairy Milk chahiye."), "Dairy Milk")
        self.assertEqual(product_terms("Mother Dairy Milk"), "Mother Dairy Milk")

    @patch("kosha.intent.chat_json")
    def test_model_cannot_rewrite(self, model):
        model.return_value = ({"text":"Aashirvaad", "hindi":"wrong"}, 1)
        original = "Mujhe um Dairy Milk chahiye."
        display = {}
        self.assertEqual(refine([original], display), original)
        self.assertEqual(display, {})

    def test_voice_releases_before_browser_followup(self):
        import json
        from threading import BoundedSemaphore
        from types import SimpleNamespace
        from unittest.mock import MagicMock
        from kosha.streaming import start
        gate = BoundedSemaphore(1)
        client = MagicMock(request=SimpleNamespace(path="/ask/auto"))
        events = []

        def receive(raw):
            if json.loads(raw).get("done"):
                events.append(gate.acquire(False))

        client.send.side_effect = receive
        with patch("websockets.sync.server.serve") as serve, \
             patch("websockets.sync.client.connect"), patch("kosha.streaming.Thread"), \
             patch("kosha.streaming.key", return_value="test"), \
             patch("kosha.streaming.relay", return_value={"done": True, "text": "Remove olive oil"}):
            start(8765, gate)
            serve.call_args.args[0](client)
        self.assertEqual(events, [True])
        self.assertFalse(gate.acquire(False))  # Follow-up still owns its slot.
        gate.release()
