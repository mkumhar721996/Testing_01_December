import httpx


def test_system_reachable(url: str, timeout: float) -> bool:
    """True when the test system answers with any HTTP response. Never sees credentials."""
    if not url:
        return False
    try:
        httpx.get(url, timeout=timeout, follow_redirects=False)
    except (httpx.HTTPError, OSError):
        return False
    return True
