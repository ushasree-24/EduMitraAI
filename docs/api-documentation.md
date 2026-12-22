# API Documentation (Module 1 + Module 2)

Interactive Swagger docs are available at `http://127.0.0.1:8000/docs`.

## Health & Auth
- `GET /api/health` — Service status plus Gemini & Tavily configuration flags
- `POST /api/auth/register` — Student registration
- `POST /api/auth/login` — Student JWT login
- `POST /api/auth/admin/login` — Admin JWT login
- `GET /api/auth/me` — Current authenticated user

## Student Dashboard & Profile (JWT: STUDENT)
- `GET /api/dashboard` (and `GET /api/student/dashboard`) — Enriched overview stats, eligibility breakdown, deadlines, recommendations, and activity
- `GET /api/profile` (and `GET /api/student/profile`) — Student profile
- `PATCH /api/profile` (and `PUT`/`PATCH /api/student/profile`) — Update profile & recalculate completion

## Multi-Agent Assistant & Chat (JWT: STUDENT)
- `POST /api/agents/chat` — Executes LangGraph `OrchestrationAgent`; supports `stream: true` (SSE `event: step`, `event: result`, `event: done`) or standard JSON
- `POST /api/agents/profile-confirm` — Saves proposed profile fields after explicit student confirmation
- `GET /api/chat/history` — Returns student's chat sessions and message history

## Scholarships, Search, Eligibility & Recommendations
- `GET /api/scholarships` — List verified scholarships (filters: `q`, `education_level`, `course`, `scholarship_category`, `provider_type`, `scholarship_type`, `location`, `deadline_before`, `deadline_window`)
- `GET /api/scholarships/{id}` — Verified scholarship details
- `POST /api/scholarships/search` (STUDENT) — Searches local DB + optional Tavily live web search, runs processing & eligibility
- `POST /api/scholarships/save`, `GET /api/scholarships/saved`, `DELETE /api/scholarships/saved/{id}` (STUDENT)
- `POST /api/eligibility/check` (STUDENT) — Deterministic rule-based eligibility evaluation
- `GET /api/recommendations` (STUDENT) — Transparently scored scholarship recommendations

## Documents, Checklists, Applications & Notifications (JWT: STUDENT)
- `POST /api/documents/upload` — Upload PDF/JPG/PNG (`<= 5 MB`), run PyMuPDF/Tesseract OCR, compare with profile
- `GET /api/documents` — List student's uploaded documents
- `POST /api/documents/{id}/confirm` — Confirm extracted fields (optionally sync to profile)
- `DELETE /api/documents/{id}` — Permanently delete document record and private file
- `GET /api/documents/checklist/{scholarship_id}` — Scholarship-specific document readiness checklist
- `POST /api/applications`, `PATCH /api/applications/{id}`, `GET /api/applications` — Application tracker
- `GET /api/notifications`, `PATCH /api/notifications/{id}/read`, `POST /api/notifications/refresh` — Deadline alerts

## Admin Verification & Audit (JWT: ADMIN)
- `/api/admin/dashboard`, `/api/admin/students`, `/api/admin/providers`, `/api/admin/scholarships`, `/api/admin/audit-logs`
