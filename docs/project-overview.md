# Scholarship Eligibility Discovery Agent — Project Overview

## Primary Objective
Help students discover genuine, verified, and authorised scholarships, determine their eligibility transparently, and guide them through the application process.

## Core Design Principles
1. **Verified-Scholarship-Only Visibility:** Public and student portals display only scholarships whose provider is verified and whose listing has passed explicit administrative approval with supporting evidence.
2. **Independent Role Security:** Public registration strictly assigns the `STUDENT` role. Administrators authenticate through a separate `/admin/login` portal seeded via controlled backend configuration.
3. **Agentic AI Readiness:** Module 1 establishes the web foundation, SQLite/SQLAlchemy schema, RBAC security, and verification workflow, with dedicated placeholder packages (`agents/`, `rag/`, `eligibility/`, `document_processing/`, `recommendations/`, `notifications/`) ready for Modules 2–4.
