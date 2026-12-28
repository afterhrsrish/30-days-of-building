# macOS Screenshot Auto-Organizer

A lightweight Python utility that watches `~/Desktop` in real time for new macOS screenshots and automatically moves them into monthly folders at `~/Desktop/Screenshots/YYYY-MM/`.

## Features

- **Real-time monitoring** using `watchdog` (no polling loop).
- **Safe write delay**: waits 1 second after creation so macOS finishes writing the file before moving it.
- **Smart date sorting**: extracts `YYYY-MM` from the screenshot filename (e.g. `Screenshot 2026-12-28 at 7.21.03 PM.png` → `2026-12`), falling back to the current month if no date is found.
- **Collision-safe**: appends `_1`, `_2`, etc. if a file with the same name already exists in the destination folder.
- **Dry-run & backlog support**: preview changes with `--dry-run` or organize existing Desktop screenshots with `--organize-existing`.

## Installation (macOS)

```bash
cd day-02-screenshot-organizer
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Usage

Start watching `~/Desktop` in real time:

```bash
python3 organizer.py
```

Preview what would be moved without modifying any files:

```bash
python3 organizer.py --dry-run
```

Organize screenshots already sitting on `~/Desktop` first, then keep watching:

```bash
python3 organizer.py --organize-existing
```

Combine both flags to preview organizing existing screenshots and live captures:

```bash
python3 organizer.py --organize-existing --dry-run
```

Press `Ctrl+C` at any time to stop the watcher cleanly.
