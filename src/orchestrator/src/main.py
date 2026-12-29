import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.api import agent, api_key, apps, auth, chat, knowledge, mcp_server, orchestrator, practice_tool, skill, version
from src.core.auth_secret import get_auth_secret
from src.core.config import settings
from src.core.database import async_session
from src.core.encryption import check_secrets_key
from src.core.logs import RequestId, setup_logging
from src.crud.thread import delete_leftover_messages
from src.orchestrator.core.checkpointer import open_checkpointer
from src.orchestrator.core.knowledge_reader import start_waiting

setup_logging(settings.log_level)  # after the imports, because the MCP library sets up its own when it is imported
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    get_auth_secret()  # stop here if one of these is not usable
    check_secrets_key()
    async with open_checkpointer(), practice_tool.server.session_manager.run():
        async with async_session() as session:
            await delete_leftover_messages(session)
        await start_waiting()
        logger.info("FustatAI service %s is ready", app.version)
        yield


app = FastAPI(title="FustatAI - Orchestration Service", version="2.0.0", lifespan=lifespan)

# The web app proxies API calls server-side, so browsers only need the web app's own origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RequestId)  # added last, so it runs first

url_prefix = "/api/v1"

app.include_router(version.router)
app.include_router(version.router, prefix=url_prefix)
app.include_router(auth.router, prefix=url_prefix)
app.include_router(api_key.router, prefix=url_prefix)
app.include_router(mcp_server.router, prefix=url_prefix)
app.include_router(skill.router, prefix=url_prefix)
app.include_router(knowledge.router, prefix=url_prefix)
app.include_router(agent.router, prefix=url_prefix)
app.include_router(orchestrator.router, prefix=url_prefix)
app.include_router(apps.router, prefix=url_prefix)
app.include_router(chat.router, prefix=url_prefix)
app.mount(practice_tool.PATH, practice_tool.app)


@app.get("/")
def health_check():
    return {"status": "healthy"}
