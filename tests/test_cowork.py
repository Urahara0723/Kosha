import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from kosha import setup_cowork as cli, sarvam_tools as tools


class CoworkTests(unittest.TestCase):
    def test_deployment(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(cli, "ROOT", Path(tmp)), \
                patch.object(tools, "ROOT", Path(tmp)), patch.dict("os.environ", {cli.FIELD: ""}), \
                patch.object(cli, "agent_request", side_effect=[{"id":"abc"}, {}, {}]) as api:
            path = Path(tmp) / ".env"
            path.write_bytes(b"OTHER=value\r\nKOSHA_COWORK_AGENT_ID=\r\n")
            cli.setup()
            cli.setup()
            self.assertEqual(api.call_count, 3)
            self.assertEqual(path.read_bytes(), b"OTHER=value\r\nKOSHA_COWORK_AGENT_ID=abc\r\n")

    def test_task(self):
        with patch.object(tools,"setting",return_value="agent"), patch.object(
                tools,"agent_request",side_effect=[{"id":"a"},{"responseId":"b"},{"status":"completed"},
                {"output":[{"parts":[{"type":"text","text":"Try oats."}]}]}]) as api:
            with self.assertRaises(ValueError):
                tools.tool("/weekly",json.dumps(dict(text="Milk",task=" ")), "")
            api.assert_not_called()
            result = tools.tool("/weekly",json.dumps(dict(text="Milk",task="Plan breakfast")), "")
            self.assertEqual(result["text"],"Try oats.")
            prompt = api.call_args_list[1].args[1]["message"]["parts"][0]["text"]
            self.assertIn("Plan breakfast",prompt)
            self.assertIn("Milk",prompt)
