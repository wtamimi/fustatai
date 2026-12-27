"""Skills as Agent Skills folders (SKILL.md + supporting files), served read-only to agents.

Skills live in the database. When a graph is built, its skills are copied into an in-memory
store mounted at /skills/<name>/. Agents can read them; nothing in a skill is ever executed.
"""
import io
import re
import zipfile
import zlib
from dataclasses import dataclass, field
from typing import Iterable

import yaml
from deepagents.backends import CompositeBackend, StateBackend, StoreBackend
from deepagents.middleware.filesystem import FilesystemPermission
from deepagents.middleware.skills import SkillsMiddleware
from langchain_core.tools import tool
from langgraph.store.memory import InMemoryStore

from src.schemas.skill import MAX_FILE_BYTES, MAX_FILES, normalize_skill_name

SKILLS_ROOT = "/skills/"
MAX_UNPACKED_BYTES = 10_000_000
MAX_FRONTMATTER_CHARS = 20_000
FRONTMATTER_RE = re.compile(r"^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*(?:\r?\n|$)", re.DOTALL)
NO_SCRIPTS_NOTE = (
    "Scripts in skills are reference material only. You cannot run them: read them and apply "
    "what they describe yourself."
)


def build_skill_md(name: str, description: str, content: str) -> str:
    """Compose SKILL.md from the stored fields. Stored content never carries frontmatter."""
    frontmatter = yaml.safe_dump({"name": name, "description": description}, sort_keys=False, allow_unicode=True)
    return f"---\n{frontmatter}---\n\n{content.strip()}\n"


class _PlainLoader(yaml.SafeLoader):
    """YAML without references (&name, *name): a few of them can stand for gigabytes of text."""

    def compose_node(self, parent, index):
        if self.check_event(yaml.AliasEvent):
            raise ValueError("References (*name) are not supported in the frontmatter")
        return super().compose_node(parent, index)


def _text(value) -> str:
    if isinstance(value, (dict, list)):
        raise ValueError("The name and description in the frontmatter must be plain text")
    return str(value or "").strip()


def split_skill_md(text: str) -> tuple[dict, str]:
    """Return (frontmatter, body) of a SKILL.md."""
    match = FRONTMATTER_RE.match(text.lstrip("\ufeff"))
    if not match:
        return {}, text
    if len(match.group(1)) > MAX_FRONTMATTER_CHARS:
        raise ValueError(f"The frontmatter is longer than {MAX_FRONTMATTER_CHARS} characters")
    try:
        data = yaml.load(match.group(1), Loader=_PlainLoader) or {}
    except yaml.YAMLError:
        data = {}
    except RecursionError:
        raise ValueError("The frontmatter is nested too deeply")
    return (data if isinstance(data, dict) else {}), text[match.end():]


@dataclass
class ParsedSkill:
    name: str
    description: str
    content: str
    files: dict[str, str] = field(default_factory=dict)
    skipped: list[str] = field(default_factory=list)


def parse_skill_upload(filename: str, data: bytes) -> ParsedSkill:
    """Read an uploaded SKILL.md or a .zip of a skill folder."""
    if filename.lower().endswith(".zip"):
        try:
            return _parse_zip(data)
        except (zipfile.BadZipFile, zlib.error, EOFError, OSError, NotImplementedError, RuntimeError):
            raise ValueError("The zip is damaged, or protected with a password")
    if len(data) > MAX_FILE_BYTES:
        raise ValueError(f"SKILL.md is larger than {MAX_FILE_BYTES} bytes")
    text = data.decode("utf-8")
    meta, body = split_skill_md(text)
    return _parsed(meta, body, {}, [], fallback_name=filename.rsplit(".", 1)[0])


def _unpack(archive: zipfile.ZipFile, info: zipfile.ZipInfo) -> bytes:
    """Read one file, never more than the limit: a zip can state a smaller size than it holds. Python can
    stop halfway only for the two usual ways to pack a file, so others are refused."""
    if info.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
        raise ValueError("The zip is packed in an unusual way. Make it again as an ordinary zip")
    with archive.open(info) as file:
        return file.read(MAX_FILE_BYTES + 1)


def _parse_zip(data: bytes) -> ParsedSkill:
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        names = [n for n in archive.namelist() if not n.endswith("/") and "__MACOSX" not in n]
        skill_md = sorted((n for n in names if n.split("/")[-1].upper() == "SKILL.MD"), key=lambda n: n.count("/"))
        if not skill_md:
            raise ValueError("The zip has no SKILL.md")
        root = skill_md[0].rsplit("/", 1)[0] + "/" if "/" in skill_md[0] else ""
        if archive.getinfo(skill_md[0]).file_size > MAX_FILE_BYTES:
            raise ValueError(f"SKILL.md is larger than {MAX_FILE_BYTES} bytes")
        unpacked = archive.getinfo(skill_md[0]).file_size
        meta, body = split_skill_md(_unpack(archive, archive.getinfo(skill_md[0])).decode("utf-8"))
        files, skipped = {}, []
        for name in names:
            if name == skill_md[0] or not name.startswith(root):
                continue
            relative = name[len(root):]
            info = archive.getinfo(name)
            if len(files) >= MAX_FILES or info.file_size > MAX_FILE_BYTES or ".." in relative.split("/"):
                skipped.append(relative)
                continue
            unpacked += info.file_size
            if unpacked > MAX_UNPACKED_BYTES:
                raise ValueError(f"The files in the zip add up to more than {MAX_UNPACKED_BYTES // 1_000_000} MB")
            try:
                files[relative] = _unpack(archive, info).decode("utf-8")
            except UnicodeDecodeError:
                skipped.append(relative)  # binary files are not stored
        fallback = root.rstrip("/").split("/")[-1] if root else "skill"
        return _parsed(meta, body, files, skipped, fallback_name=fallback)


def _parsed(meta: dict, body: str, files: dict, skipped: list, fallback_name: str) -> ParsedSkill:
    name = normalize_skill_name(_text(meta.get("name")) or fallback_name) or "skill"
    description = _text(meta.get("description"))
    if not description:
        raise ValueError("SKILL.md needs a description in its frontmatter")
    return ParsedSkill(name=name, description=description[:1024], content=body.strip(), files=files, skipped=skipped)


def skill_files(skill) -> dict[str, str]:
    """All files of one skill, keyed by path under /skills/."""
    base = f"{SKILLS_ROOT}{skill.name}/"
    files = {f"{base}SKILL.md": build_skill_md(skill.name, skill.description, skill.content or "")}
    for path, text in (skill.files or {}).items():
        files[f"{base}{path.lstrip('/')}"] = text
    return files


def unique_skills(skills: Iterable) -> list:
    seen, result = set(), []
    for item in skills:
        skill = getattr(item, "skill", item)
        if skill is not None and skill.id not in seen:
            seen.add(skill.id)
            result.append(skill)
    return result


def build_skills_backend(skills: Iterable) -> CompositeBackend:
    """A backend whose /skills/ route is a read-only snapshot of the given skills and whose
    other paths are the thread's own virtual files (no disk, no shell)."""
    store = InMemoryStore()
    skills_backend = StoreBackend(store=store, namespace=lambda _runtime: ("fustat-skills",))
    for skill in unique_skills(skills):
        for path, text in skill_files(skill).items():
            skills_backend.write(path[len(SKILLS_ROOT) - 1:], text)
    return CompositeBackend(default=StateBackend(), routes={SKILLS_ROOT: skills_backend})


SKILLS_READ_ONLY = [FilesystemPermission(operations=["write"], paths=[f"{SKILLS_ROOT}**"], mode="deny")]


def skills_middleware_for_standard_agent(skills: Iterable):
    """For standard (create_agent) agents: list skills in the prompt and give a read_file tool
    that reads only from /skills/. Returns (middleware list, extra tools)."""
    skills = unique_skills(skills)
    if not skills:
        return [], []
    files: dict[str, str] = {}
    for skill in skills:
        files.update(skill_files(skill))
    backend = build_skills_backend(skills)

    @tool
    def read_file(file_path: str, offset: int = 0, limit: int = 2000) -> str:
        """Read a skill file, such as /skills/<name>/SKILL.md or a file it refers to.
        offset is the first line to read (0-based) and limit the number of lines."""
        text = files.get(file_path) or files.get("/" + file_path.lstrip("/"))
        if text is None:
            available = "\n".join(sorted(files))
            return f"File not found: {file_path}. Available skill files:\n{available}"
        lines = text.splitlines()
        chunk = lines[offset: offset + limit]
        more = "" if offset + limit >= len(lines) else f"\n[... {len(lines) - offset - limit} more lines; use offset]"
        return "\n".join(chunk) + more

    middleware = SkillsMiddleware(backend=backend, sources=[(SKILLS_ROOT, "Skills")])
    return [middleware], [read_file]
