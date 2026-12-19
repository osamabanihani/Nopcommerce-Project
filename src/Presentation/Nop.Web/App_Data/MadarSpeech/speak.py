"""One local Arabic synthesis request; stdin JSON, stdout WAV. No audio/text persistence."""
import io
import json
import sys
import wave
from pathlib import Path
from piper_tts import PiperVoice

payload = json.loads(sys.stdin.buffer.read().decode("utf-8"))
text = payload.get("text", "").strip()
if not text or len(text) > 1000:
    raise ValueError("Invalid speech request")
voice = PiperVoice.load(Path(__file__).with_name("ar_JO-kareem-medium.onnx"), config_path=Path(__file__).with_name("voice-settings.txt"))
audio = io.BytesIO()
with wave.open(audio, "wb") as wav:
    voice.synthesize_wav(text, wav)
sys.stdout.buffer.write(audio.getvalue())
