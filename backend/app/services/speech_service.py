"""Chirag's natural voice: OpenAI text-to-speech over httpx. Optional; without it the browser's own voice speaks.

The key stays on the server. Nothing is stored on disk and no text is logged. Because the text comes from the browser (tours
are composed there), spending is limited three ways: a short text per request, a number of characters per address and hour,
and a number of characters per day for everybody. Repeated lines come from a memory cache and cost nothing.
"""
from __future__ import annotations

import hashlib
import time
from collections import OrderedDict, deque

import httpx

from app.core.config import Settings

URL = "https://api.openai.com/v1/audio/speech"
CACHE_BYTES = 24 * 1024 * 1024
MAX_AUDIO_BYTES = 4 * 1024 * 1024

STYLE = ("Voice: a warm, lively young teacher from India, talking to one curious student. Delivery: natural and conversational, like speaking and not reading aloud; "
         "unhurried, with small pauses and gentle enthusiasm. Pronounce Indian names correctly. Language: ")
LANGUAGE = {
    "en": "English with a light, natural Indian accent.",
    "hi": "everyday Hindi, like a native speaker. Say English science words as Indian students do.",
    "hinglish": "Hinglish: read the Latin letters as everyday Hindi mixed with English, like a native speaker.",
    "kn": "everyday Kannada, like a native speaker.",
    "ta": "everyday Tamil, like a native speaker.",
    "te": "everyday Telugu, like a native speaker.",
}


class SpeechUnavailable(Exception):
    """Over budget, provider error, or not configured. The browser's voice takes over."""


class _Characters:
    """Characters spent per address and hour, and in total per day. In memory: reset on restart."""

    def __init__(self) -> None:
        self.clear()

    def clear(self) -> None:
        self._by: OrderedDict[str, deque[tuple[float, int]]] = OrderedDict()
        self._day: deque[tuple[float, int]] = deque()

    @staticmethod
    def _spent(q: deque[tuple[float, int]], window: float, now: float) -> int:
        while q and now - q[0][0] > window:
            q.popleft()
        return sum(n for _, n in q)

    def take(self, address: str, n: int, per_hour: int, per_day: int) -> bool:
        now = time.monotonic()
        mine = self._by.setdefault(address, deque())
        self._by.move_to_end(address)
        while len(self._by) > 5000:
            self._by.popitem(last=False)
        if self._spent(mine, 3600, now) + n > per_hour or self._spent(self._day, 86400, now) + n > per_day:
            return False
        mine.append((now, n))
        self._day.append((now, n))
        return True


class _Cache:
    def __init__(self) -> None:
        self.clear()

    def clear(self) -> None:
        self._items: OrderedDict[str, bytes] = OrderedDict()
        self._size = 0

    def get(self, key: str) -> bytes | None:
        audio = self._items.get(key)
        if audio is not None:
            self._items.move_to_end(key)
        return audio

    def put(self, key: str, audio: bytes) -> None:
        if key in self._items:
            return
        self._items[key] = audio
        self._size += len(audio)
        while self._size > CACHE_BYTES:
            self._size -= len(self._items.popitem(last=False)[1])


CHARACTERS = _Characters()
CACHE = _Cache()


async def synthesise(text: str, language: str, address: str, s: Settings, client: httpx.AsyncClient | None = None) -> bytes:
    if not s.natural_voice_available:
        raise SpeechUnavailable("not configured")
    text = " ".join(text.split())
    key = hashlib.sha256("|".join((s.tts_model, s.tts_voice, language, text)).encode()).hexdigest()
    cached = CACHE.get(key)
    if cached is not None:
        return cached
    if not CHARACTERS.take(address, len(text), s.tts_max_characters_per_hour_per_client, s.tts_max_characters_per_day):
        raise SpeechUnavailable("over budget")
    body = {"model": s.tts_model, "voice": s.tts_voice, "input": text, "instructions": STYLE + LANGUAGE[language], "response_format": "mp3"}
    own = client is None
    client = client or httpx.AsyncClient()
    try:
        r = await client.post(URL, json=body, headers={"Authorization": f"Bearer {s.openai_api_key}"}, timeout=s.tts_timeout_seconds)
    except httpx.HTTPError as e:
        raise SpeechUnavailable(type(e).__name__) from None
    finally:
        if own:
            await client.aclose()
    if r.status_code != 200 or not r.headers.get("content-type", "").startswith("audio/") or not 0 < len(r.content) <= MAX_AUDIO_BYTES:
        raise SpeechUnavailable(f"http {r.status_code}")
    CACHE.put(key, r.content)
    return r.content
