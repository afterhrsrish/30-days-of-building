# Local Syllabus / PDF Summarizer (Ollama)

A 100% local CLI tool that extracts text from course syllabi or study PDFs using `pypdf` and generates a **5-bullet cheat sheet** plus **5 practice quiz questions** (with an **Answer Key** separated at the bottom) using a local [Ollama](https://ollama.com/) model (`llama3.2:3b` by default).

If Ollama isn't running, it automatically falls back to a built-in offline extractive summary so it still works without an LLM server.

## Features

- **100% Local & Private**: Uses your local Ollama instance (`http://localhost:11434/api/generate`) — no API keys or cloud uploads.
- **Scanned PDF Detection**: Detects image-only/scanned PDFs with no selectable text and alerts you cleanly instead of sending empty input.
- **Cheat Sheet + Practice Quiz**: Outputs a 5-bullet cheat sheet, 5 practice quiz questions, and a separated Answer Key at the bottom.
- **Offline Extractive Fallback**: Automatically generates an extractive 5-bullet summary and fill-in-the-blank quiz if Ollama isn't running.
- **Markdown Export**: Save results directly to a `.md` file with `--out`.

## Prerequisites (Ollama + `llama3.2:3b`)

1. Install Ollama from [ollama.com](https://ollama.com/) (or via Homebrew on macOS):
   ```bash
   brew install ollama
   ```
2. Start the Ollama server:
   ```bash
   ollama serve
   ```
3. Pull the default model (`llama3.2:3b`):
   ```bash
   ollama pull llama3.2:3b
   ```

## Installation

```bash
cd day-03-syllabus-summarizer
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Usage

Summarize a PDF using the default `llama3.2:3b` model:

```bash
python3 summarizer.py path/to/syllabus.pdf
```

Use a different local Ollama model:

```bash
python3 summarizer.py path/to/syllabus.pdf --model qwen2.5:3b
```

Save the generated cheat sheet and quiz as a Markdown file:

```bash
python3 summarizer.py path/to/syllabus.pdf --out syllabus_notes.md
```

Export as a clean, formatted PDF:

```bash
python3 summarizer.py path/to/syllabus.pdf --out notes.pdf
```
