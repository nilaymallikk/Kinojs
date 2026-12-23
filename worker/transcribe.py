# /// script
# requires-python = ">=3.11,<3.14"
# dependencies = ["faster-whisper==1.2.1"]
# ///
"""Stream timed words over stdout. No media leaves the machine."""
import json
import sys
from faster_whisper import WhisperModel

model = WhisperModel(sys.argv[2], device="cpu", compute_type="int8", cpu_threads=4)
segments, info = model.transcribe(sys.argv[1], word_timestamps=True, vad_filter=True)
for s in segments:
    words = [{"word": w.word, "start": w.start, "end": w.end} for w in s.words]
    print(json.dumps({"progress": s.end / max(0.01, info.duration), "words": words}), flush=True)
