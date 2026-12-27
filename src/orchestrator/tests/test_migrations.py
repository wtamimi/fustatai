"""The tables that the migrations make are the ones the models describe."""
import subprocess
import sys

from tests.database import ROOT


def test_no_migration_is_missing():
    result = subprocess.run([sys.executable, "-m", "alembic", "check"], cwd=ROOT, capture_output=True, text=True)
    assert result.returncode == 0, "Make one with `uv run alembic revision --autogenerate`:\n" + result.stdout[-2000:]
