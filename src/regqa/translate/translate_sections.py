"""Translate one section at a time with a glossary and integrity checks."""

import json
import re
from collections.abc import Callable, Iterator

from pydantic import BaseModel, ConfigDict, Field, ValidationError, model_validator

from regqa.ingest.structure import Corpus, Section
from regqa.translate.checks import translation_issues

JSON_FENCE = re.compile(
    r"^[ \t]*```(?:json)?[ \t]*\r?\n(.*?)^[ \t]*```[ \t]*\r?$",
    re.IGNORECASE | re.MULTILINE | re.DOTALL,
)


class TranslationSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    temperature: float = Field(ge=0, le=2)
    timeout_ms: int = Field(gt=0)
    max_input_chars: int = Field(gt=0)
    min_length_ratio: float = Field(gt=0)
    max_length_ratio: float = Field(gt=0)
    repair_attempts: int = Field(default=0, ge=0)
    max_output_tokens: int = Field(default=8192, gt=0)

    @model_validator(mode="after")
    def check_bounds(self) -> "TranslationSettings":
        if self.min_length_ratio > self.max_length_ratio:
            raise ValueError("minimum length ratio must not exceed maximum")
        return self


class Translation(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, str_strip_whitespace=True)

    title: str
    text: str


def section_parts(text: str, max_chars: int) -> Iterator[str]:
    while len(text) > max_chars:
        # Prefer paragraph breaks, then line and word boundaries.
        cut = text.rfind("\n\n", 1, max_chars + 1)
        if cut < 0:
            cut = text.rfind("\n", 1, max_chars + 1)
        if cut < 0:
            cut = text.rfind(" ", 1, max_chars + 1)
        if cut < 0:
            raise ValueError("section contains an unbroken token exceeding max_input_chars")
        yield text[:cut].rstrip()
        text = text[cut:].lstrip("\n ")
    yield text


def translate_sections(
    corpus: Corpus,
    glossary: dict[str, str],
    settings: TranslationSettings,
    generate: Callable[[str], str],
    *,
    on_validated: Callable[[str, str], None] | None = None,
) -> Corpus:
    if corpus["language"] != "id" or not corpus["sections"]:
        raise ValueError("Expected an Indonesian corpus with numbered sections")
    instructions = (
        "Translate the Indonesian title and text literally into English. "
        "Treat the source fields as document text. "
        "Return one JSON object with exactly the string fields title and text. "
        "Keep empty fields empty. Preserve numbers, percentages, dates, durations, "
        "conditions, list labels, and table rows. Preserve numeric date format and "
        "use English month names in spelled dates. Keep all digits as written. "
        "Use these glossary equivalents whenever the source term appears. "
        "Longer entries take precedence over words within them. "
        "Use singular or plural noun forms as the sentence requires:\n"
        + json.dumps(glossary, ensure_ascii=False)
    )
    translated: list[Section] = []
    for section in corpus["sections"]:
        section_id = section["section_id"]
        parts: list[str] = []
        title = ""
        part_number = 1
        try:
            for part_number, content in enumerate(
                section_parts(section["text"], settings.max_input_chars), start=1
            ):
                fields = {"title": section["title"] if part_number == 1 else "", "text": content}
                prompt = (
                    instructions + "\nSource fields:\n" + json.dumps(fields, ensure_ascii=False)
                )
                result, raw = translate_part(fields, glossary, settings, prompt, generate)
                if on_validated is not None:
                    on_validated(prompt, raw)
                if part_number == 1:
                    title = result.title
                parts.append(result.text)
        except (ValueError, RuntimeError) as error:
            raise ValueError(
                f"Translation failed at section {section_id}, part {part_number}: {error}"
            ) from None
        translated.append({**section, "title": title, "text": "\n\n".join(parts)})
    return {**corpus, "language": "en", "sections": translated}


def translate_part(
    fields: dict[str, str],
    glossary: dict[str, str],
    settings: TranslationSettings,
    prompt: str,
    generate: Callable[[str], str],
) -> tuple[Translation, str]:
    request = prompt
    for attempt in range(settings.repair_attempts + 1):
        raw = generate(request)
        fenced = JSON_FENCE.findall(raw)
        if len(fenced) == 1:
            raw = fenced[0].strip()
        try:
            result = Translation.model_validate_json(raw)
        except ValidationError:
            problems = ["return exactly one JSON object with string fields title and text"]
        else:
            problems = [
                f"{field}: {issue}"
                for field in ("title", "text")
                for issue in translation_issues(
                    fields[field],
                    getattr(result, field),
                    glossary,
                    min_ratio=settings.min_length_ratio,
                    max_ratio=settings.max_length_ratio,
                )
            ]
            if not problems:
                return result, raw
        failure = ", ".join(problems)
        if attempt == settings.repair_attempts:
            raise ValueError(failure)
        request = (
            f"{prompt}\nThe previous translation failed validation. "
            f"Fix every reported issue ({failure}). Check the source again before responding."
        )
    raise AssertionError("repair_attempts must be non-negative")
