from tests.helpers import make_agent


async def test_everything_is_private_to_its_owner(client, user, api_key):
    headers, _ = user
    agent = await make_agent(client, headers, api_key["id"])

    other = await client.post("/auth/signup", json={"username": "mallory_own", "password": "password123"})
    other_headers = {"Authorization": f"Bearer {other.json()['access_token']}"}

    assert (await client.get("/api-keys/", headers=other_headers)).json() == []
    assert (await client.get("/agents/", headers=other_headers)).json() == []
    assert (await client.get("/apps/", headers=other_headers)).json() == []
    assert (await client.get(f"/agents/{agent['id']}", headers=other_headers)).status_code == 404
    assert (await client.delete(f"/api-keys/{api_key['id']}", headers=other_headers)).status_code == 404

    # Another user's LLM connection can't be used either.
    response = await client.post("/agents/", headers=other_headers, json={
        "name": "x", "role": "r", "task": "t", "instructions": "i", "api_key_id": api_key["id"],
    })
    assert response.status_code == 400

    apps = (await client.get("/apps/", headers=headers)).json()
    assert [a["id"] for a in apps] == [agent["id"]]


async def test_secret_is_never_returned(client, user, api_key):
    headers, _ = user
    assert "secret_key" not in api_key
    assert api_key["secret_key_hint"].endswith("7890")

    # An empty secret on update keeps the stored one.
    response = await client.put(f"/api-keys/{api_key['id']}", headers=headers, json={
        "name": "Renamed", "provider_name": "openai", "model_name": "fake-model", "secret_key": "",
    })
    assert response.json()["secret_key_hint"].endswith("7890")
    assert response.json()["name"] == "Renamed"


async def test_deep_agent_links(client, user, api_key):
    headers, _ = user
    worker = await make_agent(client, headers, api_key["id"], name="Worker")
    deep = await make_agent(client, headers, api_key["id"], name="Planner", agent_type="deep",
                            sub_agents=[{"sub_agent_id": worker["id"]}])
    assert deep["sub_agents"][0]["sub_agent"]["name"] == "Worker"

    # A deep agent can't be a sub-agent, and an agent can't be its own sub-agent.
    response = await client.post("/agents/", headers=headers, json={
        "name": "Bad", "role": "r", "task": "t", "instructions": "i", "api_key_id": api_key["id"],
        "agent_type": "deep", "sub_agents": [{"sub_agent_id": deep["id"]}],
    })
    assert response.status_code == 400
    body = {k: deep[k] for k in ("name", "role", "task", "instructions", "api_key_id", "agent_type")}
    response = await client.put(f"/agents/{deep['id']}", headers=headers, json=body | {"sub_agents": [{"sub_agent_id": deep["id"]}]})
    assert response.status_code == 400

    # A worker that a deep agent uses can't be deleted.
    assert (await client.delete(f"/agents/{worker['id']}", headers=headers)).status_code == 409


async def test_orchestrator_saves_designer_layout_and_skills(client, user, api_key):
    headers, _ = user
    worker = await make_agent(client, headers, api_key["id"], name="Designer Worker")
    skill = (await client.post("/skills/", headers=headers, json={"name": "house-rules", "description": "Rules"})).json()
    layout = {"nodes": {"root": {"x": 10, "y": 20}, f"agent:{worker['id']}": {"x": 30, "y": 200}}}
    body = {"name": "Canvas", "description": "d", "instructions": "i", "api_key_id": api_key["id"],
            "agents": [{"agent_id": worker["id"]}], "skills": [{"skill_id": skill["id"]}], "layout": layout}
    created = (await client.post("/orchestrators/", headers=headers, json=body)).json()
    assert created["layout"] == layout
    assert created["skills"][0]["skill"]["name"] == "house-rules"

    moved = layout | {"nodes": {**layout["nodes"], "root": {"x": 99, "y": 1}}}
    updated = (await client.put(f"/orchestrators/{created['id']}", headers=headers, json=body | {"layout": moved, "skills": []})).json()
    assert updated["layout"]["nodes"]["root"] == {"x": 99, "y": 1}
    assert updated["skills"] == []
    assert [a["agent_id"] for a in updated["agents"]] == [worker["id"]]


async def test_apps_list_the_tiles_to_show(client, user, api_key):
    headers, _ = user
    agents = [await make_agent(client, headers, api_key["id"], name=name) for name in ("One", "Two")]
    created = (await client.post("/orchestrators/", headers=headers, json={
        "name": "Lead", "instructions": "Coordinate.", "publish_as_app": True, "api_key_id": api_key["id"],
        "agents": [{"agent_id": a["id"]} for a in agents], "skills": [],
    })).json()

    apps = {a["id"]: a for a in (await client.get("/apps/", headers=headers)).json()}
    assert apps[created["id"]]["tile"] is None
    assert sorted(apps[created["id"]]["agent_icons"]) == sorted(a["icon"] for a in agents)
    assert [apps[a["id"]]["tile"] for a in agents] == [a["icon"] for a in agents]
