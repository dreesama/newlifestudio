#!/usr/bin/env python3
"""
Offline Speech-to-Text Subtitle Generator for New Life Broadcast Studio Reels.
Uses locally installed faster-whisper (with cached medium.en offline model when present)
to produce exact timestamped broadcast subtitle cues from what the speaker actually said.
"""
import json
import os
import sys
import wave
import numpy as np
from faster_whisper import WhisperModel


def load_wav_float32(wav_path: str) -> np.ndarray:
    with wave.open(wav_path, "rb") as wf:
        frames = wf.readframes(wf.getnframes())
        audio = np.frombuffer(frames, dtype=np.int16).astype(np.float32) / 32768.0
        if wf.getnchannels() > 1:
            audio = audio.reshape(-1, wf.getnchannels()).mean(axis=1)
        return audio


def find_cached_model():
    hf_hub = os.path.expanduser("~/.cache/huggingface/hub")
    # Prefer already-cached offline models in priority order (zero download needed!)
    preferred = [
        ("medium.en", "models--Systran--faster-whisper-medium.en"),
        ("small", "models--Systran--faster-whisper-small"),
        ("base.en", "models--Systran--faster-whisper-base.en"),
        ("base", "models--Systran--faster-whisper-base"),
        ("tiny.en", "models--Systran--faster-whisper-tiny.en"),
    ]
    for model_name, folder in preferred:
        if os.path.isdir(os.path.join(hf_hub, folder)):
            return model_name, True
    return "base", False


def group_words_into_cues(segments, max_words=7, max_chars=46):
    cues = []
    idx = 0
    for seg in segments:
        words = getattr(seg, "words", None)
        if words and len(words) > 0:
            buf = []
            buf_start = None
            buf_end = None
            for w in words:
                token = (w.word or "").strip()
                if not token:
                    continue
                if buf_start is None:
                    buf_start = float(w.start)
                # Flush on long pause (> 0.55s)
                if buf and buf_end is not None and (float(w.start) - buf_end) > 0.55:
                    text = " ".join(buf).strip()
                    if text:
                        idx += 1
                        cues.append(
                            {
                                "id": f"stt-{idx}",
                                "startSec": round(max(0.0, buf_start), 2),
                                "endSec": round(max(buf_start + 0.35, buf_end), 2),
                                "text": text,
                            }
                        )
                    buf = []
                    buf_start = float(w.start)

                buf.append(token)
                buf_end = float(w.end)
                joined = " ".join(buf)
                ends_sentence = token.endswith((".", "!", "?", ";"))
                if len(buf) >= max_words or len(joined) >= max_chars or ends_sentence:
                    idx += 1
                    cues.append(
                        {
                            "id": f"stt-{idx}",
                            "startSec": round(max(0.0, buf_start), 2),
                            "endSec": round(max(buf_start + 0.35, buf_end), 2),
                            "text": joined,
                        }
                    )
                    buf = []
                    buf_start = None
                    buf_end = None
            if buf and buf_start is not None and buf_end is not None:
                idx += 1
                cues.append(
                    {
                        "id": f"stt-{idx}",
                        "startSec": round(max(0.0, buf_start), 2),
                        "endSec": round(max(buf_start + 0.35, buf_end), 2),
                        "text": " ".join(buf).strip(),
                    }
                )
        else:
            text = (seg.text or "").strip()
            if text:
                idx += 1
                cues.append(
                    {
                        "id": f"stt-{idx}",
                        "startSec": round(max(0.0, float(seg.start)), 2),
                        "endSec": round(max(float(seg.start) + 0.4, float(seg.end)), 2),
                        "text": text,
                    }
                )
    return cues


def transcribe(audio_path: str, language: str = ""):
    model_name, is_cached = find_cached_model()
    model = WhisperModel(
        model_name,
        device="cpu",
        compute_type="int8",
        local_files_only=is_cached,
    )
    lang_arg = language.strip() if language and not model_name.endswith(".en") else None
    audio_np = load_wav_float32(audio_path)
    segments_gen, info = model.transcribe(
        audio_np,
        language=lang_arg,
        beam_size=2,
        vad_filter=True,
        vad_parameters={"min_silence_duration_ms": 350},
        word_timestamps=True,
    )
    segments = list(segments_gen)
    cues = group_words_into_cues(segments)
    full_text = " ".join((s.text or "").strip() for s in segments).strip()
    return {
        "ok": True,
        "model": model_name,
        "offline": is_cached,
        "language": getattr(info, "language", "en"),
        "cues": cues,
        "fullText": full_text,
    }


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(json.dumps({"ok": False, "error": "Usage: transcribe_clip.py <wavPath> [lang]"}))
        sys.exit(1)
    audio_file = sys.argv[1]
    lang = sys.argv[2] if len(sys.argv) >= 3 else ""
    try:
        res = transcribe(audio_file, lang)
        print(json.dumps(res))
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}))
        sys.exit(1)
