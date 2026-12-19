> **Historical note / سجل تاريخي:** an earlier stage of the project; it may not match the current store. See `START-HERE.md`.

# Madar conversation and voice

Shared conversation layout now serves the floating assistant and full page. It includes message bubbles, product reply cards, quick prompts, optional budget/category fields, and Enter/Shift+Enter keyboard handling.

Explicit policy questions route to the appropriate store answer. Natural-language budgets work in Arabic and English, including Arabic numerals. Product retrieval retains the local embedding model.

Voice input uses browser recognition after disclosure and an explicit Start recording click. The transcript can be edited before sending. Recording does not submit automatically. Unsupported browsers and permission/service errors retain typing as a fallback.

Arabic reply audio is generated locally with Piper 1.9.2 and the Kareem ar_JO model. The response text is sent to the local store endpoint, which returns WAV without persisting audio. Reading can be stopped. English reading uses an available browser voice.

## Verification

- Final .NET build: zero warnings and errors. JavaScript syntax checks passed.
- Six real endpoint checks passed: delivery in both languages, coupon, CliQ, and natural-language 20 JOD product budgets in both languages.
- Local speech endpoint returned HTTP 200, audio/wav, 22,050 Hz, 258,604 bytes, and 5.86 seconds of sample audio. Generation took about 1.13 seconds.
- Empty/oversized speech requests and missing antiforgery tokens were rejected.
- Browser checks passed for replies, product cards, microphone disclosure/cancel, optional fields, Escape/focus restoration, mobile bounds, and Arabic playback/stop.
- Live microphone capture/transcription was not performed. It requires the user's microphone permission and a supported recognition service.

## Setup elsewhere

Run `tools/Setup-MadarSpeech.ps1` with Python 3.9 or newer; tested on Python 3.14. The voice model and settings are included under `Nop.Web/App_Data/MadarSpeech`. Configure `MadarSpeech:PythonPath` if Python is not on PATH. Ollama/embeddinggemma remains the product-search dependency.

## Sources

- [Browser speech recognition](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition): availability varies and recognition may use an online service.
- [Browser speech voices](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesis/getVoices).
- [Piper package](https://pypi.org/project/piper-tts/): GPL-3.0-or-later; COPYING included. Runtime installed separately through pip.
- [Kareem model and model card](https://huggingface.co/rhasspy/piper-voices/tree/main/ar/ar_JO/kareem/medium): model card and dataset reference included.
