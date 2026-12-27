import json
from pathlib import Path

import pytest

from src.core.icons import ICONS, PATTERNS, pick_icon
from tests.helpers import make_agent

ORCHESTRATOR = {"description": "d", "instructions": "i"}


def test_the_web_app_has_the_same_presets():
    service = Path(__file__).resolve().parents[1] / "src/core/icon_presets.json"
    web = Path(__file__).resolve().parents[2] / "web/src/shared/brand/icon-presets.json"
    if not web.exists():
        pytest.skip("the web app isn't next to the service")
    assert json.loads(web.read_text()) == json.loads(service.read_text())


def test_starting_tiles_spread_the_colours():
    used: list[str] = []
    for _ in range(16):
        used.append(pick_icon(used))
    assert len(set(used)) == 16
    assert len({icon.split("-")[0] for icon in used[:8]}) == 8
    assert set(used) == set(PATTERNS)


async def test_agent_icon_is_picked_kept_and_changed(client, user, api_key):
    headers, _ = user
    first, second = [await make_agent(client, headers, api_key["id"], name=n) for n in ("A", "B")]
    assert first["icon"] in ICONS and second["icon"] in ICONS
    assert first["icon"].split("-")[0] != second["icon"].split("-")[0]

    body = {k: first[k] for k in ("name", "role", "task", "instructions", "api_key_id")}
    kept = (await client.put(f"/agents/{first['id']}", headers=headers, json=body)).json()
    assert kept["icon"] == first["icon"]
    changed = (await client.put(f"/agents/{first['id']}", headers=headers, json=body | {"icon": "teal-search"})).json()
    assert changed["icon"] == "teal-search"
    assert (await client.put(f"/agents/{first['id']}", headers=headers, json=body | {"icon": "x-y"})).status_code == 422


async def test_team_icon_is_optional(client, user, api_key):
    headers, _ = user
    body = ORCHESTRATOR | {"name": "Team", "api_key_id": api_key["id"]}
    team = (await client.post("/orchestrators/", headers=headers, json=body)).json()
    assert team["icon"] is None
    url = f"/orchestrators/{team['id']}"
    assert (await client.put(url, headers=headers, json=body | {"icon": "sand-people"})).json()["icon"] == "sand-people"
    assert (await client.put(url, headers=headers, json=body | {"icon": None})).json()["icon"] is None
