import hashlib
import time
from datetime import date, datetime
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session

from app.agents.state import AgentGraphState, EventCallback, record_agent_event
from app.config import get_settings
from app.core.sanitizer import sanitize_text, sanitize_untrusted_content
from app.core.security import utc_now
from app.repositories.scholarship_repo import ScholarshipRepository
from app.schemas.scholarship import ScholarshipResponse

OFFICIAL_PORTAL_DOMAINS = [
    "scholarships.gov.in",
    "telanganaepass.cgg.gov.in",
    "aicte-india.org",
    "ugc.gov.in",
    "buddy4study.com",
    "education.gov.in",
]


class ScholarshipSearchAgent:
    """
    Agent 4: Searches the verified local SQLite database and optionally performs real-time
    Tavily web search over official scholarship portals without fabricating records.
    """

    NAME = "ScholarshipSearchAgent"

    def __init__(self, db: Session):
        self.db = db
        self.repo = ScholarshipRepository(db)
        self.settings = get_settings()

    def search_local_verified(
        self,
        q: Optional[str] = None,
        education_level: Optional[str] = None,
        course: Optional[str] = None,
        scholarship_category: Optional[str] = None,
        scholarship_type: Optional[str] = None,
        state_filter: Optional[str] = None,
        deadline_before: Optional[date] = None,
        include_unverified: bool = False,
    ) -> List[Dict[str, Any]]:
        records = self.repo.list_verified(
            q=q,
            education_level=education_level,
            course=course,
            scholarship_category=scholarship_category,
            deadline_before=deadline_before,
        )

        # Only broaden if query/filter had no explicit topic mismatch but course/category formatting varied
        if not records and not q and (education_level or course or scholarship_category):
            records = self.repo.list_verified(deadline_before=deadline_before)

        today = date.today()
        seen_keys = set()
        results: List[Dict[str, Any]] = []

        for s in records:
            if scholarship_type and s.scholarship_type:
                if scholarship_type.lower() not in s.scholarship_type.lower():
                    continue
            if state_filter and s.geographic_restrictions:
                geo = s.geographic_restrictions.lower()
                if geo not in {"all india", "pan india", "national", "any"} and state_filter.lower() not in geo:
                    continue

            dedup_key = (s.scholarship_name.strip().lower(), (s.official_source_url or "").strip().lower())
            if dedup_key in seen_keys:
                continue
            seen_keys.add(dedup_key)

            is_expired = bool(s.is_expired or (s.application_deadline is not None and s.application_deadline < today))
            item = ScholarshipResponse.model_validate(s).model_dump(mode="json")
            item["is_expired"] = is_expired
            item["retrieved_at"] = utc_now().isoformat()
            results.append(item)

        if include_unverified:
            for s in self.repo.list_all_admin():
                if s.admin_approved:
                    continue
                dedup_key = (s.scholarship_name.strip().lower(), (s.official_source_url or "").strip().lower())
                if dedup_key in seen_keys:
                    continue
                seen_keys.add(dedup_key)
                item = ScholarshipResponse.model_validate(s).model_dump(mode="json")
                item["is_expired"] = bool(s.is_expired or (s.application_deadline is not None and s.application_deadline < today))
                item["retrieved_at"] = utc_now().isoformat()
                results.append(item)

        return results

    def search_tavily_web(
        self,
        query: str,
        max_results: int = 5,
    ) -> Dict[str, Any]:
        """Perform live web search via Tavily API when TAVILY_API_KEY is configured."""
        if not self.settings.tavily_configured:
            return {
                "results": [],
                "status": "unavailable",
                "message": "Tavily live web search skipped: TAVILY_API_KEY is not configured in backend/.env. Using verified local scholarship database.",
            }

        try:
            from tavily import TavilyClient

            client = TavilyClient(api_key=self.settings.TAVILY_API_KEY)
            clean_query = sanitize_text(query, max_length=250)
            search_prompt = f"{clean_query} official scholarship eligibility deadline application portal"
            response = client.search(
                query=search_prompt,
                search_depth="advanced",
                max_results=max_results,
                include_domains=OFFICIAL_PORTAL_DOMAINS,
            )
            raw_items = response.get("results") or []
            retrieved_at = utc_now().isoformat()
            normalized_raw: List[Dict[str, Any]] = []
            seen_urls = set()

            for r in raw_items:
                url = (r.get("url") or "").strip()
                if not url or url in seen_urls:
                    continue
                seen_urls.add(url)
                title = sanitize_text(r.get("title") or "Discovered Scholarship Notice", max_length=240)
                content = sanitize_untrusted_content(r.get("content") or "", source_label=url, max_length=2000)
                normalized_raw.append(
                    {
                        "title": title,
                        "url": url,
                        "content": content,
                        "raw_excerpt": sanitize_text(r.get("content") or "", max_length=1500),
                        "retrieved_at": retrieved_at,
                        "content_hash": hashlib.sha256(f"{title}|{url}".encode("utf-8")).hexdigest(),
                        "verified": False,
                    }
                )
            return {
                "results": normalized_raw,
                "status": "ok",
                "message": f"Retrieved {len(normalized_raw)} live portal candidate(s) from Tavily.",
            }
        except Exception as exc:
            return {
                "results": [],
                "status": "error",
                "message": f"Tavily web search encountered an error ({type(exc).__name__}); falling back to verified local records.",
            }

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Searching scholarship sources",
            "running",
            event_cb=event_cb,
        )

        try:
            filters = state.get("search_filters") or {}
            deadline_before_val = filters.get("deadline_before")
            parsed_deadline = date.fromisoformat(deadline_before_val) if deadline_before_val else None

            query = state.get("sanitized_query") or state.get("query") or ""
            q_lower = query.lower()
            # Use specific keyword if user named a scholarship, subject, or field
            keyword = None
            known_keywords = (
                "telangana",
                "epass",
                "pragati",
                "aicte",
                "central sector",
                "ugc",
                "post-matric",
                "post matric",
                "reserved",
                "stem",
                "merit",
                "research",
                "postgraduate",
                "engineering",
                "diploma",
                "mbbs",
                "medical",
                "dental",
                "nursing",
                "pharmacy",
                "law",
                "commerce",
                "arts",
                "phd",
                "abroad",
                "mitacs",
                "inspire",
                "pmrf",
                "nsp",
            )
            for kw in known_keywords:
                if kw in q_lower:
                    keyword = kw
                    break

            local_results = self.search_local_verified(
                q=keyword,
                education_level=filters.get("education_level"),
                course=filters.get("course"),
                scholarship_category=filters.get("scholarship_category"),
                scholarship_type=filters.get("scholarship_type"),
                state_filter=filters.get("state"),
                deadline_before=parsed_deadline,
            )

            # Filter out expired items unless explicitly queried
            active_local = [r for r in local_results if not r.get("is_expired")]
            state["candidate_scholarships"] = active_local or local_results

            web_results: List[Dict[str, Any]] = []
            if self.settings.tavily_configured and (
                state.get("include_web_search") or (len(active_local) == 0 and state.get("intent") == "discover")
            ):
                tavily_res = self.search_tavily_web(query)
                web_results = tavily_res["results"]
                if tavily_res["status"] != "ok":
                    blocked = list(state.get("blocked_capabilities") or [])
                    blocked.append(tavily_res["message"])
                    state["blocked_capabilities"] = blocked
            elif state.get("include_web_search") and not self.settings.tavily_configured:
                blocked = list(state.get("blocked_capabilities") or [])
                blocked.append(
                    "Live web search is optional and not yet enabled (TAVILY_API_KEY not set); answered from verified local scholarships."
                )
                state["blocked_capabilities"] = blocked
            state["raw_web_results"] = web_results

            duration_ms = int((time.perf_counter() - started) * 1000)
            record_agent_event(
                state,
                self.NAME,
                "Searching scholarship sources",
                "completed",
                summary=f"Found {len(state['candidate_scholarships'])} local verified and {len(web_results)} live web result(s).",
                duration_ms=duration_ms,
                event_cb=event_cb,
            )
        except Exception as exc:
            duration_ms = int((time.perf_counter() - started) * 1000)
            errors = list(state.get("errors") or [])
            errors.append(f"{self.NAME}: {exc}")
            state["errors"] = errors
            record_agent_event(
                state,
                self.NAME,
                "Searching scholarship sources",
                "failed",
                duration_ms=duration_ms,
                error_message=str(exc),
                event_cb=event_cb,
            )
        return state
