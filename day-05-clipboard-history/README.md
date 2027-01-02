# ClipVault — Local Clipboard History Searcher

**Day 05** of [30 Days of Building](../README.md) — a 100% local, privacy-first Python CLI tool that watches your clipboard, auto-tags snippets, skips likely secrets, and lets you search and re-copy anything in milliseconds.

- **100% Local:** Everything is stored in `~/.clipvault.db` (SQLite) on your machine. No cloud sync, no telemetry.
- **Auto-Tagging:** Automatically categorizes snippets as `url`, `code`, `command`, `email`, or `text`.
- **Smart Deduplication:** Re-copying an existing snippet bumps its timestamp instead of creating duplicates.
- **Secret Guard:** Automatically skips API keys, Bearer tokens, and JWTs in `watch` mode.

---

## Setup

### 1. Clone the repository

```bash
git clone https://github.com/afterhrsrish/30-days-of-building.git
cd 30-days-of-building/day-05-clipboard-history
```

### 2. Create a virtual environment & install dependencies

#### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

#### Windows (PowerShell)

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

#### Windows (Command Prompt)

```cmd
python -m venv .venv
.venv\Scripts\activate.bat
pip install -r requirements.txt
```

---

## Usage

### `watch` — Capture clipboard history in real time

Polls the clipboard every `0.5s`, auto-tags new snippets, and prints a live feed:

```bash
python clipvault.py watch
```

To allow saving entries that look like API keys or tokens (disabled by default):

```bash
python clipvault.py watch --allow-secrets
```

### `list` — View recent clipboard history

```bash
python clipvault.py list
python clipvault.py list --limit 25
python clipvault.py list --tag url
```

Supported tags: `url`, `code`, `command`, `email`, `text`.

### `search` — Search saved snippets

Case-insensitive search across snippet content and tags:

```bash
python clipvault.py search "docker"
```

### `copy` — Copy a snippet back to the clipboard

```bash
python clipvault.py copy 4
```

### `pick` — Interactive filter & copy

Opens an interactive loop where you can type keywords to filter results, enter an ID to copy it immediately, or type `q` to quit:

```bash
python clipvault.py pick
```

### `pin` — Protect important snippets from `clear`

Toggles the pin status (`★`) on an entry:

```bash
python clipvault.py pin 4
```

### `delete` — Remove a single snippet

```bash
python clipvault.py delete 4
```

### `clear` — Clear history

Deletes all **unpinned** entries (pinned `★` entries are kept):

```bash
python clipvault.py clear
```

To delete **everything** including pinned entries:

```bash
python clipvault.py clear --all
```

---

## How Secret Guard Works

Before saving any copied text in `watch` mode, ClipVault runs local regex checks against common secret formats:

- OpenAI / Anthropic keys (`sk-...`, `sk-proj-...`, `sk-ant-...`)
- GitHub tokens (`ghp_...`, `gho_...`, `github_pat_...`)
- Google / Gemini API keys (`AIza...`)
- AWS Access Key IDs (`AKIA...`)
- `Bearer <token>` headers
- JSON Web Tokens (JWTs starting with `eyJ...`)

When a match is found, ClipVault skips saving it to SQLite and prints a subtle `[skipped: looks like a secret]` notice in the terminal. Pass `--allow-secrets` to `watch` if you ever want to disable this check.

---

## Troubleshooting

- **Linux: `Pyperclip could not find a copy/paste mechanism for your system`**
  Install `xclip` or `xsel` (X11), or `wl-clipboard` (Wayland):
  ```bash
  sudo apt install xclip
  ```
- **macOS: Clipboard access issues**
  ClipVault automatically falls back to macOS's built-in `pbpaste` and `pbcopy` commands if `pyperclip` encounters an issue.
- **Windows PowerShell: `Activate.ps1 cannot be loaded because running scripts is disabled`**
  Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use Command Prompt (`cmd`) with `.venv\Scripts\activate.bat`.
- **Want to use a separate database file?**
  Pass `--db /path/to/custom.db` before any subcommand, e.g. `python clipvault.py --db ./work.db list`.
