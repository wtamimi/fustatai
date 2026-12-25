import uvicorn

from src.core.config import settings

if __name__ == "__main__":
    uvicorn.run("src.main:app", host="127.0.0.1", port=settings.service_port, reload=True, reload_dirs=["src"])
