"""Extract a PDF or build an English draft for bilingual review."""

import argparse
import json
import os
import re
import time
from collections.abc import Callable, Generator
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit

import yaml
from dotenv import load_dotenv

from regqa.ingest.artifacts import publish, sha256
from regqa.ingest.parse_pdf import parse_pdf
from regqa.ingest.structure import Corpus
from regqa.translate.checks import load_glossary
from regqa.translate.review_log import PRIORITY
from regqa.translate.translate_sections import Translation, TranslationSettings, translate_sections


@contextmanager
def translation_client(
    model: str,
    settings: TranslationSettings,
    openai_base_url: str | None,
) -> Generator[Callable[[str], str]]:
    if openai_base_url:
        from httpx import TransportError
        from openai import APIConnectionError, APIStatusError, OpenAI

        key = os.environ.get("TRANSLATION_API_KEY")
        if urlsplit(openai_base_url).hostname in {"127.0.0.1", "localhost", "::1"}:
            key = key or os.environ.get("NINE_ROUTER_API_KEY")
        if not key:
            raise ValueError("Set TRANSLATION_API_KEY or NINE_ROUTER_API_KEY for this endpoint")
        with OpenAI(
            base_url=openai_base_url, api_key=key, timeout=settings.timeout_ms / 1000
        ) as client:

            def request(prompt: str) -> str:
                chunks: list[str] = []
                finish_reason = None
                try:
                    with client.chat.completions.create(
                        model=model,
                        messages=[{"role": "user", "content": prompt}],
                        temperature=settings.temperature,
                        max_tokens=settings.max_output_tokens,
                        response_format={
                            "type": "json_schema",
                            "json_schema": {
                                "name": "translation",
                                "strict": True,
                                "schema": Translation.model_json_schema(),
                            },
                        },
                        stream=True,
                    ) as stream:
                        for event in stream:
                            for choice in event.choices:
                                chunks.append(choice.delta.content or "")
                                finish_reason = choice.finish_reason or finish_reason
                except APIStatusError as error:
                    raise RuntimeError(
                        f"OpenAI-compatible API returned HTTP {error.status_code}"
                    ) from None
                except (APIConnectionError, TransportError) as error:
                    cause = error.__cause__ or error
                    raise RuntimeError(
                        f"OpenAI-compatible request failed ({type(cause).__name__})"
                    ) from None
                if finish_reason != "stop":
                    raise ValueError("OpenAI-compatible API did not return a complete translation")
                raw = "".join(chunks)
                # Some compatible providers wrap otherwise valid JSON in one Markdown fence.
                fenced = re.fullmatch(r"\s*\x60{3}(?:json)?\s*(.*?)\s*\x60{3}\s*", raw, re.I | re.S)
                return fenced[1] if fenced else raw

            yield request
        return

    from google import genai
    from google.genai import errors, types

    api_key = os.environ.get("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("Set GEMINI_API_KEY in the environment or local .env before translation")
    translation_schema = types.Schema(
        type=types.Type.OBJECT,
        properties={key: types.Schema(type=types.Type.STRING) for key in ("title", "text")},
        required=["title", "text"],
    )
    config = types.GenerateContentConfig(
        temperature=settings.temperature,
        response_mime_type="application/json",
        response_schema=translation_schema,
    )
    with genai.Client(
        api_key=api_key, http_options=types.HttpOptions(timeout=settings.timeout_ms)
    ) as gemini:

        def request_gemini(prompt: str) -> str:
            for attempt in range(5):
                try:
                    response = gemini.models.generate_content(
                        model=model, contents=prompt, config=config
                    )
                    break
                except errors.APIError as error:
                    if error.code not in {429, 500, 502, 503, 504} or attempt == 4:
                        raise RuntimeError(f"Gemini API returned HTTP {error.code}") from None
                except Exception as error:
                    if attempt == 4:
                        raise RuntimeError(
                            f"Gemini request failed ({type(error).__name__})"
                        ) from None
                time.sleep(5 * 2**attempt)
            else:
                raise RuntimeError("Gemini request failed after retries")
            if (
                not response.candidates
                or response.candidates[0].finish_reason != types.FinishReason.STOP
                or not response.text
            ):
                raise ValueError("Gemini did not return a complete translation")
            return response.text

        yield request_gemini


def build_english(
    corpus: Corpus,
    model: str,
    config_path: Path,
    glossary_path: Path,
    prompt_log: Path,
    checkpoint_path: Path | None = None,
    openai_base_url: str | None = None,
) -> Corpus:
    settings = TranslationSettings.model_validate(
        yaml.safe_load(config_path.read_text(encoding="utf-8"))
    )
    glossary = load_glossary(glossary_path)
    load_dotenv(".env")
    cached: dict[str, str] = {}
    if checkpoint_path and checkpoint_path.is_file():
        for line in checkpoint_path.read_text(encoding="utf-8").splitlines():
            if line.strip():
                entry = json.loads(line)
                cached[entry["prompt_hash"]] = entry["response"]

    with (
        translation_client(model, settings, openai_base_url) as request,
        prompt_log.open("x", encoding="utf-8") as log,
    ):

        def generate(prompt: str) -> str:
            key = sha256(prompt.encode("utf-8"))
            record = {"model": model, "prompt": prompt, "cached": key in cached}
            log.write(json.dumps(record, ensure_ascii=False) + "\n")
            log.flush()
            return cached[key] if key in cached else request(prompt)

        def remember(prompt: str, response: str) -> None:
            key = sha256(prompt.encode("utf-8"))
            if checkpoint_path is None or cached.get(key) == response:
                return
            checkpoint_path.parent.mkdir(parents=True, exist_ok=True)
            with checkpoint_path.open("a", encoding="utf-8") as file:
                entry = {"prompt_hash": key, "response": response}
                file.write(json.dumps(entry, ensure_ascii=False) + "\n")
            cached[key] = response

        return translate_sections(corpus, glossary, settings, generate, on_validated=remember)


def compatible_url(value: str) -> str:
    url = urlsplit(value)
    local = url.hostname in {"127.0.0.1", "localhost", "::1"}
    if (
        not url.hostname
        or url.username
        or url.password
        or url.query
        or url.fragment
        or not (url.scheme == "https" or (url.scheme == "http" and local))
    ):
        raise argparse.ArgumentTypeError("Use an HTTPS endpoint or an HTTP loopback endpoint")
    return value


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path, nargs="?")
    parser.add_argument("--output", type=Path)
    parser.add_argument("--model", help="Translator model ID for an English draft")
    parser.add_argument("--openai-base-url", type=compatible_url, help="OpenAI-compatible endpoint")
    parser.add_argument("--priority", action="store_true", help="Draft the 16 review sections")
    parser.add_argument("--prompt-log", type=Path, help="New JSONL file for verbatim prompts")
    parser.add_argument("--translation-config", type=Path, default=Path("data/translation.yaml"))
    parser.add_argument("--glossary", type=Path, default=Path("data/glossary.yaml"))
    parser.add_argument(
        "--checkpoint",
        type=Path,
        help="Optional JSONL checkpoint file to resume interrupted translation runs",
    )
    args = parser.parse_args()
    if bool(args.model) != bool(args.prompt_log):
        parser.error("--model and --prompt-log are required together")
    if args.openai_base_url and not args.model:
        parser.error("--openai-base-url requires --model")
    if args.priority and not args.model:
        parser.error("--priority requires --model")
    if args.model and args.output is None:
        parser.error("--model requires an explicit draft --output path")
    if args.pdf is None:
        pdfs = sorted(Path("data/source_id").glob("*.pdf"))
        if len(pdfs) != 1:
            parser.error("Provide a PDF path or place one PDF in data/source_id/")
        args.pdf = pdfs[0]
    default_output = args.output is None
    if default_output:
        args.output = Path(".tmp/corpus.id.json")
    paths = [path.resolve() for path in (args.output, args.prompt_log, args.checkpoint) if path]
    if len(paths) != len(set(paths)):
        parser.error("--output, --prompt-log and --checkpoint must be different paths")
    try:
        if args.output.exists():
            raise FileExistsError(f"Output already exists: {args.output}")
        corpus = parse_pdf(args.pdf)
        if args.priority:
            sections = [s for s in corpus["sections"] if s["section_id"] in PRIORITY]
            if len(sections) != len(PRIORITY):
                raise ValueError("PDF is missing one or more of the 16 priority sections")
            corpus["sections"] = sections
        if args.model:
            corpus = build_english(
                corpus,
                args.model,
                args.translation_config,
                args.glossary,
                args.prompt_log,
                checkpoint_path=args.checkpoint,
                openai_base_url=args.openai_base_url,
            )
        payload = (json.dumps(corpus, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
        if default_output:
            args.output.parent.mkdir(exist_ok=True)
        publish(args.output.parent, {args.output.name: payload})
    except (OSError, ValueError, ImportError, RuntimeError, yaml.YAMLError) as error:
        parser.exit(1, f"{error}\n")
    digest = sha256(payload)
    print(f"{len(corpus['sections'])} sections ({corpus['language']}) -> {args.output}")
    print(f"SHA-256 {digest}")


if __name__ == "__main__":
    main()
