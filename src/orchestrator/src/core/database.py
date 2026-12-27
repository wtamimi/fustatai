from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from src.core.config import settings

# hide_parameters: the values in a query can be chat text or a key, and queries end up in the log and in error messages
engine = create_async_engine(settings.async_database_url, echo=settings.db_echo, hide_parameters=True,
                             pool_pre_ping=True, pool_size=10, max_overflow=10)
async_session = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)


async def get_db():
    async with async_session() as session:
        yield session
