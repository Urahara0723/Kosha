import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
from kosha import sarvam_tools as tools, streaming, studio

try:
    import httpx
    from sarvamai import SarvamAI
except ImportError:
    SarvamAI = None


class ToolsTests(unittest.TestCase):
    def test_widget_never_uses_private_key(self):
        with patch.object(tools, "setting", return_value="same"):
            self.assertEqual(tools.widget_config(), {})
        with patch.object(tools, "setting", side_effect=lambda k: "private" if k in ("MINDCASE_API_KEY", "KOSHA_WIDGET_ORG_ID") else k):
            self.assertEqual(tools.widget_config(), {})

    def test_private_voice_proxy(self):
        with patch.object(tools, "setting", side_effect=lambda k: "secret" if k=="KOSHA_VOICE_SERVER_KEY" else k):
            config = tools.widget_config()
            self.assertEqual(config["api-key"], "kosha-local")
            self.assertNotIn("secret", json.dumps(config))
            self.assertTrue(tools.voice_path(config).endswith("/apps/KOSHA_WIDGET_APP_ID/url"))

    def test_no_agent_without_configuration(self):
        with patch.object(tools,"setting",return_value=""), patch.object(tools,"agent_request") as call:
            with self.assertRaises(ValueError):
                tools.weekly_plan("milk")
            call.assert_not_called()

    def test_agent(self):
        with patch.object(tools,"setting",return_value="agent"), patch.object(tools,"agent_request",
                side_effect=[{"id":"a"},{"responseId":"b"},{"status":"completed"},
                             {"output":[{"parts":[{"type":"text","text":"Try oats."}]}]}]) as api:
            self.assertEqual(tools.weekly_plan("Milk")["text"],"Try oats.")
            self.assertEqual(api.call_count,4)

    def test_dictate_silence(self):
        client=MagicMock()
        client.recv.side_effect=[bytes(4096),"stop"]
        with patch.object(tools,"dictate") as send:
            self.assertIn("error",streaming.dictate_clip(client))
            send.assert_not_called()

    def test_dictate_stops_after_speech(self):
        client=MagicMock()
        client.recv.side_effect=[b"\x00\x08"*1024]+[bytes(4096)]*8
        with patch.object(tools,"dictate",return_value={"text":"Milk"}) as send:
            self.assertEqual(streaming.dictate_clip(client)["text"],"Milk")
            send.assert_called_once()

    def test_scan_invalid(self):
        with patch.object(tools,"sdk") as client:
            with self.assertRaises(ValueError):
                tools.scan(b"not jpeg","image/jpeg")
            client.assert_not_called()

    def test_dubbing(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(studio,"sdk") as context, patch.object(studio,"signed_request"):
            video=Path(tmp)/"demo.mp4"
            video.write_bytes(b"mock")
            api=context.return_value.__enter__.return_value.dubbing
            api.create.return_value.data.job_id="job1"
            self.assertEqual(studio.submit(video,"hi-IN","preset"),"job1")
            self.assertFalse(api.create.call_args.kwargs["voice_cloning"])
            api.start.assert_called_once()

    def test_signed_urls(self):
        with self.assertRaises(ValueError):
            studio.signed_request("https://api.sarvam.ai.example.org/private")


@unittest.skipUnless(SarvamAI,"Install requirements-voice.txt for SDK contract tests")
class SDKTests(unittest.TestCase):
    def setUp(self):
        self.calls=[]
        http=httpx.Client(transport=httpx.MockTransport(self.mock))
        self.addCleanup(http.close)
        client=SarvamAI(api_subscription_key="offline",httpx_client=http)
        ctx=patch.object(tools,"sdk")
        ctx.start().return_value.__enter__.return_value=client
        self.addCleanup(ctx.stop)

    def mock(self,req):
        path=req.url.path
        self.calls.append(path)
        if path=="/v2/dictate":
            self.assertIn(b"RIFF",req.content)
            self.assertIn(b"Country Delight",req.content)
            self.assertIn(b"translit",req.content)
            self.assertIn(b"sounds_like",req.content)
            self.assertIn(b"kheer",req.content)
            data=dict(request_id="id",model="mock",transcript="milk",text="Milk",corrections=[],usage=dict(audio_duration_s=1,words=1))
        elif path=="/translate":
            self.assertEqual(json.loads(req.content)["model"],"mayura:v1")
            data=dict(translated_text="doodh",source_language_code="en-IN")
        elif path=="/transliterate":
            data=dict(transliterated_text="doodh",source_language_code="hi-IN")
        elif path=="/text-lid":
            data=dict(language_code="hi-IN",script_code="Deva")
        elif path=="/doc-ai/v1/job/parse":
            data=dict(job_id="j1",status="pending",run_id="r")
        elif path.endswith("/j1/status"):
            data=dict(job_id="j1",status="completed",usage={},created_at="now",updated_at="now")
        elif path.endswith("/j1/results"):
            data=dict(type="digitise",job_id="j1",status="completed",usage={},
                      documents=[dict(pages=[dict(blocks=[dict(text="Milk 1L")])])])
        else:
            raise AssertionError(path)
        return httpx.Response(200,json=data)

    def test_clip(self):
        self.assertEqual(tools.dictate(bytes(32000))["text"],"Milk")

    def test_language(self):
        self.assertEqual(tools.translate("milk","hi-IN",True)["text"],"doodh")
        self.assertEqual(tools.tool("/detect",b'{"text":"doodh"}',"application/json")["text"],"Hindi")

    @patch.object(tools,"chat_json",return_value=({"list":"1L Milk"},0))
    def test_receipt(self,model):
        self.assertEqual(tools.scan(b"\xff\xd8\xffmock","image/jpeg")["text"],"1L Milk")
        self.assertEqual(model.call_args.args[0],"Milk 1L")


class ShoppingSpeechTests(unittest.TestCase):
    def display(self, raw, clean, degraded=None):
        from types import SimpleNamespace
        return tools.shopping_transcript(SimpleNamespace(transcript=raw, text=clean, degraded=degraded))["text"]

    def test_mixed_script(self):
        raw = "\u092f\u0947 Amul \u0915\u093e \u0915\u0940\u0930 \u0914\u0930 \u092e\u0941\u091d\u0947 \u091a\u093e\u0939\u093f\u090f \u090f\u0915 \u091a\u0949\u0915\u0932\u0947\u091f\u0964"
        expected = "Ye Amul ka kheer aur mujhe chahiye ek chocolate."
        self.assertEqual(self.display(raw, expected), expected)
        self.assertEqual(self.display("Ye Amul ka keer aur mujhe chahiye ek chocolate", expected), expected)

    def test_preserve_intent(self):
        for raw,clean in [("\u090f\u0915 chocolate", "do chocolate"), ("2 kheera", "2 kheer"), ("Dairy Milk", "Aashirvaad"),
                          ("do packet bread", "ek packet bread"), ("1.5 L milk", "15 L milk"),
                          ("milk nahi chahiye", "milk chahiye"), ("under 500", "under 5000"),
                          ("Amul \u0928\u0939\u0940\u0902", "Amul"), ("2 \u0932\u0940\u091f\u0930", "3 litre")]:
            self.assertEqual(self.display(raw,clean),raw)

    def test_filler_and_degraded(self):
        self.assertEqual(self.display("umm ek chocolate", "Ek chocolate."), "Ek chocolate.")
        self.assertEqual(self.display("milk","Milk.","timeout"),"milk")
