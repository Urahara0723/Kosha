"""Loopback-only voice relay. Never expose provider credentials to the browser."""
import base64
import io
import json
import time
import wave
from urllib.parse import urlencode
from threading import Thread
from .intent import key
from .languages import LANGUAGES


def refine(parts, display=None):
    """Return the speech provider's English text without another model rewrite."""
    return " ".join(parts).strip()


def packet(pcm):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav:
        wav.setparams((1, 2, 16000, 0, "NONE", ""))
        wav.writeframes(pcm)
    return json.dumps({"audio": {"data": base64.b64encode(buf.getvalue()).decode(),
                                 "sample_rate": 16000, "encoding": "audio/wav"}})


def relay(client, upstream):
    deadline = time.monotonic() + 24
    parts = []
    remaining = 16000 * 2 * 16
    stopping = False
    pending = True
    while time.monotonic() < deadline:
        if not stopping:
            try:
                chunk = client.recv(timeout=.08)
            except TimeoutError:
                chunk = None
            if chunk == "stop":
                stopping = True
                deadline = time.monotonic() + (4 if pending else .45)
                upstream.send(packet(bytes(38400)))
            elif chunk is not None:
                if not isinstance(chunk, bytes) or len(chunk) % 2 or len(chunk) > remaining:
                    return
                remaining -= len(chunk)
                upstream.send(packet(chunk))
        try:
            event = json.loads(upstream.recv(timeout=.1 if stopping else 0))
        except TimeoutError:
            continue
        data = event.get("data") or {}
        if event.get("type") == "error":
            raise RuntimeError("stream rejected")
        if isinstance(data, dict):
            text = data.get("transcript", "").strip() if data.get("transcript") else ""
            signal = data.get("signal_type") or event.get("type","").upper()
            if signal in ("START_SPEECH", "SPEECH_START"):
                pending = True
            if text:
                pending = False
                if stopping:
                    deadline = time.monotonic() + .45
                parts.append(text)
                client.send('{"segment":true}')
            if signal in ("START_SPEECH","END_SPEECH","SPEECH_START","SPEECH_END"):
                client.send(json.dumps({"speaking": signal in ("START_SPEECH","SPEECH_START")}))
    final = {"done": True}
    final["text"] = refine(parts, final)
    return final


def voice_error(exc):
    """Expose actionable diagnostics without returning headers, keys or audio."""
    status = getattr(getattr(exc, "response", None), "status_code", None)
    if status in (401, 403):
        return f"Voice access denied (HTTP {status}). Check the Sarvam key and speech permissions."
    if status == 429:
        return "Sarvam voice limit reached (HTTP 429). Check your quota or try later."
    if status == 402:
        return "Sarvam reported a billing issue (HTTP 402). Check your credits."
    if status:
        return f"Voice connection rejected (HTTP {status}). Check the server terminal."
    if isinstance(exc, TimeoutError):
        return "Sarvam voice connection timed out. Try again or type your list."
    if isinstance(exc, OSError):
        return "Cannot reach Sarvam voice from this server. Check network access to api.sarvam.ai."
    if isinstance(exc, RuntimeError) and "SARVAM_API_KEY" in str(exc):
        return "Set SARVAM_API_KEY in Kosha's .env file and restart."
    if isinstance(exc, RuntimeError) and str(exc) == "stream rejected":
        return "Sarvam rejected the audio stream. Try a shorter recording."
    return f"Voice stream interrupted ({type(exc).__name__}). You can still type your list."


def speech_params(path):
    chat = path.startswith("/ask/")
    language = path.split("/")[-1]
    return urlencode(dict(model="saaras:v4", mode="transcribe" if chat else "translate",
                          language_code=language if chat and language in LANGUAGES else "unknown",
                          sample_rate=16000, input_audio_codec="wav", vad_signals="true",
                          high_vad_sensitivity="false"))


def dictate_clip(client):
    from .sarvam_tools import dictate
    from array import array
    parts = bytearray()
    silent = 0
    speech = False
    client.send('{"ready":true}')
    deadline = time.monotonic()+20
    while time.monotonic()<deadline:
        chunk = client.recv(timeout=5)
        if chunk == "stop":
            break
        if not isinstance(chunk, bytes) or not chunk or len(chunk)%2 or len(parts)+len(chunk)>512000:
            return
        parts.extend(chunk)
        samples = array("h", chunk)
        if sum(x*x for x in samples)/len(samples)>180**2:
            speech=True
            silent=0
        else:
            silent+=len(chunk)
        if speech and silent>=32000:
            break
    if not speech:
        return {"error":"No clear speech detected. Try speaking closer to the microphone."}
    client.send('{"processing":true}')
    return dictate(bytes(parts))


def start(port, busy, *, public_origin=None):
    from websockets.sync.server import serve
    from websockets.sync.client import connect


    def handle(client):
        if not busy.acquire(False):
            client.send('{"error":"Another request is running. Try again."}')
            return
        held = True
        try:
            if client.request.path == "/dictate":
                result = dictate_clip(client)
                busy.release()
                held = False
                if result:
                    client.send(json.dumps(result))
                return
            params = speech_params(client.request.path)
            with connect("wss://api.sarvam.ai/speech-to-text/ws?" + params,
                         additional_headers={"api-subscription-key": key()},
                         open_timeout=7, close_timeout=1) as upstream:
                client.send('{"ready":true}')
                result = relay(client, upstream)
                # The browser can submit /ask as soon as it receives "done".
                # Hand off before sending it, without waiting for upstream close.
                if result is None:
                    return
                busy.release()
                held = False
                client.send(json.dumps(result))
        except Exception as exc:
            if not held:
                return
            message = voice_error(exc)
            print("Voice connection:", type(exc).__name__, message, flush=True)
            if client.close_code is None:
                client.send(json.dumps({"error":message}))
        finally:
            if held:
                busy.release()

    server = serve(handle, "127.0.0.1", 8766 if public_origin else 0, max_size=8192, close_timeout=1,
                   origins=[public_origin] if public_origin else [f"http://{host}:{port}" for host in ("localhost","127.0.0.1")])
    Thread(target=server.serve_forever, daemon=True).start()
    return server.socket.getsockname()[1]
