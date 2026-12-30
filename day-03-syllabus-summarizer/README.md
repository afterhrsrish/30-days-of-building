# Local Syllabus / PDF Summarizer (Ollama)

A 100% local CLI tool that extracts text from course syllabi or study PDFs using `pypdf` and generates a **5-bullet cheat sheet** plus **5 practice quiz questions** (with an **Answer Key** separated at the bottom) using a local [Ollama](https://ollama.com/) model (`llama3.2:3b` by default).

If Ollama isn't running, it automatically falls back to a built-in offline extractive summary so it still works without an LLM server.

## Features

- **100% Local & Private**: Runs on your own machine via Ollama (`http://localhost:11434/api/generate`) — no API keys or cloud uploads.
- **Scanned PDF Detection**: Detects image-only/scanned PDFs with no selectable text and alerts you cleanly instead of sending empty input.
- **Cheat Sheet + Practice Quiz**: Outputs a 5-bullet cheat sheet, 5 practice quiz questions, and a separated Answer Key at the bottom.
- **Markdown & PDF Export**: Save results as Markdown (`--out notes.md`) or a clean formatted PDF (`--out notes.pdf`).
- **Offline Extractive Fallback**: Automatically generates an extractive 5-bullet summary and fill-in-the-blank quiz if Ollama isn't running.

---

## Step 1: Clone the Repository

Open your terminal and clone the repo, then move into this project folder:

```bash
git clone https://github.com/afterhrsrish/30-days-of-building.git && cd 30-days-of-building/day-03-syllabus-summarizer
```

---

## Step 2: Prerequisites (Ollama + `llama3.2:3b`)

### 1. Install Ollama

- **macOS (Homebrew)**:
  ```bash
  brew install ollama
  ```
- **macOS (Desktop App)**: Download and install the macOS `.dmg` from [ollama.com/download](https://ollama.com/download), then open the **Ollama** app from Applications.
- **Windows**: Download and run the Windows installer from [ollama.com/download](https://ollama.com/download).
- **Linux**:
  ```bash
  curl -fsSL https://ollama.com/install.sh | sh
  ```

### 2. Start Ollama & Pull the Model

> **Important:** Keep `ollama serve` running in one Terminal tab (or keep the Ollama desktop app open in the background) before running `summarizer.py`.

In your terminal, start the server (skip this if the Ollama desktop app is already running):

```bash
ollama serve
```

In a **second Terminal tab**, download the default `llama3.2:3b` model (~2 GB, one-time download):

```bash
ollama pull llama3.2:3b
```

---

## Step 3: Set Up Python Virtual Environment & Install

Make sure you are inside `30-days-of-building/day-03-syllabus-summarizer`, then create a virtual environment and install dependencies.

### macOS / Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Windows (Command Prompt / PowerShell)

```bat
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

---

## Step 4: Usage Examples

Run the summarizer on a PDF (wrap paths with spaces in quotes):

```bash
python3 summarizer.py ~/Downloads/"My Syllabus.pdf"
```

Export the cheat sheet and quiz as a **Markdown** file:

```bash
python3 summarizer.py ~/Downloads/"My Syllabus.pdf" --out notes.md
```

Export the cheat sheet and quiz as a clean, formatted **PDF**:

```bash
python3 summarizer.py ~/Downloads/"My Syllabus.pdf" --out notes.pdf
```

Swap to a different local Ollama model (make sure you ran `ollama pull qwen2.5:3b` first):

```bash
python3 summarizer.py ~/Downloads/"My Syllabus.pdf" --model qwen2.5:3b
```

---

## Quick Troubleshooting

- **`command not found: ollama`**
  Ollama isn't installed or isn't on your `PATH`. On macOS, install it with `brew install ollama` or download the desktop app from [ollama.com/download](https://ollama.com/download), then open a new terminal window and try again.
- **`No such file or directory`**
  - Check that you are inside `30-days-of-building/day-03-syllabus-summarizer` before running `python3 summarizer.py ...`.
  - Check that your PDF path is spelled right and **wrap any path containing spaces in quotes** (e.g., `~/Downloads/"My Syllabus.pdf"`).
- **Ollama isn't running (offline fallback triggers)**
  If you see `Warning: Ollama unavailable or failed ... Falling back to offline extractive summary`, Ollama is not active on port `11434`. Open the **Ollama** app or run `ollama serve` in a separate Terminal tab, then re-run the command. (The script will still produce a basic offline extractive summary in the meantime.)
