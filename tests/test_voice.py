import io
import unittest
from unittest.mock import patch
from kosha.voice import transcribe


class VoiceTests(unittest.TestCase):
    @patch("kosha.voice.key", return_value="test")
    @patch("kosha.voice.request.build_opener")
    def test_voice(self, opener, key):
        audio = bytes.fromhex("1a45dfa3") + b"sample"
        transport = opener.return_value.open
        transport.return_value = io.BytesIO(b'{"transcript":" Amul doodh "}')
        self.assertEqual(transcribe(audio, "audio/webm"), "Amul doodh")
        req = transport.call_args.args[0]
        for part in [audio, b"saaras:v4", b"translate", b'name="file"']:
            self.assertIn(part, req.data)

    def test_invalid(self):
        with self.assertRaises(ValueError):
            transcribe(b"not audio", "audio/webm")

    @patch("kosha.voice.key", return_value="test")
    @patch("kosha.voice.request.build_opener")
    def test_empty(self, opener, key):
        opener.return_value.open.return_value = io.BytesIO(b'{"transcript":""}')
        with self.assertRaises(ValueError):
            transcribe(b"OggSsample", "audio/ogg")
