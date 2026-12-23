import io
import zipfile

from tests.fakes import tool_call
from tests.helpers import last_values, make_agent, run

SKILL = {
    "name": "meeting-notes",
    "description": "Turn a meeting transcript into decisions and action items",
    "content": "# Meeting notes\n\n1. List decisions.\n2. List action items with owners.\n\nSee reference/template.md.",
    "files": {"reference/template.md": "## Decisions\n## Action items"},
}


async def test_skill_crud_and_skill_md(client, user):
    headers, _ = user
    created = await client.post("/skills/", headers=headers, json=SKILL)
    assert created.status_code == 200, created.text
    skill = created.json()

    assert (await client.post("/skills/", headers=headers, json=SKILL)).status_code == 409
    assert (await client.post("/skills/", headers=headers, json=SKILL | {"name": "Bad Name"})).status_code == 422
    assert (await client.post("/skills/", headers=headers, json=SKILL | {"name": "x", "files": {"../etc": "x"}})).status_code == 422

    md = (await client.get(f"/skills/{skill['id']}/skill-md", headers=headers)).text
    assert md.startswith("---\nname: meeting-notes\ndescription: Turn a meeting")
    assert "List action items" in md

    updated = await client.put(f"/skills/{skill['id']}", headers=headers, json=SKILL | {"description": "Summarize meetings"})
    assert updated.json()["description"] == "Summarize meetings"


async def test_import_zip(client, user):
    headers, _ = user
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        archive.writestr("pdf-tools/SKILL.md", "---\nname: pdf-tools\ndescription: Work with PDF files\n---\n\nUse the guide.")
        archive.writestr("pdf-tools/guide.md", "Guide text")
        archive.writestr("pdf-tools/scripts/extract.py", "print('never run')")
        archive.writestr("pdf-tools/logo.png", b"\x89PNG\x00\xff\xfe")
    response = await client.post("/skills/import", headers=headers,
                                  files={"file": ("pdf-tools.zip", buffer.getvalue(), "application/zip")})
    assert response.status_code == 200, response.text
    skill = response.json()
    assert skill["name"] == "pdf-tools"
    assert set(skill["files"]) == {"guide.md", "scripts/extract.py"}  # binaries skipped
    assert skill["content"] == "Use the guide."

    single = await client.post("/skills/import", headers=headers, files={"file": ("SKILL.md", b"no frontmatter", "text/markdown")})
    assert single.status_code == 400


async def test_skill_test_endpoint(client, user, api_key, model):
    headers, _ = user
    skill = (await client.post("/skills/", headers=headers, json=SKILL)).json()
    model.queue(tool_call("read_file", {"file_path": "/skills/meeting-notes/SKILL.md"}), "Decisions: ship it")
    response = await client.post(f"/skills/{skill['id']}/test", headers=headers,
                                 json={"api_key_id": api_key["id"], "message": "Summarize: we agreed to ship"})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["skill_loaded"] is True
    assert body["output"] == "Decisions: ship it"
    tool_output = next(m for m in body["messages"] if m["type"] == "tool")
    assert "List action items" in tool_output["content"]
    # The skill was listed in the system prompt for progressive disclosure.
    assert "meeting-notes" in str(model.calls[0][0].content)


async def test_standard_agent_reads_skill_files(client, user, api_key, model):
    headers, _ = user
    skill = (await client.post("/skills/", headers=headers, json=SKILL)).json()
    agent = await make_agent(client, headers, api_key["id"], skills=[{"skill_id": skill["id"]}])
    assert agent["skills"][0]["skill"]["name"] == "meeting-notes"
    thread_id = (await client.post("/chat/threads", headers=headers, json={})).json()["thread_id"]

    model.queue(tool_call("read_file", {"file_path": "/skills/meeting-notes/reference/template.md"}), "Done")
    events = await run(client, headers, thread_id, agent["id"], "Use the template")
    tool = next(m for m in last_values(events)["messages"] if m["type"] == "tool")
    assert "## Action items" in tool["content"]
