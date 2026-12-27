"""What the web app gets to see of a tool's saved settings.

Header values and environment values never leave the service. Keys also sit in addresses and arguments, so what
looks like one there is covered too. Everything covered reads SAVED, and sending SAVED back keeps what was saved,
as long as the tool still goes to the same place.
"""
import re
from typing import Any
from urllib.parse import urlsplit

SAVED = "••••••••"
SECRET_WORD = r"(?:key|token|secret|passw|pwd|auth|credential|bearer|signature)"
_FLAG = re.compile(rf"^-{{1,2}}[\w-]*{SECRET_WORD}[\w-]*$", re.IGNORECASE)  # --api-key, then the key
_ASSIGNED = re.compile(rf"^(.*?{SECRET_WORD}[\w.-]*\s*[=:]\s*)\S.*$", re.IGNORECASE | re.DOTALL)  # --token=…, API_KEY=…, Authorization: …
_ADDRESS = re.compile(r"^[a-z][a-z0-9+.-]*://", re.IGNORECASE)
# A long run of letters and digits, a UUID or a token: a key, not a word
_RANDOM = re.compile(r"(?<![A-Za-z0-9])(?=[A-Za-z]*\d)(?=\d*[A-Za-z])[A-Za-z0-9]{16,}|[0-9a-f]{8}(-[0-9a-f]{4}){3}-|^eyJ")
MAX_SHOWN = 2000


class SecretsNeeded(ValueError):
    """A saved secret was entered for another address or command, so it is not sent to the new one."""


def cover_address(address: str) -> str:
    try:
        parts = urlsplit(address)
    except ValueError:
        return SAVED
    host = parts.netloc
    if "@" in host:
        host = f"{SAVED}@{host.rsplit('@', 1)[1]}"
    path = "/".join(SAVED if _RANDOM.search(piece) else piece for piece in parts.path.split("/"))
    query = "&".join(f"{pair.split('=', 1)[0]}={SAVED}" if "=" in pair else SAVED for pair in parts.query.split("&")) if parts.query else ""
    return f"{parts.scheme}://{host}{path}" + (f"?{query}" if query else "") + (f"#{SAVED}" if parts.fragment else "")


def _cover_text(text: Any) -> Any:
    if not isinstance(text, str):
        return text if text is None or isinstance(text, (bool, int, float)) else SAVED
    if len(text) > MAX_SHOWN:
        return SAVED
    if _ADDRESS.match(text):
        return cover_address(text)
    if match := _ASSIGNED.match(text):
        return match.group(1) + SAVED
    # In a path only the piece that looks like a key is covered.
    return "/".join(SAVED if _RANDOM.search(piece) else piece for piece in text.split("/"))


def _cover_args(args: list) -> list:
    after_flag = [False] + [isinstance(arg, str) and bool(_FLAG.match(arg)) for arg in args]
    return [SAVED if secret else _cover_text(arg) for arg, secret in zip(args, after_flag)]


def cover(config: dict[str, Any]) -> dict[str, Any]:
    """The settings as the web app may see them."""
    covered = {}
    for name, value in config.items():
        if name in ("env", "headers") and isinstance(value, dict):
            covered[name] = dict.fromkeys(value, SAVED)
        elif name == "args" and isinstance(value, list):
            covered[name] = _cover_args(value)
        else:
            covered[name] = _cover_text(value)
    return covered


def _has_saved(value: Any) -> bool:
    if isinstance(value, dict):
        return any(_has_saved(v) for v in value.values())
    if isinstance(value, list):
        return any(_has_saved(v) for v in value)
    return isinstance(value, str) and SAVED in value


def uncover(new: dict[str, Any], old: dict[str, Any]) -> dict[str, Any]:
    """The settings to save: new, with everything covered in it taken from old."""
    if not _has_saved(new):
        return new
    seen = cover(old)
    if any(new.get(name) != seen.get(name) for name in ("url", "command", "args")):
        raise SecretsNeeded("Enter its keys again, wherever it shows dots: the address, the command or its arguments changed.")
    result = {}
    for name, value in new.items():
        if isinstance(value, dict) and isinstance(old.get(name), dict):
            result[name] = {k: old[name].get(k, v) if v == SAVED else v for k, v in value.items()}
        else:
            result[name] = old[name] if name in old and value == seen[name] else value
    if _has_saved(result):
        raise SecretsNeeded("Enter the values that show dots again: they weren't saved under these names.")
    return result
