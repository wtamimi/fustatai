"""Create the default user and fill it with sample data.

    uv run scripts/seed.py
    uv run scripts/seed.py --first-time    # no samples if there were some before, or the default user owns something

This deletes everything the default user owns and recreates the samples, so it also works as a reset. A password
that someone chose stays: scripts/set_password.py sets a forgotten one. Other users are never touched.

The samples run on the practice model, which needs no key. Give that connection a real provider under Models
and they all move over.

Environment:
    ALLOW_LOCAL_TOOLS     when true, also adds the File System tool and the File Clerk that uses it
    SEED_FILESYSTEM_PATH  folder that tool may read and write (default ./data/fileserver)
"""
import asyncio
import os
import sys
from datetime import date
from pathlib import Path
from uuid import UUID

sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from sqlalchemy import delete, select  # noqa: E402

from src.api.practice_tool import URL as PRACTICE_TOOL_URL  # noqa: E402
from src.core.config import settings  # noqa: E402
from src.core.database import async_session  # noqa: E402
from src.core.security import hash_password  # noqa: E402
from src.crud.thread import delete_leftover_messages  # noqa: E402
from src.models.agent import Agent, AgentMcpServer, AgentSubAgent  # noqa: E402
from src.models.api_key import EMBEDDING, ApiKey  # noqa: E402
from src.models.knowledge import AgentKnowledgeBase, KnowledgeBase, KnowledgeDocument  # noqa: E402
from src.models.mcp_server import McpServer  # noqa: E402
from src.models.orchestrator import Orchestrator, OrchestratorSubAgent  # noqa: E402
from src.models.skill import AgentSkill, OrchestratorSkill, Skill  # noqa: E402
from src.models.thread import Thread  # noqa: E402
from src.models.user import User  # noqa: E402
from src.models.version import Version  # noqa: E402

# The account everyone starts with. Its password is public, so sign-up's 8 characters would add nothing.
DEFAULT_USER_ID = UUID("01900000-0000-7000-8000-000000000001")  # the same as in the v2 migration
USERNAME = "demo"
PASSWORD = "demo"
DISPLAY_NAME = "FustatAI"

ROOT = Path(__file__).resolve().parents[1]

VERSIONS = [
    ("0.0.0", date(2025, 6, 28), "Setup project structure"),
    ("0.0.1", date(2025, 7, 26), "Initial MVP"),
    ("1.0.0", date(2026, 7, 24), "LangChain and LangGraph 1.x"),
    ("2.0.0", date(2026, 12, 23), "One web app, users, skills, deep agents and the designer"),
]

SKILLS = [
    {
        "name": "meeting-notes",
        "description": "Turn a meeting transcript or rough notes into decisions, action items and open questions. Use when the user shares meeting notes.",
        "content": """# Meeting notes

1. Read the whole transcript before writing anything.
2. List the **decisions** that were made, one line each.
3. List the **action items** as `owner: task (due date)`. Write "owner unclear" when nobody was named.
4. List **open questions** that still need an answer.
5. Keep it short. Use the layout in `template.md`.
""",
        "files": {"template.md": "## Decisions\n- ...\n\n## Action items\n- owner: task (due date)\n\n## Open questions\n- ...\n"},
    },
    {
        "name": "executive-summary",
        "description": "Write a one-page executive summary of a long document or research findings. Use when the user asks for a summary for leadership.",
        "content": """# Executive summary

- Open with the single most important finding in one sentence.
- Follow with three to five supporting points, each with a number or fact.
- End with the decision or next step the reader should take.
- No jargon, no more than 250 words.
""",
        "files": {},
    },
]

# What the sample knowledge base holds. The service reads it on its next start.
DOCUMENTS = {
    "The city of Fustat.md": """# The city of Fustat

Fustat was the first capital of Egypt under Muslim rule. Amr ibn al-As founded it in 641, beside the Roman fortress of
Babylon on the east bank of the Nile. Today it is part of Old Cairo.

## The name

Fustat is usually explained as the Arabic word for a large tent. In the well-known story, a dove had nested on Amr's tent
when his army was ready to leave for Alexandria. He left the tent standing for her, and the city grew around it.

## The mosque of Amr

Amr built a mosque in the middle of the new city. It was the first one in Egypt and in Africa. It was enlarged and rebuilt
many times, so hardly anything of the first building is left.

## Newer capitals beside it

Later rulers built their own quarters to the north: al-Askar in 750, al-Qatai under Ibn Tulun around 870, and al-Qahira,
the city we call Cairo, in 969. The court moved, but Fustat stayed the place where people lived, worked and traded.

## The fire of 1168

In 1168 the army of Amalric, king of Jerusalem, came close. The vizier Shawar had Fustat set on fire so that it couldn't be
used against Cairo. Parts of it were lived in again later, but it never got its old size back.

## What is left

For centuries Fustat was a field of mounds where Cairo left its rubbish. Archaeologists have dug there since the early
1900s: Ali Bahgat from 1912, and George Scanlon from 1964. They found streets, houses, wells and drains. Much of the
ground around the digs is built over today. Still standing in Old Cairo are the mosque of Amr, towers of the Babylon
fortress, the Hanging Church and the Ben Ezra Synagogue.
""",
    "Crafts and trade in Fustat.md": """# Crafts and trade in Fustat

## Pottery and glass

Fustat was known for its pottery, above all lustreware: a glaze with metal in it that shines like gold or copper. Its
workshops made glass too. Digs have also found pieces of Chinese porcelain, which shows how far its trade reached.

## Tall houses

Travelers wrote about its tall houses. The Persian poet Nasir Khusraw came in the 1040s and described some with up to
fourteen floors, and covered markets where lamps burned all day. The digs show how people lived in them: around a
courtyard, often with a small pool, and with wells, water tanks and drains under the floor.

## The letters in the Geniza

A storeroom of the Ben Ezra Synagogue, the Cairo Geniza, kept hundreds of thousands of pieces of writing: letters,
contracts, shopping lists and school exercises. Many are from merchants of Fustat who traded from Spain to India. They
write about flax, silk, spices and sugar, about prices, late ships and lost goods, and about their families. Solomon
Schechter brought most of them to Cambridge in the 1890s, where they are still studied.

## Measuring the Nile

On Roda Island, across from Fustat, stands the Nilometer of 861. A column in a well showed how high the river rose. The
harvest depended on that, and so did the taxes.
""",
}


async def seed(first_time: bool = False):
    async with async_session() as session:
        await create_default_user(session)
        if first_time and await used_before(session):
            await session.commit()
            print("Kept the agents and chats of the default user.")
            return
        await seed_versions(session)
        await reset(session)
        await add_samples(session)
        await session.commit()
        await delete_leftover_messages(session)
    print("Added the sample agents to the default user.")


async def create_default_user(session):
    """The v2 migration makes the user without a password ("!"). Only then does it get this one."""
    user = await session.get(User, DEFAULT_USER_ID)
    if user is None:
        user = User(id=DEFAULT_USER_ID, username=USERNAME, password_hash="!")
        session.add(user)
    if user.password_hash == "!":
        user.password_hash = hash_password(PASSWORD)
        user.display_name = DISPLAY_NAME
        await session.flush()
        print(f"The default user is ready: username {USERNAME}, password {PASSWORD}.")


async def used_before(session) -> bool:
    """The seed always writes versions, so they show that it ran, even if the samples were deleted since."""
    if await session.scalar(select(Version.version_number).limit(1)):
        return True
    for model in (Agent, Orchestrator, Skill, McpServer, ApiKey, Thread):
        if await session.scalar(select(model.owner_id).where(model.owner_id == DEFAULT_USER_ID).limit(1)):
            return True
    return False


async def seed_versions(session):
    existing = set((await session.execute(select(Version.version_number))).scalars().all())
    for number, released, description in VERSIONS:
        if number not in existing:
            session.add(Version(version_number=number, release_date=released, release_description=description))


async def reset(session):
    agent_ids = select(Agent.id).where(Agent.owner_id == DEFAULT_USER_ID)
    orch_ids = select(Orchestrator.id).where(Orchestrator.owner_id == DEFAULT_USER_ID)
    await session.execute(delete(Thread).where(Thread.owner_id == DEFAULT_USER_ID))
    await session.execute(delete(OrchestratorSubAgent).where(OrchestratorSubAgent.orchestrator_id.in_(orch_ids)))
    await session.execute(delete(OrchestratorSkill).where(OrchestratorSkill.orchestrator_id.in_(orch_ids)))
    await session.execute(delete(Orchestrator).where(Orchestrator.owner_id == DEFAULT_USER_ID))
    await session.execute(delete(AgentSubAgent).where(AgentSubAgent.agent_id.in_(agent_ids)))
    await session.execute(delete(AgentMcpServer).where(AgentMcpServer.agent_id.in_(agent_ids)))
    await session.execute(delete(AgentSkill).where(AgentSkill.agent_id.in_(agent_ids)))
    await session.execute(delete(Agent).where(Agent.owner_id == DEFAULT_USER_ID))
    await session.execute(delete(Skill).where(Skill.owner_id == DEFAULT_USER_ID))
    await session.execute(delete(McpServer).where(McpServer.owner_id == DEFAULT_USER_ID))
    await session.execute(delete(KnowledgeBase).where(KnowledgeBase.owner_id == DEFAULT_USER_ID))
    await session.execute(delete(ApiKey).where(ApiKey.owner_id == DEFAULT_USER_ID))
    await session.flush()


def owned(model, **fields):
    return model(owner_id=DEFAULT_USER_ID, created_by="seed", modified_by="seed", **fields)


async def add_samples(session):
    practice = owned(ApiKey, name="Practice model", provider_name="practice", model_name="practice",
                     base_url=None, secret_key="")
    ollama = owned(ApiKey, name="Local Ollama", provider_name="ollama", model_name="llama3.2",
                   base_url="http://localhost:11434", secret_key="ollama")
    invitations = owned(McpServer, name="Practice Invitations", transport="streamable_http", mode="supervised",
                        description="Shows how an invitation would go out. For practice: nothing is sent",
                        config_json={"url": PRACTICE_TOOL_URL})
    session.add_all([practice, ollama, invitations])

    skills = [owned(Skill, **data) for data in SKILLS]
    session.add_all(skills)
    await session.flush()

    note_taker = owned(Agent, name="Note Taker", description="Turns meeting notes into decisions and action items",
                       role="a meeting assistant", task="to summarize meetings", agent_type="standard",
                       instructions="Use the meeting-notes skill. Ask for the notes if none were shared. "
                                    "Offer an invitation when the notes name a next meeting.",
                       icon="copper-petals", settings={"documents": True},
                       publish_as_app=True, app_type="Productivity", api_key_id=practice.id)
    briefer = owned(Agent, name="Briefing Writer", description="Turns long documents and findings into a one-page summary for leadership",
                    role="a chief of staff who writes for busy leaders", task="to turn long material into a one-page brief",
                    agent_type="standard",
                    instructions="Use the executive-summary skill. Keep every figure exactly as it was given to you.",
                    icon="cobalt-star", settings={"documents": True},
                    publish_as_app=False, app_type="Productivity", api_key_id=practice.id)
    researcher = owned(Agent, name="Research Analyst", description="Plans multi-step research and writes a report",
                       role="a research analyst", task="to research a question and write a short report", agent_type="deep",
                       instructions="Plan with your todo list, keep notes in files, and finish with an executive summary.",
                       icon="aubergine-compass",
                       publish_as_app=True, app_type="Research", api_key_id=practice.id)
    session.add_all([note_taker, briefer, researcher])
    await session.flush()
    session.add_all([
        AgentMcpServer(agent_id=note_taker.id, mcp_server_id=invitations.id),
        AgentSkill(agent_id=note_taker.id, skill_id=skills[0].id),
        AgentSkill(agent_id=briefer.id, skill_id=skills[1].id),
        AgentSkill(agent_id=researcher.id, skill_id=skills[1].id),
        AgentSubAgent(agent_id=researcher.id, sub_agent_id=briefer.id),
    ])
    await seed_knowledge(session, practice)
    team = [note_taker, briefer]
    work = "Send meeting notes to the Note Taker and long documents to the Briefing Writer."
    if settings.allow_local_tools:
        file_clerk = await seed_file_clerk(session, practice)
        session.add(AgentSubAgent(agent_id=researcher.id, sub_agent_id=file_clerk.id))
        team.append(file_clerk)
        work += " Send file work to the File Clerk."

    office = owned(Orchestrator, name="Office Manager", description="Routes office work to the right agent",
                   instructions=work, publish_as_app=True, app_type="Productivity", api_key_id=practice.id,
                   layout={"nodes": {"root": {"x": 300, "y": 40}}})
    session.add(office)
    await session.flush()
    session.add_all([OrchestratorSubAgent(orchestrator_id=office.id, agent_id=agent.id) for agent in team])
    session.add(OrchestratorSkill(orchestrator_id=office.id, skill_id=skills[1].id))


async def seed_knowledge(session, model):
    """A knowledge base with an agent that searches it, on embeddings that need no download."""
    embeddings = owned(ApiKey, name="Practice embeddings", kind=EMBEDDING, provider_name="practice", model_name="practice",
                       base_url=None, secret_key="")
    session.add(embeddings)
    await session.flush()
    history = owned(KnowledgeBase, name="History of Fustat", api_key_id=embeddings.id,
                    description="The old city of Fustat: how it began, its buildings, crafts and trade, and how it ended")
    guide = owned(Agent, name="Fustat Guide", description="Answers questions about the old city of Fustat, with sources",
                  role="a museum guide in Old Cairo", task="to answer questions about Fustat", agent_type="standard",
                  instructions="Search your documents before you answer, and name the one you used. "
                               "If they don't have the answer, say so.",
                  icon="sand-compass", publish_as_app=True, app_type="Education", api_key_id=model.id)
    session.add_all([history, guide])
    await session.flush()
    session.add(AgentKnowledgeBase(agent_id=guide.id, knowledge_base_id=history.id))
    session.add_all([owned(KnowledgeDocument, knowledge_base_id=history.id, name=name, kind="md", size=len(text.encode()),
                           unread=[[None, text]]) for name, text in DOCUMENTS.items()])


async def seed_file_clerk(session, model):
    """An agent with a tool that runs a command on this machine, so only when those are allowed."""
    folder = Path(os.getenv("SEED_FILESYSTEM_PATH") or ROOT / "data" / "fileserver").resolve()
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "welcome.txt").write_text("Welcome to FustatAI. This file is served by the sample File System MCP server.\n")
    files = owned(McpServer, name="File System", description="Reads and writes files in the sample folder",
                  transport="stdio", mode="supervised", tool_prefix="files",
                  config_json={"command": "npx", "args": ["-y", "@modelcontextprotocol/server-filesystem", str(folder)]})
    file_clerk = owned(Agent, name="File Clerk", description="Reads and saves files in the sample folder",
                       role="a file assistant", task="to read, list and save files", agent_type="standard",
                       instructions="Only touch files in the sample folder. Confirm what you changed.",
                       icon="olive-petals", publish_as_app=False, app_type="Productivity", api_key_id=model.id)
    session.add_all([files, file_clerk])
    await session.flush()
    session.add(AgentMcpServer(agent_id=file_clerk.id, mcp_server_id=files.id))
    return file_clerk


if __name__ == "__main__":
    asyncio.run(seed(first_time="--first-time" in sys.argv[1:]))
