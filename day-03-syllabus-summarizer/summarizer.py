#!/usr/bin/env python3
"""Local Syllabus / PDF Summarizer powered by Ollama with offline fallback."""

import argparse
import re
import sys
from collections import Counter
from pathlib import Path

import requests
from pypdf import PdfReader
from pypdf.errors import PdfReadError

OLLAMA_URL = "http://localhost:11434/api/generate"
DEFAULT_MODEL = "llama3.2:3b"
MAX_PROMPT_CHARS = 24000
MIN_EXTRACTED_CHARS = 50

STOPWORDS = {
    "a", "about", "above", "after", "again", "against", "all", "am", "an",
    "and", "any", "are", "as", "at", "be", "because", "been", "before",
    "being", "below", "between", "both", "but", "by", "can", "could", "did",
    "do", "does", "doing", "down", "during", "each", "few", "for", "from",
    "further", "had", "has", "have", "having", "he", "her", "here", "hers",
    "herself", "him", "himself", "his", "how", "i", "if", "in", "into", "is",
    "it", "its", "itself", "just", "me", "more", "most", "my", "myself",
    "no", "nor", "not", "now", "of", "off", "on", "once", "only", "or",
    "other", "our", "ours", "ourselves", "out", "over", "own", "same", "she",
    "should", "so", "some", "such", "than", "that", "the", "their", "theirs",
    "them", "themselves", "then", "there", "these", "they", "this", "those",
    "through", "to", "too", "under", "until", "up", "very", "was", "we",
    "were", "what", "when", "where", "which", "while", "who", "whom", "why",
    "will", "with", "you", "your", "yours", "yourself", "yourselves",
}


class ScannedPDFError(ValueError):
    """Raised when a PDF appears to be scanned or image-only."""


def extract_text_from_pdf(pdf_path: Path) -> tuple[str, int]:
    """Extract text from a PDF file and detect scanned/image-only PDFs."""
    try:
        reader = PdfReader(str(pdf_path))
    except PdfReadError as exc:
        raise ValueError(f"Failed to read PDF '{pdf_path}': {exc}") from exc

    if reader.is_encrypted:
        try:
            decrypt_result = reader.decrypt("")
            if decrypt_result == 0:
                raise ValueError(
                    f"PDF '{pdf_path}' is password-protected and cannot be read."
                )
        except Exception as exc:
            raise ValueError(
                f"PDF '{pdf_path}' is encrypted and could not be decrypted: {exc}"
            ) from exc

    page_texts: list[str] = []
    for page in reader.pages:
        text = page.extract_text() or ""
        if text.strip():
            page_texts.append(text.strip())

    combined_text = "\n\n".join(page_texts)
    alnum_count = sum(1 for ch in combined_text if ch.isalnum())
    if alnum_count < MIN_EXTRACTED_CHARS:
        raise ScannedPDFError(
            f"No selectable text found in '{pdf_path}' "
            f"(extracted {alnum_count} alphanumeric characters across {len(reader.pages)} pages). "
            "This appears to be a scanned or image-only PDF. "
            "Run OCR on it first (e.g. `ocrmypdf input.pdf output.pdf`)."
        )

    return combined_text, len(reader.pages)


def build_prompt(text: str, source_name: str) -> str:
    """Construct the Ollama prompt for a 5-bullet cheat sheet and 5-question quiz."""
    excerpt = text[:MAX_PROMPT_CHARS]
    if len(text) > MAX_PROMPT_CHARS:
        excerpt += "\n\n[Note: Document truncated to fit local model context.]"

    return (
        f"You are a helpful study assistant. Analyze the following document ({source_name}) "
        "and output clean Markdown with EXACTLY these three sections:\n\n"
        "## 5-Bullet Cheat Sheet\n"
        "- Provide exactly 5 concise, high-signal bullet points summarizing the core topics, "
        "key concepts, or requirements.\n\n"
        "## Practice Quiz\n"
        "1. Write 5 numbered practice questions (1 to 5) that test understanding of the material. "
        "Do NOT include answers in this section.\n\n"
        "---\n\n"
        "## Answer Key\n"
        "1. Provide the numbered answers (1 to 5) matching the Practice Quiz questions above.\n\n"
        "Document text:\n"
        f"{excerpt}"
    )


def summarize_with_ollama(text: str, model: str, source_name: str) -> str:
    """Send extracted text to the local Ollama /api/generate endpoint."""
    payload = {
        "model": model,
        "prompt": build_prompt(text, source_name),
        "stream": False,
    }
    response = requests.post(OLLAMA_URL, json=payload, timeout=180)
    if response.status_code == 404:
        raise RuntimeError(
            f"Ollama model '{model}' not found. Run `ollama pull {model}` first."
        )
    response.raise_for_status()
    data = response.json()
    result = (data.get("response") or "").strip()
    if not result:
        raise RuntimeError("Ollama returned an empty response.")
    return f"# Summary: {source_name}\n\n*Generated locally via Ollama (`{model}`)*\n\n{result}"


def _split_sentences(text: str) -> list[str]:
    """Split raw PDF text into clean candidate sentences."""
    normalized = re.sub(r"\s+", " ", text).strip()
    raw_sentences = re.split(r"(?<=[.!?])\s+", normalized)
    return [
        s.strip()
        for s in raw_sentences
        if 35 <= len(s.strip()) <= 260 and sum(c.isalpha() for c in s) >= 20
    ]


def offline_extractive_summary(text: str, source_name: str) -> str:
    """Generate a simple offline extractive cheat sheet and quiz when Ollama is unavailable."""
    words = re.findall(r"[a-zA-Z]{3,}", text.lower())
    freq = Counter(w for w in words if w not in STOPWORDS)

    sentences = _split_sentences(text)
    if not sentences:
        lines = [ln.strip() for ln in text.splitlines() if len(ln.strip()) >= 20]
        sentences = lines[:10] if lines else [text[:200].strip()]

    scored: list[tuple[float, int, str]] = []
    for idx, sent in enumerate(sentences):
        tokens = [w for w in re.findall(r"[a-zA-Z]{3,}", sent.lower()) if w not in STOPWORDS]
        score = sum(freq[w] for w in tokens) / max(len(tokens), 1)
        scored.append((score, idx, sent))

    top_five = sorted(scored, key=lambda item: (-item[0], item[1]))[:5]
    top_five_ordered = sorted(top_five, key=lambda item: item[1])

    bullets = [f"- {sent}" for _, _, sent in top_five_ordered]
    while len(bullets) < 5:
        bullets.append("- Review the full document for additional details on this topic.")

    questions: list[str] = []
    answers: list[str] = []
    for i in range(5):
        sent = top_five_ordered[i % len(top_five_ordered)][2]
        candidate_terms = [
            w for w in re.findall(r"\b[A-Za-z][a-zA-Z0-9-]{3,}\b", sent)
            if w.lower() not in STOPWORDS
        ]
        target = max(candidate_terms, key=len) if candidate_terms else "concept"
        masked = re.sub(rf"\b{re.escape(target)}\b", "______", sent, count=1)
        if masked == sent:
            masked = f"Explain the significance of: {sent}"
        questions.append(f"{i + 1}. Fill in the blank / recall: {masked}")
        answers.append(f"{i + 1}. **{target}** — Context: {sent}")

    sections = [
        f"# Summary: {source_name}",
        "*Generated via offline extractive fallback (Ollama was not reachable)*",
        "## 5-Bullet Cheat Sheet\n" + "\n".join(bullets),
        "## Practice Quiz\n" + "\n".join(questions),
        "---",
        "## Answer Key\n" + "\n".join(answers),
    ]
    return "\n\n".join(sections)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    """Parse command-line arguments."""
    parser = argparse.ArgumentParser(
        description="100% local Syllabus / PDF Summarizer powered by Ollama."
    )
    parser.add_argument("pdf_path", type=Path, help="Path to the PDF file to summarize.")
    parser.add_argument(
        "--model",
        default=DEFAULT_MODEL,
        help=f"Ollama model name to use (default: {DEFAULT_MODEL}).",
    )
    parser.add_argument(
        "--out",
        type=Path,
        default=None,
        help="Optional path to save the generated Markdown output.",
    )
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    """CLI entry point."""
    args = parse_args(argv)
    pdf_path: Path = args.pdf_path

    if not pdf_path.exists() or not pdf_path.is_file():
        print(f"Error: PDF file not found: {pdf_path}", file=sys.stderr)
        return 1

    try:
        text, page_count = extract_text_from_pdf(pdf_path)
    except ScannedPDFError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 2
    except ValueError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(
        f"Extracted text from {page_count} page(s) of '{pdf_path.name}'.",
        file=sys.stderr,
    )

    try:
        markdown_output = summarize_with_ollama(text, args.model, pdf_path.name)
    except (requests.exceptions.RequestException, RuntimeError) as exc:
        print(
            f"Warning: Ollama unavailable or failed ({exc}). "
            "Falling back to offline extractive summary.",
            file=sys.stderr,
        )
        markdown_output = offline_extractive_summary(text, pdf_path.name)

    print(markdown_output)

    if args.out is not None:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(markdown_output + "\n", encoding="utf-8")
        print(f"\nSaved Markdown summary to {args.out}", file=sys.stderr)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
