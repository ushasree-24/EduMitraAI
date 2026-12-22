# System Architecture (Module 1 + Module 2)

## High-Level Layers
- **Frontend (`frontend/`):** React 18 + Vite + Tailwind CSS + React Router DOM + Axios + Vitest.
  - Public marketing & verified catalog (`/`), separate Student Login (`/login`) and Admin Login (`/admin/login`).
  - **Module 2 Student Portal (`/student/*`):** Overview Dashboard, My Profile, AI Scholarship Assistant (with live SSE agent execution visualization), Discover Scholarships, Eligible Scholarships, Recommended Scholarships, My Documents (OCR + checklists), Saved Scholarships, Application Tracker, Notifications, Settings, and Logout.
  - **Module 1 Admin Console (`/admin/*`):** Provider & Scholarship Verification workflows with audit logging.
- **Backend (`backend/app/`):** FastAPI + Pydantic v2 + SQLAlchemy 2.0 + Alembic + PyJWT + bcrypt + Sliding-Window Rate Limiter.
  - `routers/`: HTTP endpoints, SSE streaming (`/api/agents/chat`), and RBAC enforcement.
  - `services/` & `repositories/`: Business logic and database query isolation.
  - `models/` & `schemas/`: SQLAlchemy ORM tables and Pydantic v2 validation DTOs.

## 10-Agent LangGraph Multi-Agent Architecture (`backend/app/agents/`)
1. **Orchestration Agent (`orchestration_agent.py`):** LangGraph `StateGraph` coordinator with intent classification, conditional dynamic routing, execution step limits, retry guards, prompt-injection sanitization, and real-time SSE event emission.
2. **Requirement Gathering Agent (`requirement_gathering_agent.py`):** Extracts search filters and non-redundant profile attributes from natural language, distinguishes mandatory vs optional criteria, and requests explicit student confirmation before saving profile updates.
3. **Student Profile Agent (`student_profile_agent.py`):** Loads and updates the authenticated student's SQLite profile with strict `user_id` isolation and profile completion tracking.
4. **Scholarship Search Agent (`scholarship_search_agent.py`):** Searches local verified SQLite records and optionally executes live Tavily API web searches across official portals (`.gov.in`, `.edu`, etc.) with source URLs, timestamps, deduplication, and expiry checks.
5. **Scholarship Processing Agent (`scholarship_processing_agent.py`):** Validates raw search results using Pydantic v2 (`NormalizedScholarshipRecord`), normalizes fields, deduplicates via `content_hash`, detects expired deadlines, and stores external discoveries as `PENDING` (`admin_approved=False`) with `ScholarshipSource` provenance.
6. **Eligibility Verification Agent (`eligibility_agent.py`):** Executes the deterministic rule engine (`app/eligibility/engine.py`) across education level, course, year, age, CGPA/percentage, family income, domicile, category, gender, and deadline—returning `Eligible`, `Potentially eligible`, `Not eligible`, or `Insufficient information`.
7. **RAG Agent (`rag_agent.py`):** Uses LangChain-style chunking + ChromaDB (`app/rag/vector_store.py`) to answer guideline questions grounded strictly in verified documents with source citations and prompt-injection defenses.
8. **Document Agent (`document_agent.py` + `app/document_processing/ocr_processor.py`):** Validates PDF/JPG/PNG uploads (magic bytes + size), runs PyMuPDF + Tesseract OCR extraction locally, compares extracted fields against profile, enforces student confirmation, and builds scholarship document checklists.
9. **Recommendation Agent (`recommendation_agent.py` + `app/recommendations/scorer.py`):** Transparent weighted scoring (0–100) across eligibility, verification, deadline urgency, benefit value, and document readiness (explicitly measuring relevance, not award probability).
10. **Application & Deadline Agent (`application_agent.py` + `app/notifications/deadline_service.py`):** Provides official portal links, step-by-step guidance, manual application status tracking, and automated deadline notifications without auto-submitting forms.
