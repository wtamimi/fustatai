"""The preset tiles people pick as an icon for an agent or a team, as "<colour>-<motif>".

The web app draws them from the same list (src/web/src/shared/brand/icon-presets.json).
"""
import json
from collections import Counter
from pathlib import Path
from typing import Iterable

_PRESETS = json.loads(Path(__file__).with_name("icon_presets.json").read_text())
PATTERNS: list[str] = _PRESETS["patterns"]
ICONS = frozenset(PATTERNS + _PRESETS["symbols"])


def check_icon(value: str | None) -> str | None:
    if value is not None and value not in ICONS:
        raise ValueError("Unknown icon")
    return value


def pick_icon(used: Iterable[str | None]) -> str:
    """A starting tile for an agent nobody picked one for: the colour the owner uses least."""
    icons = Counter(icon for icon in used if icon)
    colours = Counter()
    for icon, count in icons.items():
        colours[icon.split("-")[0]] += count
    return min(PATTERNS, key=lambda icon: (colours[icon.split("-")[0]], icons[icon], PATTERNS.index(icon)))
