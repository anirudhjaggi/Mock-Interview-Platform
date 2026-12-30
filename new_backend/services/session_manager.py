from typing import Any

# Global active sessions store for websockets and calls
active_sessions: dict[int, dict[str, Any]] = {}
