import json


def parse_sse(text: str) -> list[tuple[str, object]]:
    events = []
    for block in text.strip().split("\n\n"):
        event, data = None, None
        for line in block.splitlines():
            if line.startswith("event: "):
                event = line[7:]
            elif line.startswith("data: "):
                data = json.loads(line[6:])
        if event:
            events.append((event, data))
    return events


async def run(client, headers, thread_id, assistant_id, text=None, command=None, modes=("values", "messages-tuple")):
    body = {"assistant_id": assistant_id, "stream_mode": list(modes)}
    if command is not None:
        body["command"] = command
    else:
        body["input"] = {"messages": [{"type": "human", "content": text}]}
    response = await client.post(f"/chat/threads/{thread_id}/runs/stream", headers=headers, json=body)
    assert response.status_code == 200, response.text
    return parse_sse(response.text)


def last_values(events):
    values = [data for event, data in events if event == "values" and "messages" in data]
    return values[-1] if values else None


async def make_agent(client, headers, api_key_id, **overrides):
    body = {
        "name": "Helper", "description": "Answers questions", "role": "Assistant", "task": "Help",
        "instructions": "Be brief", "api_key_id": api_key_id, "publish_as_app": True,
    } | overrides
    response = await client.post("/agents/", headers=headers, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def ask(agent: dict) -> str:
    """The tool a team's lead hands work to this agent with."""
    return f"ask_{key(agent)}"


def key(agent: dict) -> str:
    """What an agent goes by inside a graph."""
    return "agent_" + agent["id"].replace("-", "")[-12:]
