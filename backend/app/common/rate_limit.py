from collections import defaultdict, deque
import time
from typing import Callable
from fastapi import HTTPException, Request, status

_REQUEST_WINDOWS: dict[tuple[str, str], deque[float]] = defaultdict(deque)


def reset_rate_limits() -> None:
    """Clear in-memory rate-limit counters (used between tests)."""
    _REQUEST_WINDOWS.clear()


def rate_limit(scope: str, max_requests: int = 20, window_seconds: int = 60) -> Callable[[Request], None]:
    """Sliding-window in-memory rate limiter dependency per client IP and scope."""
    # shortcut: in-memory deque resets per worker process; swap to Redis if multi-worker scaling is needed
    def _dependency(request: Request) -> None:
        forwarded = request.headers.get("x-forwarded-for", "")
        client_ip = forwarded.split(",")[0].strip() if forwarded else (request.client.host if request.client else "unknown")
        key = (scope, client_ip)
        now = time.monotonic()
        cutoff = now - window_seconds
        window = _REQUEST_WINDOWS[key]
        while window and window[0] <= cutoff:
            window.popleft()
        if len(window) >= max_requests:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Terlalu banyak permintaan. Silakan coba lagi nanti.",
            )
        window.append(now)

    return _dependency
