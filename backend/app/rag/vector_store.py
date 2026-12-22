import hashlib
import math
import os
import re
import sys
import types
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import get_settings
from app.core.sanitizer import sanitize_text, sanitize_untrusted_content
from app.models.scholarship import Scholarship


def _import_chromadb():
    """
    Import chromadb safely. On Windows environments where Application Control blocks
    cygrpc for optional OTLP gRPC telemetry, stub only the optional trace exporter.
    """
    os.environ.setdefault("ANONYMIZED_TELEMETRY", "FALSE")
    try:
        import chromadb  # type: ignore

        return chromadb
    except ImportError as exc:
        if "cygrpc" in str(exc) or "Application Control" in str(exc):
            mod_name = "opentelemetry.exporter.otlp.proto.grpc.trace_exporter"
            if mod_name not in sys.modules:
                stub = types.ModuleType(mod_name)
                stub.OTLPSpanExporter = object  # type: ignore[attr-defined]
                sys.modules[mod_name] = stub
            import chromadb  # type: ignore

            return chromadb
        raise


def _deterministic_embedding(text: str, dim: int = 256) -> List[float]:
    """
    Deterministic normalized word + character-trigram hash embedding for offline / fallback RAG.
    Produces consistent semantic overlap vectors without requiring external model downloads.
    """
    vec = [0.0] * dim
    cleaned = re.sub(r"[^a-z0-9\s]", " ", text.lower())
    tokens = cleaned.split()
    for tok in tokens:
        h = int(hashlib.sha256(tok.encode("utf-8")).hexdigest(), 16)
        idx = h % dim
        sign = 1.0 if ((h >> 8) & 1) == 0 else -1.0
        vec[idx] += sign * 1.5
        if len(tok) >= 3:
            for i in range(len(tok) - 2):
                tri = tok[i : i + 3]
                th = int(hashlib.md5(tri.encode("utf-8")).hexdigest(), 16)
                vec[th % dim] += 0.5
    norm = math.sqrt(sum(v * v for v in vec)) or 1.0
    return [round(v / norm, 6) for v in vec]


def _chunk_text(text: str, chunk_size: int = 600, overlap: int = 100) -> List[str]:
    cleaned = sanitize_text(text, max_length=20000)
    if not cleaned:
        return []
    if len(cleaned) <= chunk_size:
        return [cleaned]
    chunks: List[str] = []
    start = 0
    while start < len(cleaned):
        end = min(len(cleaned), start + chunk_size)
        if end < len(cleaned):
            split_at = cleaned.rfind(". ", start, end)
            if split_at > start + chunk_size // 2:
                end = split_at + 1
        chunks.append(cleaned[start:end].strip())
        if end >= len(cleaned):
            break
        start = max(start + 1, end - overlap)
    return [c for c in chunks if c]


@dataclass
class RetrievedChunk:
    chunk_id: str
    content: str
    scholarship_id: Optional[int]
    scholarship_name: str
    provider_name: str
    source_url: Optional[str]
    last_verified_at: Optional[str]
    verification_status: str
    distance: float


class ScholarshipVectorStore:
    COLLECTION_NAME = "scholarship_guidelines"

    def __init__(self, persist_dir: Optional[str] = None, ephemeral: bool = False):
        settings = get_settings()
        self.settings = settings
        self.chromadb = _import_chromadb()
        if ephemeral:
            self.client = self.chromadb.EphemeralClient()
        else:
            target_dir = Path(persist_dir or settings.CHROMA_PERSIST_DIR)
            target_dir.mkdir(parents=True, exist_ok=True)
            self.client = self.chromadb.PersistentClient(path=str(target_dir))
        self.collection = self.client.get_or_create_collection(
            name=self.COLLECTION_NAME,
            metadata={"hnsw:space": "cosine"},
        )
        self._gemini_embedder = None

    def _embed_texts(self, texts: List[str]) -> List[List[float]]:
        if self.settings.gemini_configured:
            try:
                if self._gemini_embedder is None:
                    from langchain_google_genai import GoogleGenerativeAIEmbeddings

                    self._gemini_embedder = GoogleGenerativeAIEmbeddings(
                        model=self.settings.GEMINI_EMBEDDING_MODEL,
                        google_api_key=self.settings.GEMINI_API_KEY,
                    )
                return self._gemini_embedder.embed_documents(texts)
            except Exception:
                pass
        return [_deterministic_embedding(t) for t in texts]

    def _embed_query(self, query: str) -> List[float]:
        if self.settings.gemini_configured:
            try:
                if self._gemini_embedder is None:
                    from langchain_google_genai import GoogleGenerativeAIEmbeddings

                    self._gemini_embedder = GoogleGenerativeAIEmbeddings(
                        model=self.settings.GEMINI_EMBEDDING_MODEL,
                        google_api_key=self.settings.GEMINI_API_KEY,
                    )
                return self._gemini_embedder.embed_query(query)
            except Exception:
                pass
        return _deterministic_embedding(query)

    def index_scholarship(self, scholarship: Scholarship, extra_guideline_text: str = "") -> int:
        provider_name = scholarship.provider.provider_name if scholarship.provider else "Unknown Provider"
        source_url = scholarship.official_source_url or scholarship.source_url or ""
        last_verified = (
            scholarship.last_verified_at.isoformat() if scholarship.last_verified_at else ""
        )

        full_text = (
            f"Scholarship Name: {scholarship.scholarship_name}. "
            f"Provider: {provider_name}. "
            f"Education Level: {scholarship.education_level}. "
            f"Course: {scholarship.course or 'Any'}. "
            f"Category: {scholarship.scholarship_category or 'General'}. "
            f"Geographic Scope: {scholarship.geographic_restrictions or 'All India'}. "
            f"Benefits: {scholarship.benefits or ''}. "
            f"Amount: {scholarship.scholarship_amount or 'Varies'}. "
            f"Description: {scholarship.description}. "
            f"Eligibility Criteria: {scholarship.eligibility_summary}. "
            f"Required Documents: {scholarship.required_documents_json or 'Standard academic and identity documents'}. "
            f"Application Deadline: {scholarship.application_deadline.isoformat() if scholarship.application_deadline else 'Not specified'}. "
            f"Official Portal: {source_url}. "
            f"{extra_guideline_text}"
        )

        chunks = _chunk_text(full_text)
        if not chunks:
            return 0

        ids = [f"sch_{scholarship.id}_chunk_{idx}" for idx in range(len(chunks))]
        metadatas = [
            {
                "scholarship_id": int(scholarship.id),
                "scholarship_name": scholarship.scholarship_name[:200],
                "provider_name": provider_name[:200],
                "source_url": source_url[:450],
                "last_verified_at": last_verified,
                "verification_status": scholarship.verification_status,
                "chunk_index": idx,
            }
            for idx in range(len(chunks))
        ]
        embeddings = self._embed_texts(chunks)
        self.collection.upsert(ids=ids, documents=chunks, metadatas=metadatas, embeddings=embeddings)
        return len(chunks)

    def index_document_text(
        self,
        source_id: str,
        title: str,
        raw_text: str,
        source_url: Optional[str] = None,
        scholarship_id: Optional[int] = None,
        verification_status: str = "VERIFIED",
    ) -> int:
        chunks = _chunk_text(raw_text)
        if not chunks:
            return 0
        ids = [f"{source_id}_chunk_{idx}" for idx in range(len(chunks))]
        metadatas = [
            {
                "scholarship_id": int(scholarship_id) if scholarship_id is not None else -1,
                "scholarship_name": title[:200],
                "provider_name": "Official Guideline Document",
                "source_url": (source_url or "")[:450],
                "last_verified_at": "",
                "verification_status": verification_status,
                "chunk_index": idx,
            }
            for idx in range(len(chunks))
        ]
        embeddings = self._embed_texts(chunks)
        self.collection.upsert(ids=ids, documents=chunks, metadatas=metadatas, embeddings=embeddings)
        return len(chunks)

    def index_many_scholarships(self, scholarships: List[Scholarship]) -> int:
        total = 0
        for s in scholarships:
            total += self.index_scholarship(s)
        return total

    def query(
        self,
        query_text: str,
        scholarship_id: Optional[int] = None,
        top_k: int = 4,
    ) -> List[RetrievedChunk]:
        if self.collection.count() == 0:
            return []

        q_vec = self._embed_query(sanitize_text(query_text, max_length=500))
        where_filter: Optional[Dict[str, Any]] = None
        if scholarship_id is not None:
            where_filter = {"scholarship_id": int(scholarship_id)}

        n_results = min(top_k, max(1, self.collection.count()))
        res = self.collection.query(
            query_embeddings=[q_vec],
            n_results=n_results,
            where=where_filter,
        )

        docs = (res.get("documents") or [[]])[0]
        metas = (res.get("metadatas") or [[]])[0]
        ids = (res.get("ids") or [[]])[0]
        dists = (res.get("distances") or [[]])[0]

        results: List[RetrievedChunk] = []
        for idx, doc in enumerate(docs):
            meta = metas[idx] if idx < len(metas) and metas[idx] else {}
            sid = meta.get("scholarship_id")
            results.append(
                RetrievedChunk(
                    chunk_id=ids[idx] if idx < len(ids) else f"chunk_{idx}",
                    content=sanitize_untrusted_content(doc, source_label=meta.get("scholarship_name", "guideline")),
                    scholarship_id=int(sid) if isinstance(sid, int) and sid >= 0 else None,
                    scholarship_name=str(meta.get("scholarship_name") or "Scholarship Guideline"),
                    provider_name=str(meta.get("provider_name") or "Verified Provider"),
                    source_url=meta.get("source_url") or None,
                    last_verified_at=meta.get("last_verified_at") or None,
                    verification_status=str(meta.get("verification_status") or "UNKNOWN"),
                    distance=float(dists[idx]) if idx < len(dists) else 1.0,
                )
            )
        return results
