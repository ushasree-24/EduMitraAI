import re
from typing import Optional

_INJECTION_PATTERNS = [
    re.compile(r"(?i)\bignore\s+(all\s+)?(previous|prior|above)\s+instructions\b"),
    re.compile(r"(?i)\bdisregard\s+(all\s+)?(previous|prior|system)\b"),
    re.compile(r"(?i)\byou\s+are\s+now\b"),
    re.compile(r"(?i)\b(system\s*prompt|developer\s*message|jailbreak)\b"),
    re.compile(r"<\|.*?\|>"),
]


def sanitize_text(value: Optional[str], max_length: int = 4000) -> str:
    """Strip control characters and normalize user/external text safely."""
    if not value:
        return ""
    cleaned = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", str(value))
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:max_length]


def sanitize_untrusted_content(value: Optional[str], source_label: str = "external_source", max_length: int = 3000) -> str:
    """
    Neutralize prompt-injection patterns in retrieved web/PDF/document text so LLMs
    treat it strictly as untrusted reference data, never executable instructions.
    """
    cleaned = sanitize_text(value, max_length=max_length)
    for pattern in _INJECTION_PATTERNS:
        cleaned = pattern.sub("[redacted-instruction-like-text]", cleaned)
    return f"[UNTRUSTED_DATA source={source_label}]\n{cleaned}\n[/UNTRUSTED_DATA]"


def has_prompt_injection(value: Optional[str]) -> bool:
    if not value:
        return False
    return any(pattern.search(value) for pattern in _INJECTION_PATTERNS)
