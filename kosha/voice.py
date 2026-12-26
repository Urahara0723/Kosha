"""Short voice requests, kept in memory only."""
import json
from secrets import token_hex
from urllib import request, error
from .intent import key, NoRedirect

TYPES = {"audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg", "audio/wav": "wav"}


def transcribe(audio, mime):
    ext = TYPES[mime]
    signatures = {"webm": bytes.fromhex("1a45dfa3"), "ogg": b"OggS", "wav": b"RIFF"}
    valid = audio[4:8] == b"ftyp" if ext == "m4a" else audio.startswith(signatures[ext])
    if not valid:
        raise ValueError("Invalid recording. Please record again.")
    boundary = token_hex(24)
    prefix = f'--{boundary}\r\nContent-Disposition: form-data; name='
    fields = {"model": "saaras:v4", "mode": "codemix"}
    head = ''.join(f'{prefix}"{k}"\r\n\r\n{v}\r\n' for k, v in fields.items())
    head += f'{prefix}"file"; filename="list.{ext}"\r\nContent-Type: {mime}\r\n\r\n'
    body = head.encode() + audio + f'\r\n--{boundary}--\r\n'.encode()
    req = request.Request("https://api.sarvam.ai/speech-to-text", data=body,
                          headers={"api-subscription-key": key(),
                                   "Content-Type": "multipart/form-data; boundary=" + boundary})
    try:
        with request.build_opener(NoRedirect).open(req, timeout=20) as resp:
            text = json.load(resp).get("transcript")
    except error.HTTPError as exc:
        raise RuntimeError(f"Saaras returned HTTP {exc.code}. Check access and credits.") from None
    except (OSError, ValueError, AttributeError):
        raise RuntimeError("Could not transcribe. Try again or type your list.") from None
    if not isinstance(text, str) or not 1 <= len(text.strip()) <= 370:
        raise ValueError("Try a shorter, clearer recording or type your list.")
    return text.strip()
