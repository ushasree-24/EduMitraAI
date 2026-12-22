# Database Design (Module 1 + Module 2)

Uses **SQLite** (`sqlite:///./scholarship_agent.db`) via SQLAlchemy 2.0 ORM with `PRAGMA foreign_keys=ON` and **Alembic** migrations (`backend/alembic/`), structured for seamless PostgreSQL migration via `DATABASE_URL`.

## Tables Implemented
1. `users` — Student & Admin accounts (`id`, `full_name`, `email`, `phone`, `password_hash`, `role`, `is_active`, `created_at`)
2. `student_profiles` — Academic, income, domicile, category, gender, preferences, external AI consent, `profile_completion`
3. `providers` — Verified & pending scholarship providers
4. `scholarships` — Verified and discovered scholarships with `benefits`, `scholarship_type`, `application_start_date`, `application_deadline`, `required_documents_json`, `geographic_restrictions`, `source_url`, `last_verified_at`, `is_expired`, `content_hash`, `verification_label`, `verification_status`, `admin_approved`
5. `scholarship_criteria` — Structured rule-engine criteria (`education_levels_json`, `courses_json`, `academic_years_json`, `min_age`, `max_age`, `min_cgpa`, `min_percentage`, `max_family_income`, `allowed_states_json`, `allowed_categories_json`, `gender_restriction`, `mandatory_conditions_json`)
6. `scholarship_sources` — Source URLs, retrieval timestamps, verification timestamps, raw excerpts, and `content_hash`
7. `eligibility_results` — Per-student rule-based status (`Eligible`, `Potentially eligible`, `Not eligible`, `Insufficient information`), `match_score`, `matched_rules_json`, `failed_rules_json`, `missing_fields_json`, `explanation`
8. `recommendations` — Per-student transparent relevance scores (`relevance_score`, `deadline_score`, `benefit_score`, `document_readiness_score`, `reasons_json`, `explanation`)
9. `saved_scholarships` — Student-bookmarked scholarships (`user_id`, `scholarship_id`, `notes`, `saved_at`)
10. `student_documents` — Private uploaded documents metadata, OCR status (`Uploaded`, `Missing`, `Processing`, `Needs review`, `Extraction completed`), extracted fields, profile comparison, confirmation state, and OCR disclaimer
11. `document_checklists` — Per-student per-scholarship document readiness checklists
12. `applications` — Manual application tracker (`Not started`, `Preparing documents`, `Ready to apply`, `Applied`, `Under review`, `Approved`, `Rejected`), step-by-step guidance, checklist progress, notes
13. `notifications` — In-app deadline reminders and status alerts
14. `chat_sessions` & `chat_messages` — Persistent multi-turn AI conversation history
15. `agent_execution_logs` — Per-node execution trace (`trace_id`, `agent_name`, `step_label`, `status`, `duration_ms`, `summary`, `error_message`)
16. `provider_verifications`, `scholarship_verifications`, `contact_messages`, `audit_logs` — Module 1 verification evidence & auditing
