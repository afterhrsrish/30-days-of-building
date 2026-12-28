#!/usr/bin/env python3
"""macOS Screenshot Auto-Organizer.

Monitors ~/Desktop for newly created macOS screenshots and organizes them into
~/Desktop/Screenshots/YYYY-MM/ based on the date in the filename.
"""

from __future__ import annotations

import argparse
from datetime import datetime
from pathlib import Path
import re
import shutil
import sys
import time

from watchdog.events import FileSystemEvent, FileSystemEventHandler
from watchdog.observers import Observer

DESKTOP_DIR = Path.home() / "Desktop"
SCREENSHOTS_DIR = DESKTOP_DIR / "Screenshots"
DATE_PATTERN = re.compile(r"\b(\d{4}-(?:0[1-9]|1[0-2]))-\d{2}\b")
SETTLE_DELAY_SECONDS = 1.0


def is_screenshot_file(path: Path) -> bool:
    """Return True if the path looks like a macOS screenshot PNG file."""
    return (
        path.name.startswith("Screenshot ")
        and path.suffix.lower() == ".png"
    )


def extract_year_month(filename: str) -> str:
    """Extract YYYY-MM from a screenshot filename, falling back to current month."""
    match = DATE_PATTERN.search(filename)
    if match:
        return match.group(1)
    return datetime.now().strftime("%Y-%m")


def resolve_destination_path(dest_dir: Path, filename: str) -> Path:
    """Return a non-colliding destination path inside dest_dir."""
    candidate = dest_dir / filename
    if not candidate.exists():
        return candidate

    stem = Path(filename).stem
    suffix = Path(filename).suffix
    counter = 1
    while True:
        numbered = dest_dir / f"{stem}_{counter}{suffix}"
        if not numbered.exists():
            return numbered
        counter += 1


def move_screenshot(
    src_path: Path,
    screenshots_root: Path = SCREENSHOTS_DIR,
    dry_run: bool = False,
) -> bool:
    """Move a single screenshot into YYYY-MM folder. Returns True if handled."""
    if not src_path.is_file() or not is_screenshot_file(src_path):
        return False

    year_month = extract_year_month(src_path.name)
    dest_dir = screenshots_root / year_month
    dest_path = resolve_destination_path(dest_dir, src_path.name)

    if dry_run:
        print(f"[DRY-RUN] Would move: {src_path.name} -> {dest_path}")
        return True

    dest_dir.mkdir(parents=True, exist_ok=True)
    shutil.move(str(src_path), str(dest_path))
    print(f"[MOVED] {src_path.name} -> {dest_path}")
    return True


class ScreenshotEventHandler(FileSystemEventHandler):
    """Watchdog handler that organizes newly created macOS screenshots."""

    def __init__(self, screenshots_root: Path, dry_run: bool = False) -> None:
        super().__init__()
        self.screenshots_root = screenshots_root
        self.dry_run = dry_run

    def _handle_path(self, raw_path: str) -> None:
        src_path = Path(raw_path)
        if not is_screenshot_file(src_path):
            return

        # Wait briefly so macOS finishes flushing the screenshot to disk.
        time.sleep(SETTLE_DELAY_SECONDS)

        if not src_path.exists():
            return

        try:
            move_screenshot(
                src_path,
                screenshots_root=self.screenshots_root,
                dry_run=self.dry_run,
            )
        except OSError as exc:
            print(f"[ERROR] Failed to move {src_path.name}: {exc}", file=sys.stderr)

    def on_created(self, event: FileSystemEvent) -> None:
        if not event.is_directory:
            self._handle_path(event.src_path)

    def on_moved(self, event: FileSystemEvent) -> None:
        if not event.is_directory and hasattr(event, "dest_path"):
            self._handle_path(event.dest_path)


def organize_existing_screenshots(
    desktop_dir: Path = DESKTOP_DIR,
    screenshots_root: Path = SCREENSHOTS_DIR,
    dry_run: bool = False,
) -> int:
    """Scan desktop_dir and organize any existing screenshot files."""
    print(f"[SCAN] Checking existing screenshots in {desktop_dir}...")
    moved_count = 0

    for entry in sorted(desktop_dir.iterdir()):
        if entry.is_file() and is_screenshot_file(entry):
            try:
                if move_screenshot(
                    entry,
                    screenshots_root=screenshots_root,
                    dry_run=dry_run,
                ):
                    moved_count += 1
            except OSError as exc:
                print(f"[ERROR] Failed to move {entry.name}: {exc}", file=sys.stderr)

    if moved_count == 0:
        print("[SCAN] No existing screenshots found on Desktop.")
    else:
        action = "Would organize" if dry_run else "Organized"
        print(f"[SCAN] {action} {moved_count} existing screenshot(s).")

    return moved_count


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(
        description="Automatically organize macOS screenshots into ~/Desktop/Screenshots/YYYY-MM/."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview moves without actually moving files.",
    )
    parser.add_argument(
        "--organize-existing",
        action="store_true",
        help="Organize screenshots already on ~/Desktop before starting the live watcher.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """Entry point for the macOS Screenshot Auto-Organizer."""
    args = parse_args(argv)

    if not DESKTOP_DIR.exists():
        print(f"[ERROR] Desktop directory not found: {DESKTOP_DIR}", file=sys.stderr)
        return 1

    mode_label = " (DRY-RUN)" if args.dry_run else ""
    print(f"[START] macOS Screenshot Auto-Organizer{mode_label}")
    print(f"[INFO] Watching: {DESKTOP_DIR}")
    print(f"[INFO] Target:   {SCREENSHOTS_DIR}/YYYY-MM/")

    if args.organize_existing:
        organize_existing_screenshots(
            desktop_dir=DESKTOP_DIR,
            screenshots_root=SCREENSHOTS_DIR,
            dry_run=args.dry_run,
        )

    handler = ScreenshotEventHandler(
        screenshots_root=SCREENSHOTS_DIR,
        dry_run=args.dry_run,
    )
    observer = Observer()
    observer.schedule(handler, str(DESKTOP_DIR), recursive=False)
    observer.start()

    print("[WATCHING] Press Ctrl+C to stop.")
    try:
        while observer.is_alive():
            observer.join(timeout=1.0)
    except KeyboardInterrupt:
        print("\n[STOP] Shutting down Screenshot Auto-Organizer...")
    finally:
        observer.stop()
        observer.join()
        print("[EXIT] Stopped cleanly.")

    return 0


if __name__ == "__main__":
    sys.exit(main())
