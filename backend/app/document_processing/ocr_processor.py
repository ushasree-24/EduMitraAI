import hashlib
import io
import json
import os
import re
import shutil
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import pypdf
import pytesseract
from PIL import Image

from app.config import get_settings
from app.core.constants import DocumentStatus, DocumentType
from app.core.sanitizer import sanitize_text
from app.models.student_profile import StudentProfile

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
ALLOWED_MIME_TYPES = {"application/pdf", "image/jpeg", "image/png"}

OCR_DISCLAIMER = (
    "OCR extraction assists profile review only and does not establish government-level "
    "document authenticity. Please review and confirm all extracted fields."
)

_PYMUPDF_UNSET = object()
_pymupdf_module: Any = _PYMUPDF_UNSET


def _import_pymupdf() -> Optional[Any]:
    """
    Lazily import PyMuPDF. Returns None when native DLLs (e.g., _extra.pyd) are
    blocked by Windows Application Control or missing, allowing pure-Python pypdf fallback.
    """
    global _pymupdf_module
    if _pymupdf_module is _PYMUPDF_UNSET:
        try:
            import pymupdf  # type: ignore

            _pymupdf_module = pymupdf
        except ImportError:
            _pymupdf_module = None
    return _pymupdf_module


def get_pdf_engine_name() -> str:
    return "PyMuPDF" if _import_pymupdf() is not None else "pypdf"


@dataclass
class OCRExtractionResult:
    detected_type: str
    status: str
    extracted_text: str
    extracted_fields: Dict[str, Any] = field(default_factory=dict)
    comparison: Dict[str, Any] = field(default_factory=dict)
    needs_confirmation: bool = True
    ocr_engine_note: str = ""
    is_encrypted_pdf: bool = False


def _resolve_tesseract_cmd() -> Optional[str]:
    settings = get_settings()
    if settings.TESSERACT_CMD and Path(settings.TESSERACT_CMD).exists():
        return settings.TESSERACT_CMD
    found = shutil.which("tesseract")
    if found:
        return found
    for candidate in (
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
    ):
        if Path(candidate).exists():
            return candidate
    return None


def validate_upload_file(filename: str, content_type: Optional[str], data: bytes) -> Tuple[str, str]:
    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    if not filename:
        raise ValueError("Filename is required.")
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError("Unsupported file type. Only PDF, JPG, and PNG files are allowed.")

    if len(data) == 0:
        raise ValueError("Uploaded file is empty.")
    if len(data) > max_bytes:
        raise ValueError(f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.")

    # Verify magic bytes to guard against spoofed extensions
    if ext == ".pdf":
        if not data.startswith(b"%PDF"):
            raise ValueError("Invalid PDF file header.")
        mime = "application/pdf"
    elif ext in {".jpg", ".jpeg"}:
        if not data.startswith(b"\xff\xd8\xff"):
            raise ValueError("Invalid JPEG image header.")
        mime = "image/jpeg"
    else:
        if not data.startswith(b"\x89PNG\r\n\x1a\n"):
            raise ValueError("Invalid PNG image header.")
        mime = "image/png"

    if content_type and content_type.lower() not in ALLOWED_MIME_TYPES and content_type.lower() != "application/octet-stream":
        raise ValueError("Unsupported MIME type for document upload.")

    return ext, mime


def save_private_upload(user_id: int, ext: str, data: bytes) -> Tuple[str, Path, str]:
    settings = get_settings()
    user_dir = Path(settings.UPLOAD_STORAGE_DIR) / f"student_{user_id}"
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    file_path = user_dir / stored_name
    file_path.write_bytes(data)
    file_hash = hashlib.sha256(data).hexdigest()
    return stored_name, file_path, file_hash


def delete_private_upload(user_id: int, stored_filename: str) -> None:
    settings = get_settings()
    safe_name = Path(stored_filename).name
    target = Path(settings.UPLOAD_STORAGE_DIR) / f"student_{user_id}" / safe_name
    if target.exists() and target.is_file():
        target.unlink()


def resolve_private_upload_path(user_id: int, stored_filename: str) -> Optional[Path]:
    settings = get_settings()
    safe_name = Path(stored_filename).name
    base_dir = (Path(settings.UPLOAD_STORAGE_DIR) / f"student_{user_id}").resolve()
    target = (base_dir / safe_name).resolve()
    try:
        target.relative_to(base_dir)
    except ValueError:
        return None
    if target.exists() and target.is_file():
        return target
    return None


def _extract_pdf_with_pymupdf(
    pymupdf_mod: Any,
    data: bytes,
    pdf_password: Optional[str],
    tesseract_cmd: Optional[str],
) -> Tuple[List[str], bool, Optional[Tuple[str, str, bool]]]:
    """Extract PDF page text using PyMuPDF, returning (text_parts, was_encrypted, early_return)."""
    text_parts: List[str] = []
    was_encrypted = False
    try:
        doc = pymupdf_mod.open(stream=data, filetype="pdf")
    except Exception as exc:
        return [], False, (
            "",
            f"PDF could not be read automatically ({type(exc).__name__}). Uploaded securely for manual review.",
            False,
        )

    with doc:
        if doc.needs_pass:
            was_encrypted = True
            if not pdf_password:
                return [], True, (
                    "",
                    "PDF is password-protected (e.g., e-Aadhaar). Uploaded for manual review; enter the password when opening Preview.",
                    True,
                )
            if not doc.authenticate(pdf_password):
                raise ValueError("Incorrect PDF password. Please verify the password and try again.")
        try:
            for page in doc:
                page_txt = page.get_text("text") or ""
                if page_txt.strip():
                    text_parts.append(page_txt)
                elif tesseract_cmd:
                    pix = page.get_pixmap(dpi=200)
                    img = Image.open(io.BytesIO(pix.tobytes("png")))
                    ocr_txt = pytesseract.image_to_string(img)
                    if ocr_txt.strip():
                        text_parts.append(ocr_txt)
        except Exception as exc:
            return [], was_encrypted, (
                "",
                f"PDF could not be read automatically ({type(exc).__name__}). Uploaded securely for manual review.",
                was_encrypted,
            )

    return text_parts, was_encrypted, None


def _extract_pdf_with_pypdf(
    data: bytes,
    pdf_password: Optional[str],
    tesseract_cmd: Optional[str],
) -> Tuple[List[str], bool, Optional[Tuple[str, str, bool]]]:
    """Pure-Python fallback PDF extractor using pypdf when PyMuPDF is unavailable."""
    text_parts: List[str] = []
    was_encrypted = False
    try:
        reader = pypdf.PdfReader(io.BytesIO(data))
    except Exception as exc:
        return [], False, (
            "",
            f"PDF could not be read automatically ({type(exc).__name__}). Uploaded securely for manual review.",
            False,
        )

    if reader.is_encrypted:
        was_encrypted = True
        if not pdf_password:
            return [], True, (
                "",
                "PDF is password-protected (e.g., e-Aadhaar). Uploaded for manual review; enter the password when opening Preview.",
                True,
            )
        try:
            decrypted = reader.decrypt(pdf_password)
        except Exception as exc:
            raise ValueError("Incorrect PDF password. Please verify the password and try again.") from exc
        if not decrypted:
            raise ValueError("Incorrect PDF password. Please verify the password and try again.")

    try:
        for page in reader.pages:
            page_txt = page.extract_text() or ""
            if page_txt.strip():
                text_parts.append(page_txt)
            elif tesseract_cmd:
                for img_file in getattr(page, "images", []):
                    img = Image.open(io.BytesIO(img_file.data))
                    ocr_txt = pytesseract.image_to_string(img)
                    if ocr_txt.strip():
                        text_parts.append(ocr_txt)
    except Exception as exc:
        return [], was_encrypted, (
            "",
            f"PDF could not be read automatically ({type(exc).__name__}). Uploaded securely for manual review.",
            was_encrypted,
        )

    return text_parts, was_encrypted, None


def extract_text_from_bytes(
    data: bytes,
    ext: str,
    pdf_password: Optional[str] = None,
) -> Tuple[str, str, bool]:
    """
    Extract text from PDF (PyMuPDF or pypdf fallback, then Tesseract fallback for scanned pages)
    or JPG/PNG (Tesseract OCR). Returns (text, engine_note, is_encrypted_pdf).
    Raises ValueError when a supplied pdf_password fails to verify an encrypted PDF.
    """
    tesseract_cmd = _resolve_tesseract_cmd()
    if tesseract_cmd:
        pytesseract.pytesseract.tesseract_cmd = tesseract_cmd

    if ext == ".pdf":
        pymupdf_mod = _import_pymupdf()
        engine_label = "PyMuPDF" if pymupdf_mod is not None else "pypdf"
        if pymupdf_mod is not None:
            text_parts, was_encrypted, early_return = _extract_pdf_with_pymupdf(
                pymupdf_mod, data, pdf_password, tesseract_cmd
            )
        else:
            text_parts, was_encrypted, early_return = _extract_pdf_with_pypdf(
                data, pdf_password, tesseract_cmd
            )

        if early_return is not None:
            return early_return

        combined = sanitize_text("\n".join(text_parts), max_length=15000)
        if combined:
            note = (
                f"Password verified & extracted via {engine_label} (document remains password-protected for preview)"
                if was_encrypted
                else f"Extracted via {engine_label}"
            )
            return combined, note, was_encrypted
        if was_encrypted:
            return (
                "",
                "Password verified for encrypted PDF (no selectable text; kept password-protected).",
                True,
            )
        if not tesseract_cmd:
            return "", "Scanned PDF detected, but Tesseract OCR binary is not configured on this host.", False
        return "", "No readable text found in PDF.", False

    # Image upload (.jpg, .jpeg, .png)
    if not tesseract_cmd:
        return (
            "",
            "Image uploaded securely, but Tesseract OCR binary is not installed/configured on this host (set TESSERACT_CMD). Marked for manual review.",
            False,
        )
    try:
        img = Image.open(io.BytesIO(data))
        raw = pytesseract.image_to_string(img)
        return sanitize_text(raw, max_length=15000), "Extracted via Tesseract OCR", False
    except Exception as exc:
        return "", f"OCR execution failed safely: {type(exc).__name__}", False


def is_pdf_file_encrypted(user_id: int, stored_filename: str) -> bool:
    file_path = resolve_private_upload_path(user_id, stored_filename)
    if file_path is None or file_path.suffix.lower() != ".pdf":
        return False
    pymupdf_mod = _import_pymupdf()
    try:
        if pymupdf_mod is not None:
            with pymupdf_mod.open(str(file_path)) as doc:
                return bool(doc.needs_pass)
        reader = pypdf.PdfReader(str(file_path))
        return bool(reader.is_encrypted)
    except Exception:
        return False


def decrypt_pdf_for_preview(file_path: Path, pdf_password: Optional[str] = None) -> Tuple[Optional[bytes], Optional[str]]:
    """
    Check if an on-disk PDF needs a password to preview.
    Returns (unlocked_bytes, error_reason). If not encrypted, returns (None, None).
    """
    if file_path.suffix.lower() != ".pdf":
        return None, None
    pymupdf_mod = _import_pymupdf()
    try:
        if pymupdf_mod is not None:
            with pymupdf_mod.open(str(file_path)) as doc:
                if not doc.needs_pass:
                    return None, None
                if not pdf_password:
                    return None, "This PDF is password-protected. Enter the PDF password below to preview it."
                if not doc.authenticate(pdf_password):
                    return None, "Incorrect PDF password. Please check and try again."
                return doc.tobytes(), None

        reader = pypdf.PdfReader(str(file_path))
        if not reader.is_encrypted:
            return None, None
        if not pdf_password:
            return None, "This PDF is password-protected. Enter the PDF password below to preview it."
        if not reader.decrypt(pdf_password):
            return None, "Incorrect PDF password. Please check and try again."
        writer = pypdf.PdfWriter()
        writer.append(reader)
        out = io.BytesIO()
        writer.write(out)
        return out.getvalue(), None
    except Exception:
        return None, None


def classify_document_type(text: str, provided_type: Optional[str] = None) -> str:
    if provided_type and provided_type.strip() in {dt.value for dt in DocumentType}:
        return provided_type.strip()
    lower = text.lower()
    if any(k in lower for k in ("cgpa", "sgpa", "marks", "semester", "grade card", "transcript", "memo")):
        return DocumentType.ACADEMIC_MARKS_MEMO.value
    if any(k in lower for k in ("annual income", "family income", "income certificate", "tehsildar", "rs.", "inr")):
        return DocumentType.INCOME_CERTIFICATE.value
    if any(k in lower for k in ("caste", "category", "obc", "sc", "st", "ews", "bc-")):
        return DocumentType.CATEGORY_CERTIFICATE.value
    if any(k in lower for k in ("bonafide", "enrolled student", "studying in")):
        return DocumentType.BONAFIDE_CERTIFICATE.value
    if any(k in lower for k in ("domicile", "residence certificate", "native of")):
        return DocumentType.DOMICILE_CERTIFICATE.value
    return provided_type or DocumentType.OTHER.value


def parse_necessary_fields(text: str, doc_type: str) -> Dict[str, Any]:
    """Extract only relevant scholarship-eligibility fields from document text."""
    fields: Dict[str, Any] = {}
    if not text:
        return fields

    cgpa_match = re.search(r"(?i)\b(?:cgpa|sgpa|gpa)\s*[:=\-]?\s*(\d{1,2}(?:\.\d{1,2})?)", text)
    if cgpa_match:
        val = float(cgpa_match.group(1))
        if 0.0 <= val <= 10.0:
            fields["cgpa"] = round(val, 2)

    pct_match = re.search(r"(?i)\b(?:percentage|marks|score)\s*[:=\-]?\s*(\d{2,3}(?:\.\d{1,2})?)\s*%", text)
    if pct_match:
        pct = float(pct_match.group(1))
        if 0.0 <= pct <= 100.0:
            fields["percentage"] = round(pct, 2)

    income_match = re.search(
        r"(?i)(?:annual\s+(?:family\s+)?income|total\s+income|income)\s*[:=\-]?\s*(?:rs\.?|inr|₹)?\s*([\d,]{4,10})",
        text,
    )
    if income_match:
        cleaned_num = income_match.group(1).replace(",", "")
        if cleaned_num.isdigit():
            fields["annual_family_income"] = float(cleaned_num)

    cat_match = re.search(r"(?i)\b(General|OBC|BC-[A-E]|SC|ST|EWS)\b", text)
    if cat_match:
        fields["category"] = cat_match.group(1).upper()

    state_match = re.search(
        r"(?i)\b(Telangana|Andhra Pradesh|Karnataka|Maharashtra|Tamil Nadu|Kerala|Delhi|Uttar Pradesh|Gujarat)\b",
        text,
    )
    if state_match:
        fields["state"] = state_match.group(1).title()

    year_match = re.search(r"(?i)\b(1st|2nd|3rd|4th|Final)\s*Year\b", text)
    if year_match:
        fields["academic_year"] = f"{year_match.group(1).title()} Year"

    return fields


def compare_with_profile(extracted: Dict[str, Any], profile: Optional[StudentProfile]) -> Dict[str, Any]:
    matches: List[Dict[str, Any]] = []
    mismatches: List[Dict[str, Any]] = []
    suggested_updates: Dict[str, Any] = {}

    if not extracted:
        return {"matches": matches, "mismatches": mismatches, "suggested_updates": suggested_updates}

    for key, ext_val in extracted.items():
        if key == "percentage":
            continue
        prof_val = getattr(profile, key, None) if profile else None
        if prof_val is None or str(prof_val).strip() == "":
            suggested_updates[key] = ext_val
        elif isinstance(ext_val, float) and isinstance(prof_val, (int, float)):
            if abs(float(prof_val) - ext_val) <= 0.15:
                matches.append({"field": key, "profile": prof_val, "extracted": ext_val})
            else:
                mismatches.append({"field": key, "profile": prof_val, "extracted": ext_val})
        else:
            if str(prof_val).strip().lower() == str(ext_val).strip().lower():
                matches.append({"field": key, "profile": prof_val, "extracted": ext_val})
            else:
                mismatches.append({"field": key, "profile": prof_val, "extracted": ext_val})

    return {
        "matches": matches,
        "mismatches": mismatches,
        "suggested_updates": suggested_updates,
    }


def process_document_bytes(
    data: bytes,
    ext: str,
    provided_type: Optional[str],
    profile: Optional[StudentProfile],
    pdf_password: Optional[str] = None,
) -> OCRExtractionResult:
    extracted_text, engine_note, is_encrypted_pdf = extract_text_from_bytes(
        data, ext, pdf_password=pdf_password
    )
    doc_type = classify_document_type(extracted_text, provided_type=provided_type)
    extracted_fields = parse_necessary_fields(extracted_text, doc_type)
    comparison = compare_with_profile(extracted_fields, profile)

    if not extracted_text:
        status = DocumentStatus.NEEDS_REVIEW.value
        needs_confirmation = True
    elif comparison["mismatches"] or comparison["suggested_updates"]:
        status = DocumentStatus.NEEDS_REVIEW.value
        needs_confirmation = True
    else:
        status = DocumentStatus.EXTRACTION_COMPLETED.value
        needs_confirmation = False

    return OCRExtractionResult(
        detected_type=doc_type,
        status=status,
        extracted_text=extracted_text,
        extracted_fields=extracted_fields,
        comparison=comparison,
        needs_confirmation=needs_confirmation,
        ocr_engine_note=engine_note,
        is_encrypted_pdf=is_encrypted_pdf,
    )
