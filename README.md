# Scholarship Eligibility Discovery Agent (Module 1 + Module 2)

An intelligent, multi-agent, verified-scholarship platform helping students discover genuine scholarships, evaluate deterministic rule-based eligibility, query official guidelines via RAG, process documents via OCR, and track applications with deadline alerts.

## Tech Stack
- **Frontend:** React 18 (Vite), Tailwind CSS, React Router DOM, Axios, Lucide React, Vitest + React Testing Library
- **Backend:** Python 3.12+/3.14, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, PyJWT, bcrypt
- **Multi-Agent & AI:** LangGraph, LangChain, Gemini API (`langchain-google-genai`), ChromaDB, Tavily Search API
- **Document Processing:** PyMuPDF (`pymupdf`) + Tesseract OCR (`pytesseract`) + Pillow
- **Database:** SQLite (`scholarship_agent.db`) — structured for clean migration to PostgreSQL via `DATABASE_URL`

## Folder Structure
- `frontend/` — Public portal, Student Portal (Overview, Profile, AI Assistant, Discover, Eligible, Recommended, Documents, Saved, Application Tracker, Notifications, Settings), and Admin Verification Console
- `backend/app/agents/` — 10 independent specialized LangGraph agents (`orchestration_agent.py`, `requirement_gathering_agent.py`, `student_profile_agent.py`, `scholarship_search_agent.py`, `scholarship_processing_agent.py`, `eligibility_agent.py`, `rag_agent.py`, `document_agent.py`, `recommendation_agent.py`, `application_agent.py`)
- `backend/app/eligibility/`, `rag/`, `document_processing/`, `recommendations/`, `notifications/` — Core deterministic engines, ChromaDB vector store, OCR pipeline, and deadline service
- `backend/alembic/` — Database migrations
- `backend/tests/` & `frontend/src/test/` — Pytest and Vitest suites
- `docs/` — Architecture, database design, and API documentation

## Environment Variables (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:
- `JWT_SECRET_KEY`: Random secret for JWT signing
- `GEMINI_API_KEY` & `GEMINI_MODEL` (optional): Enables live Gemini LLM explanations & synthesis (`gemini-2.5-flash` default). When unset, deterministic rule-based and grounded RAG responses remain active.
- `TAVILY_API_KEY` (optional): Enables live web search over official scholarship portals. When unset, the search agent uses the local verified repository and explicitly notifies the user.
- `TESSERACT_CMD` (optional): Path to `tesseract.exe` if not on system PATH (required for image JPG/PNG OCR; digital PDFs extract directly via PyMuPDF).

## Local Installation & Execution

### 1. Backend (`http://127.0.0.1:8000`)
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe scripts\seed_admin.py --with-demo-data
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```
- API Health: `http://127.0.0.1:8000/api/health`
- Swagger API Docs: `http://127.0.0.1:8000/docs`

### 2. Frontend (`http://localhost:5173`)
```powershell
cd frontend
npm install
npm run dev
```
- Frontend URL: `http://localhost:5173`

## Running Tests
```powershell
# Backend (Pytest)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend (Vitest + Production Build)
cd frontend
npm test
npm run build
```

## Deployment Instructions
1. Set `APP_ENV=production`, `DEBUG=false`, a strong `JWT_SECRET_KEY`, and a PostgreSQL `DATABASE_URL` in environment variables.
2. Restrict `CORS_ORIGINS` to your production frontend origin(s).
3. Run `alembic upgrade head` and `python scripts/seed_admin.py` (without `--with-demo-data` in production).
4. Serve the FastAPI backend behind Gunicorn/Uvicorn workers over HTTPS (`uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4`) and serve `frontend/dist/` via Nginx/CDN proxying `/api/*` to the backend.
5. Mount persistent volumes for `CHROMA_PERSIST_DIR` and `UPLOAD_STORAGE_DIR`, ensuring upload directories are never exposed as static web paths.
