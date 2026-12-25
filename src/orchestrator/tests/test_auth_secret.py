import dataclasses
import stat
from concurrent.futures import ThreadPoolExecutor

import pytest

from src.core import auth_secret
from src.core.local_secret import local_secret


@pytest.fixture
def configure(monkeypatch, tmp_path):
    def apply(**changes):
        changed = dataclasses.replace(auth_secret.settings, **{"auth_secret": "", "auth_secret_file": str(tmp_path / "keep" / "secret")} | changes)
        monkeypatch.setattr(auth_secret, "settings", changed)
        auth_secret.get_auth_secret.cache_clear()
    yield apply
    monkeypatch.undo()
    auth_secret.get_auth_secret.cache_clear()


def test_made_once_and_kept(configure, tmp_path):
    configure()
    first = auth_secret.get_auth_secret()
    assert len(first) == 64
    file = tmp_path / "keep" / "secret"
    assert stat.S_IMODE(file.stat().st_mode) == 0o600
    assert [f.name for f in file.parent.iterdir()] == ["secret"]
    auth_secret.get_auth_secret.cache_clear()  # as after a restart
    assert auth_secret.get_auth_secret() == first


def test_processes_starting_together_agree(configure):
    configure()
    read = auth_secret.get_auth_secret.__wrapped__
    with ThreadPoolExecutor(16) as pool:
        assert len(set(pool.map(lambda _: read(), range(64)))) == 1


def test_setting_wins(configure, tmp_path):
    configure(auth_secret="s" * 32)
    assert auth_secret.get_auth_secret() == "s" * 32
    assert not (tmp_path / "keep").exists()


@pytest.mark.parametrize("secret", ["short", "change-me-in-development-only"])
def test_weak_setting_is_refused(configure, secret):
    configure(auth_secret=secret)
    with pytest.raises(RuntimeError, match="too short"):
        auth_secret.get_auth_secret()


def test_emptied_file_is_refused(configure, tmp_path):
    (tmp_path / "empty").write_text("")
    configure(auth_secret_file=str(tmp_path / "empty"))
    with pytest.raises(RuntimeError, match="too short"):
        auth_secret.get_auth_secret()


def test_each_setting_has_its_own_file(monkeypatch, tmp_path):
    monkeypatch.setenv("HOME", str(tmp_path))
    assert local_secret("AUTH_SECRET", "", "") != local_secret("SECRETS_KEY", "", "")
    assert sorted(f.name for f in (tmp_path / ".fustatai").iterdir()) == ["auth_secret", "secrets_key"]
