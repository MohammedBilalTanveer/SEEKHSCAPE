"""Request guard (plain ASGI): body size, request id, security headers and one access-log line without any content."""
from __future__ import annotations

import contextlib
import json
import logging
import re
import time
import uuid

from starlette.types import ASGIApp, Message, Receive, Scope, Send

log = logging.getLogger("seekhscape.http")

MAX_BODY_BYTES = 64 * 1024
_REQUEST_ID = re.compile(r"^[A-Za-z0-9_-]{8,64}$")
_DOCS = ("/api/docs", "/api/openapi.json")

HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"no-referrer"),
]
CSP = (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'")


class _TooLarge(Exception):
    pass


class RequestGuard:
    def __init__(self, app: ASGIApp, max_body: int = MAX_BODY_BYTES) -> None:
        self.app = app
        self.max_body = max_body

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        headers = dict(scope["headers"])
        given = headers.get(b"x-request-id", b"").decode("latin-1")
        request_id = given if _REQUEST_ID.match(given) else uuid.uuid4().hex[:16]
        started = time.perf_counter()
        status = 500
        sent = False
        read = 0
        too_large = False

        async def send_wrapped(message: Message) -> None:
            nonlocal status, sent
            if too_large and not sent and message.get("status") != 413:
                return  # the framework turns the broken read into its own 400: the 413 below replaces it
            if message["type"] == "http.response.start":
                sent = True
                status = message["status"]
                extra = [*HEADERS, (b"x-request-id", request_id.encode())]
                if not scope["path"].startswith(_DOCS):  # the API docs page needs its own scripts
                    extra.append(CSP)
                message = {**message, "headers": [*message.get("headers", []), *extra]}
            await send(message)

        async def receive_limited() -> Message:
            nonlocal read, too_large
            message = await receive()
            if message["type"] == "http.request":
                read += len(message.get("body", b""))
                if read > self.max_body:
                    too_large = True
                    raise _TooLarge
            return message

        async def refuse() -> None:
            body = json.dumps({"error": {"code": "PAYLOAD_TOO_LARGE", "message": "That message is too large"}}).encode()
            await send_wrapped({"type": "http.response.start", "status": 413,
                                "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())]})
            await send_wrapped({"type": "http.response.body", "body": body})

        try:
            length = headers.get(b"content-length", b"0")
            if length.isdigit() and int(length) > self.max_body:
                await refuse()
            else:
                with contextlib.suppress(_TooLarge):
                    await self.app(scope, receive_limited, send_wrapped)
                if too_large and not sent:
                    await refuse()
        finally:
            if scope["path"] != "/api/health":
                # Path and outcome only: never bodies, query strings, tokens or addresses.
                log.info("%s %s %s %.0fms id=%s", scope["method"], scope["path"], status, (time.perf_counter() - started) * 1000, request_id)
