#!/usr/bin/env python3
"""ClipVault — 100% local, privacy-first clipboard history searcher."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from pathlib import Path
import re
import sqlite3
import subprocess
import sys
import time
from typing import Optional

from rich import box
from rich.console import Console
from rich.panel import Panel
from rich.prompt import Prompt
from rich.table import Table
from rich.text import Text

try:
    import pyperclip
except ImportError:  # pragma: no cover - handled gracefully at runtime
    pyperclip = None

DEFAULT_DB_PATH = Path.home() / ".clipvault.db"
POLL_INTERVAL_SECONDS = 0.5
VALID_TAGS = ("url", "code", "command", "email", "text")

console = Console()

# Regex patterns for Secret Guard.
# Ordered and tuned to catch common API keys, tokens, and JWTs while avoiding normal prose.
SECRET_PATTERNS: tuple[tuple[str, re.Pattern[str]], ...] = (
    ("OpenAI / Anthropic key", re.compile(r"\bsk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}\b")),
    ("GitHub token", re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b")),
    ("Google / Gemini API key", re.compile(r"\bAIza[0-9A-Za-z_-]{20,}\b")),
    ("AWS Access Key ID", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("Bearer token", re.compile(r"\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b", re.IGNORECASE)),
    (
        "JWT",
        re.compile(r"\beyJ[A-Za-z0-9_-]{6,}\.eyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]{6,}\b"),
    ),
)

URL_RE = re.compile(r"^(?:https?://|www\.)\S+$", re.IGNORECASE)
EMAIL_RE = re.compile(r"^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$")
COMMAND_PREFIXES = (
    "git ",
    "cd ",
    "ls",
    "mkdir ",
    "rm ",
    "cp ",
    "mv ",
    "cat ",
    "grep ",
    "rg ",
    "find ",
    "curl ",
    "wget ",
    "python ",
    "python3 ",
    "pip ",
    "pip3 ",
    "uv ",
    "npm ",
    "npx ",
    "pnpm ",
    "yarn ",
    "docker ",
    "kubectl ",
    "brew ",
    "apt ",
    "sudo ",
    "chmod ",
    "chown ",
    "ssh ",
    "scp ",
    "export ",
    "source ",
    "./",
)
CODE_INDICATORS = (
    "def ",
    "class ",
    "import ",
    "from ",
    "function ",
    "const ",
    "let ",
    "var ",
    "return ",
    "async ",
    "await ",
    "SELECT ",
    "INSERT ",
    "UPDATE ",
    "DELETE ",
    "CREATE TABLE",
    "=>",
    "{",
    "}",
    "</",
    "/>",
    "==",
    "!=",
)


def get_clipboard_text() -> str:
    """Read current clipboard text using pyperclip with macOS pbpaste fallback."""
    if pyperclip is not None:
        try:
            text = pyperclip.paste()
            return text if isinstance(text, str) else str(text)
        except Exception:
            if sys.platform != "darwin":
                raise

    if sys.platform == "darwin":
        result = subprocess.run(
            ["pbpaste"],
            capture_output=True,
            text=True,
            check=True,
        )
        return result.stdout

    raise RuntimeError(
        "Unable to access clipboard. Install pyperclip and a system clipboard utility (e.g. xclip/xsel on Linux)."
    )


def set_clipboard_text(text: str) -> None:
    """Write text to the system clipboard using pyperclip with macOS pbcopy fallback."""
    if pyperclip is not None:
        try:
            pyperclip.copy(text)
            return
        except Exception:
            if sys.platform != "darwin":
                raise

    if sys.platform == "darwin":
        subprocess.run(
            ["pbcopy"],
            input=text,
            text=True,
            check=True,
        )
        return

    raise RuntimeError(
        "Unable to write to clipboard. Install pyperclip and a system clipboard utility (e.g. xclip/xsel on Linux)."
    )


def looks_like_secret(text: str) -> Optional[str]:
    """Return the matched secret label if text looks like a secret, else None."""
    for label, pattern in SECRET_PATTERNS:
        if pattern.search(text):
            return label
    return None


def classify_snippet(text: str) -> str:
    """Auto-tag a clipboard snippet into url, email, command, code, or text."""
    stripped = text.strip()
    if not stripped:
        return "text"

    first_line = stripped.splitlines()[0].strip()

    if "\n" not in stripped and URL_RE.match(stripped):
        return "url"

    if "\n" not in stripped and EMAIL_RE.match(stripped):
        return "email"

    lowered_first = first_line.lower()
    if "\n" not in stripped and (
        lowered_first.startswith(COMMAND_PREFIXES)
        or first_line.startswith("$ ")
    ):
        return "command"

    if any(token in stripped for token in CODE_INDICATORS):
        return "code"

    if "\n" in stripped and any(
        line.lstrip().startswith(COMMAND_PREFIXES) for line in stripped.splitlines()
    ):
        return "command"

    return "text"


def utc_now_iso() -> str:
    """Return the current UTC timestamp in ISO-8601 format."""
    return datetime.now(timezone.utc).isoformat()


def format_time_ago(iso_timestamp: str) -> str:
    """Format an ISO-8601 timestamp as a human-friendly relative time string."""
    try:
        dt = datetime.fromisoformat(iso_timestamp)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
    except ValueError:
        return iso_timestamp

    seconds = max(0, int((datetime.now(timezone.utc) - dt).total_seconds()))
    if seconds < 5:
        return "just now"
    if seconds < 60:
        return f"{seconds}s ago"
    minutes = seconds // 60
    if minutes < 60:
        return f"{minutes}m ago"
    hours = minutes // 60
    if hours < 24:
        return f"{hours}h ago"
    days = hours // 24
    return f"{days}d ago"


def make_preview(text: str, max_len: int = 64) -> str:
    """Collapse whitespace for a single-line table/feed preview."""
    collapsed = " ".join(text.split())
    if len(collapsed) <= max_len:
        return collapsed
    return collapsed[: max_len - 1] + "…"


class ClipVaultDB:
    """SQLite storage layer for ClipVault."""

    def __init__(self, db_path: Path = DEFAULT_DB_PATH) -> None:
        self.db_path = Path(db_path)
        self.conn = sqlite3.connect(self.db_path)
        self.conn.row_factory = sqlite3.Row
        self._init_schema()

    def _init_schema(self) -> None:
        self.conn.execute(
            """
            CREATE TABLE IF NOT EXISTS clips (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL UNIQUE,
                tag TEXT NOT NULL DEFAULT 'text',
                pinned INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        self.conn.execute(
            "CREATE INDEX IF NOT EXISTS idx_clips_updated_at ON clips(updated_at DESC)"
        )
        self.conn.execute("CREATE INDEX IF NOT EXISTS idx_clips_tag ON clips(tag)")
        self.conn.commit()

    def close(self) -> None:
        self.conn.close()

    def save_clip(self, content: str, tag: Optional[str] = None) -> tuple[int, str, bool]:
        """Insert a new clip or bump updated_at if it already exists.

        Returns (clip_id, tag, is_new).
        """
        resolved_tag = tag or classify_snippet(content)
        now = utc_now_iso()
        existing = self.conn.execute(
            "SELECT id, tag FROM clips WHERE content = ?",
            (content,),
        ).fetchone()

        if existing is not None:
            self.conn.execute(
                "UPDATE clips SET updated_at = ? WHERE id = ?",
                (now, existing["id"]),
            )
            self.conn.commit()
            return int(existing["id"]), str(existing["tag"]), False

        cursor = self.conn.execute(
            """
            INSERT INTO clips (content, tag, pinned, created_at, updated_at)
            VALUES (?, ?, 0, ?, ?)
            """,
            (content, resolved_tag, now, now),
        )
        self.conn.commit()
        return int(cursor.lastrowid), resolved_tag, True

    def list_clips(
        self,
        limit: int = 15,
        tag: Optional[str] = None,
    ) -> list[sqlite3.Row]:
        """Fetch recent clips ordered by pinned status and most recent update."""
        if tag:
            return self.conn.execute(
                """
                SELECT id, content, tag, pinned, created_at, updated_at
                FROM clips
                WHERE tag = ?
                ORDER BY pinned DESC, updated_at DESC
                LIMIT ?
                """,
                (tag, limit),
            ).fetchall()

        return self.conn.execute(
            """
            SELECT id, content, tag, pinned, created_at, updated_at
            FROM clips
            ORDER BY pinned DESC, updated_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()

    def search_clips(self, query: str, limit: int = 25) -> list[sqlite3.Row]:
        """Case-insensitive substring search across saved snippets."""
        pattern = f"%{query}%"
        return self.conn.execute(
            """
            SELECT id, content, tag, pinned, created_at, updated_at
            FROM clips
            WHERE content LIKE ? COLLATE NOCASE
               OR tag LIKE ? COLLATE NOCASE
            ORDER BY pinned DESC, updated_at DESC
            LIMIT ?
            """,
            (pattern, pattern, limit),
        ).fetchall()

    def get_clip(self, clip_id: int) -> Optional[sqlite3.Row]:
        """Fetch a single clip by ID."""
        return self.conn.execute(
            "SELECT id, content, tag, pinned, created_at, updated_at FROM clips WHERE id = ?",
            (clip_id,),
        ).fetchone()

    def toggle_pin(self, clip_id: int) -> Optional[bool]:
        """Toggle pin status for a clip. Returns new pin state, or None if not found."""
        row = self.get_clip(clip_id)
        if row is None:
            return None
        new_pinned = 0 if row["pinned"] else 1
        self.conn.execute(
            "UPDATE clips SET pinned = ? WHERE id = ?",
            (new_pinned, clip_id),
        )
        self.conn.commit()
        return bool(new_pinned)

    def delete_clip(self, clip_id: int) -> bool:
        """Delete a clip by ID. Returns True if a row was deleted."""
        cursor = self.conn.execute("DELETE FROM clips WHERE id = ?", (clip_id,))
        self.conn.commit()
        return cursor.rowcount > 0

    def clear_clips(self, include_pinned: bool = False) -> int:
        """Delete unpinned clips (or all clips if include_pinned=True). Returns count."""
        if include_pinned:
            cursor = self.conn.execute("DELETE FROM clips")
        else:
            cursor = self.conn.execute("DELETE FROM clips WHERE pinned = 0")
        self.conn.commit()
        return cursor.rowcount


TAG_STYLES = {
    "url": "cyan",
    "code": "magenta",
    "command": "green",
    "email": "yellow",
    "text": "white",
}


def render_clips_table(rows: list[sqlite3.Row], title: str) -> None:
    """Render a list of clip rows as a crisp Rich table."""
    if not rows:
        console.print(f"[dim]No clipboard entries found ({title}).[/dim]")
        return

    table = Table(
        title=title,
        box=box.ROUNDED,
        header_style="bold cyan",
        show_lines=False,
    )
    table.add_column("ID", style="bold white", justify="right", no_wrap=True)
    table.add_column("Tag", no_wrap=True)
    table.add_column("Pin", justify="center", no_wrap=True)
    table.add_column("Preview", overflow="fold")
    table.add_column("Time Ago", style="dim", justify="right", no_wrap=True)

    for row in rows:
        tag = str(row["tag"])
        tag_style = TAG_STYLES.get(tag, "white")
        pin_badge = "[yellow]★[/yellow]" if row["pinned"] else "[dim]—[/dim]"
        table.add_row(
            str(row["id"]),
            f"[{tag_style}]{tag}[/{tag_style}]",
            pin_badge,
            make_preview(str(row["content"])),
            format_time_ago(str(row["updated_at"])),
        )

    console.print(table)


def cmd_watch(db: ClipVaultDB, allow_secrets: bool) -> int:
    """Continuously poll the clipboard and save new entries."""
    guard_status = "[yellow]disabled[/yellow]" if allow_secrets else "[green]enabled[/green]"
    console.print(
        Panel.fit(
            f"[bold cyan]ClipVault Watcher[/bold cyan]\n"
            f"Database: [dim]{db.db_path}[/dim]\n"
            f"Secret Guard: {guard_status}  |  Interval: [dim]{POLL_INTERVAL_SECONDS}s[/dim]\n"
            f"[dim]Press Ctrl+C to stop.[/dim]",
            border_style="cyan",
        )
    )

    last_seen: Optional[str] = None
    try:
        initial = get_clipboard_text()
        if initial and initial.strip():
            last_seen = initial
    except Exception as exc:
        console.print(f"[red]Clipboard error:[/red] {exc}")
        return 1

    try:
        while True:
            time.sleep(POLL_INTERVAL_SECONDS)
            try:
                current = get_clipboard_text()
            except Exception:
                continue

            if not current or not current.strip() or current == last_seen:
                continue

            last_seen = current

            if not allow_secrets:
                secret_kind = looks_like_secret(current)
                if secret_kind is not None:
                    console.print(
                        f"[dim]\\[skipped: looks like a secret ({secret_kind})][/dim]"
                    )
                    continue

            clip_id, tag, is_new = db.save_clip(current)
            tag_style = TAG_STYLES.get(tag, "white")
            action = "captured" if is_new else "bumped"
            preview = make_preview(current, max_len=58)
            line = Text()
            line.append(f"[{datetime.now().strftime('%H:%M:%S')}] ", style="dim")
            line.append(f"#{clip_id} ", style="bold white")
            line.append(f"[{tag}] ", style=tag_style)
            line.append(f"({action}) ", style="dim")
            line.append(preview)
            console.print(line)
    except KeyboardInterrupt:
        console.print("\n[dim]ClipVault watcher stopped.[/dim]")
        return 0


def cmd_list(db: ClipVaultDB, limit: int, tag: Optional[str]) -> int:
    rows = db.list_clips(limit=limit, tag=tag)
    subtitle = f"tag={tag}" if tag else f"latest {limit}"
    render_clips_table(rows, f"ClipVault History ({subtitle})")
    return 0


def cmd_search(db: ClipVaultDB, query: str) -> int:
    rows = db.search_clips(query)
    render_clips_table(rows, f'Search: "{query}"')
    return 0


def cmd_copy(db: ClipVaultDB, clip_id: int) -> int:
    row = db.get_clip(clip_id)
    if row is None:
        console.print(f"[red]Clip #{clip_id} not found.[/red]")
        return 1

    set_clipboard_text(str(row["content"]))
    console.print(
        f"[green]Copied clip #{clip_id}[/green] [dim]({make_preview(str(row['content']), 50)})[/dim]"
    )
    return 0


def cmd_pick(db: ClipVaultDB) -> int:
    """Interactive filter-and-copy loop."""
    console.print(
        "[bold cyan]ClipVault Interactive Picker[/bold cyan] "
        "[dim](type a keyword to filter, an ID to copy, or 'q' to quit)[/dim]"
    )
    query = ""
    while True:
        rows = db.search_clips(query, limit=15) if query else db.list_clips(limit=15)
        title = f'Filter: "{query}"' if query else "Recent Clips"
        render_clips_table(rows, title)

        try:
            user_input = Prompt.ask(
                "[bold]Filter keyword or ID[/bold] [dim](q to quit, enter to reset)[/dim]",
                default="",
            ).strip()
        except (EOFError, KeyboardInterrupt):
            console.print("\n[dim]Cancelled.[/dim]")
            return 0

        if user_input.lower() in {"q", "quit", "exit"}:
            return 0

        if user_input.isdigit():
            clip_id = int(user_input)
            if cmd_copy(db, clip_id) == 0:
                return 0
            continue

        query = user_input


def cmd_pin(db: ClipVaultDB, clip_id: int) -> int:
    new_state = db.toggle_pin(clip_id)
    if new_state is None:
        console.print(f"[red]Clip #{clip_id} not found.[/red]")
        return 1
    status = "[yellow]pinned ★[/yellow]" if new_state else "[dim]unpinned[/dim]"
    console.print(f"Clip #{clip_id} is now {status}.")
    return 0


def cmd_delete(db: ClipVaultDB, clip_id: int) -> int:
    if not db.delete_clip(clip_id):
        console.print(f"[red]Clip #{clip_id} not found.[/red]")
        return 1
    console.print(f"[green]Deleted clip #{clip_id}.[/green]")
    return 0


def cmd_clear(db: ClipVaultDB, clear_all: bool) -> int:
    deleted = db.clear_clips(include_pinned=clear_all)
    scope = "all clips (including pinned)" if clear_all else "unpinned clips"
    console.print(f"[green]Cleared {deleted} {scope}.[/green]")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="clipvault",
        description="ClipVault — 100% local, privacy-first clipboard history searcher.",
    )
    parser.add_argument(
        "--db",
        type=Path,
        default=DEFAULT_DB_PATH,
        help=f"Path to SQLite database (default: {DEFAULT_DB_PATH})",
    )

    subparsers = parser.add_subparsers(dest="command", required=True)

    watch_parser = subparsers.add_parser(
        "watch",
        help="Continuously poll clipboard and save new entries.",
    )
    watch_parser.add_argument(
        "--allow-secrets",
        action="store_true",
        help="Disable Secret Guard and save entries that look like API keys or tokens.",
    )

    list_parser = subparsers.add_parser(
        "list",
        help="Show recent clipboard history.",
    )
    list_parser.add_argument(
        "--limit",
        type=int,
        default=15,
        help="Maximum number of entries to show (default: 15).",
    )
    list_parser.add_argument(
        "--tag",
        choices=VALID_TAGS,
        help="Filter entries by auto-assigned tag.",
    )

    search_parser = subparsers.add_parser(
        "search",
        help="Case-insensitive search across saved snippets.",
    )
    search_parser.add_argument("query", help="Search keyword or phrase.")

    copy_parser = subparsers.add_parser(
        "copy",
        help="Copy a saved entry back to the system clipboard.",
    )
    copy_parser.add_argument("id", type=int, help="Clip ID to copy.")

    subparsers.add_parser(
        "pick",
        help="Interactive filter-and-copy loop.",
    )

    pin_parser = subparsers.add_parser(
        "pin",
        help="Toggle pin status on a clip so clear won't remove it.",
    )
    pin_parser.add_argument("id", type=int, help="Clip ID to pin/unpin.")

    delete_parser = subparsers.add_parser(
        "delete",
        help="Delete a single clip by ID.",
    )
    delete_parser.add_argument("id", type=int, help="Clip ID to delete.")

    clear_parser = subparsers.add_parser(
        "clear",
        help="Delete unpinned clips (pass --all to delete pinned clips too).",
    )
    clear_parser.add_argument(
        "--all",
        action="store_true",
        help="Also delete pinned clips.",
    )

    return parser


def main(argv: Optional[list[str]] = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)

    db = ClipVaultDB(args.db)
    try:
        if args.command == "watch":
            return cmd_watch(db, allow_secrets=args.allow_secrets)
        if args.command == "list":
            return cmd_list(db, limit=args.limit, tag=args.tag)
        if args.command == "search":
            return cmd_search(db, query=args.query)
        if args.command == "copy":
            return cmd_copy(db, clip_id=args.id)
        if args.command == "pick":
            return cmd_pick(db)
        if args.command == "pin":
            return cmd_pin(db, clip_id=args.id)
        if args.command == "delete":
            return cmd_delete(db, clip_id=args.id)
        if args.command == "clear":
            return cmd_clear(db, clear_all=args.all)
        parser.print_help()
        return 1
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
