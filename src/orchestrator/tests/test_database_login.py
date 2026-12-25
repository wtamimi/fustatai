"""A database password can hold any character: it ends up in two addresses and one connection string."""
from psycopg.conninfo import conninfo_to_dict
from sqlalchemy.engine import make_url

from src.core.config import Settings

PASSWORD = "p@ss/w'o\\r%d#1 x:?"


def test_any_password_survives():
    login = Settings(db_user="me@work", db_password=PASSWORD, db_host="localhost", db_port="5433", db_name="fustat")
    for address in (login.async_database_url, login.sync_database_url):
        url = make_url(address)
        assert (url.username, url.password, url.host, url.port, url.database) == ("me@work", PASSWORD, "localhost", 5433, "fustat")
    assert conninfo_to_dict(login.checkpointer_conninfo)["password"] == PASSWORD
