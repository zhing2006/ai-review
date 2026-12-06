#!/usr/bin/env python3
"""Install the ai-review skill in the documented discovery directories for selected tools."""

import argparse
from contextlib import ExitStack, contextmanager
import hashlib
import os
from pathlib import Path
import shutil
import stat
import sys
import tempfile


SOURCE = Path(__file__).resolve().parents[1] / "skills" / "ai-review"
TOOLS = ("claude", "codex", "agy", "pi", "agents")
ALIASES = {"claude-code": "claude", "claudecode": "claude", ".agents": "agents"}


def destinations(tools, scope, base):
    selected = []
    for group in tools:
        for value in group.lower().split(","):
            value = ALIASES.get(value.strip(), value.strip())
            if value == "all":
                selected.extend(TOOLS)
            elif value in TOOLS:
                selected.append(value)
            else:
                raise ValueError(f"Unknown tool {value!r}. Choose from {', '.join(TOOLS)} or all.")
    result = {}
    for tool in dict.fromkeys(selected):
        prefix = ".agents/skills"
        if tool == "claude":
            prefix = ".claude/skills"
        elif tool == "agy" and scope == "user":
            prefix = ".gemini/config/skills"
        parent = (base / prefix).resolve()
        result.setdefault(parent / SOURCE.name, []).append(tool)
    return result


def linked(path):
    attrs = getattr(path.lstat(), "st_file_attributes", 0)
    return path.is_symlink() or bool(attrs & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0))


def contents(directory):
    if linked(directory) or not directory.is_dir():
        raise ValueError(f"Expected an ordinary skill directory: {directory}")
    files = {}
    for path in directory.rglob("*"):
        relative = path.relative_to(directory)
        if "__pycache__" in relative.parts or path.suffix in (".pyc", ".pyo"):
            continue
        if linked(path):
            raise ValueError(f"Refusing to traverse a link in the skill: {path}")
        if path.is_dir():
            continue
        if not path.is_file():
            raise ValueError(f"Unsupported file type: {path}")
        files[relative] = hashlib.sha256(path.read_bytes()).digest()
    return files


def state(target, expected, replace):
    if target == SOURCE or SOURCE in target.parents or target in SOURCE.parents:
        raise ValueError(f"Source and destination overlap: {target}")
    if not os.path.lexists(target):
        return "install"
    if contents(target) == expected:
        return "unchanged"
    if not replace:
        raise ValueError(f"Different contents at {target}; inspect them before using --replace")
    if not (target / "SKILL.md").is_file():
        raise ValueError(f"Refusing to replace a non-skill directory: {target}")
    return "replace"


@contextmanager
def lock(target):
    target.parent.mkdir(parents=True, exist_ok=True)
    guard = target.parent / ".ai-review.install-lock"
    try:
        guard.mkdir()
    except FileExistsError as exc:
        raise ValueError(f"Install lock exists: {guard}. Check for a running installer before clearing it.") from exc
    try:
        yield
    finally:
        guard.rmdir()


def install(targets, replace, dry_run):
    expected = contents(SOURCE)
    if Path("SKILL.md") not in expected:
        raise ValueError(f"Missing packaged skill: {SOURCE}")
    # Preflight the whole selection before creating even the first directory.
    plan = {p: state(p, expected, replace) for p in targets}
    if dry_run or all(v == "unchanged" for v in plan.values()):
        for p, action in plan.items():
            print(f"{action:9} {p} ({', '.join(targets[p])})")
        return

    with ExitStack() as locks:
        for p in sorted(targets):
            locks.enter_context(lock(p))
        plan = {p: state(p, expected, replace) for p in targets}
        for p, action in plan.items():
            if action != "unchanged":
                # Keep staging and backups outside the skill discovery directory.
                workspace = Path(tempfile.mkdtemp(prefix=".ai-review-", dir=p.parent.parent))
                staged, backup = workspace / "new", workspace / "previous"
                installed = False
                try:
                    shutil.copytree(SOURCE, staged, ignore=shutil.ignore_patterns("__pycache__", "*.pyc", "*.pyo"))
                    if contents(staged) != expected:
                        raise ValueError("Packaged files changed during installation; retry")
                    if action == "replace":
                        p.rename(backup)
                    try:
                        staged.rename(p)
                        installed = True
                    except OSError:
                        if backup.exists() and not os.path.lexists(p):
                            backup.rename(p)
                        raise
                finally:
                    # If restoring a backup failed, leave it intact for recovery.
                    if backup.exists() and not installed:
                        print(f"Preserved previous installation at {backup}", file=sys.stderr)
                    elif not linked(workspace) and workspace.resolve().parent == p.parent.parent:
                        shutil.rmtree(workspace)
            print(f"{action:9} {p} ({', '.join(targets[p])})")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("-Help", action="help", help=argparse.SUPPRESS)
    parser.add_argument("--tool", "--tools", "-Tool", action="append", required=True,
                        help="claude, codex, agy, pi, agents, or all; repeat or use commas")
    parser.add_argument("--scope", "-Scope", choices=("project", "user", "local", "global"), required=True)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--project-dir", "-ProjectDir", type=Path, help="Project root (default: current directory)")
    group.add_argument("--user-dir", "-UserDir", type=Path, help="User root (default: OS home directory)")
    parser.add_argument("--dry-run", "-DryRun", action="store_true", help="Preview destinations without writing")
    parser.add_argument("--replace", "-Replace", action="store_true", help="Replace different contents at ai-review")
    args = parser.parse_args()
    scope = {"local": "project", "global": "user"}.get(args.scope, args.scope)
    if (scope == "project" and args.user_dir) or (scope == "user" and args.project_dir):
        parser.error("Choose a root matching --scope")
    base = args.project_dir or args.user_dir or (Path.cwd() if scope == "project" else Path.home())
    base = base.expanduser().resolve()
    if not base.is_dir():
        parser.error(f"Root directory does not exist: {base}")
    try:
        install(destinations(args.tool, scope, base), args.replace, args.dry_run)
    except (ValueError, OSError) as exc:
        print(f"Install failed: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    if sys.version_info < (3, 9):
        sys.exit("Python 3.9 or later is required")
    sys.exit(main())
