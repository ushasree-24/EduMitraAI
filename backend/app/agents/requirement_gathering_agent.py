import re
import time
from datetime import date, timedelta
from typing import Any, Dict, List, Optional

from app.agents.state import AgentGraphState, EventCallback, record_agent_event

_INDIAN_STATES = [
    "Telangana",
    "Andhra Pradesh",
    "Karnataka",
    "Tamil Nadu",
    "Maharashtra",
    "Kerala",
    "Delhi",
    "Gujarat",
    "Uttar Pradesh",
    "Rajasthan",
    "West Bengal",
    "Bihar",
    "Odisha",
]

_FIELD_PROMPTS = {
    "education_level": "What is your current education level (e.g., Undergraduate, Postgraduate, Diploma, PhD)?",
    "course": "Which course or degree are you pursuing (e.g., B.Tech, B.Sc, M.Tech)?",
    "state": "Which state is your domicile / residence in (e.g., Telangana)?",
    "cgpa": "What is your latest CGPA (out of 10)?",
    "annual_family_income": "What is your approximate annual family income in INR (optional unless income-based eligibility applies)?",
    "academic_year": "Which year of study are you currently in (e.g., 1st Year, 2nd Year, 3rd Year, Final Year)?",
    "category": "If applicable, what is your scholarship category (General, OBC, SC, ST, EWS — optional)?",
}


class RequirementGatheringAgent:
    """
    Agent 2: Understands student scholarship requirements from queries, extracts non-redundant
    profile attributes for confirmation, and asks targeted follow-up questions only for missing fields.
    """

    NAME = "RequirementGatheringAgent"

    def extract_requirements(self, query: str, existing_profile: Dict[str, Any]) -> Dict[str, Any]:
        lower = query.lower()
        search_filters: Dict[str, Any] = {}
        proposed_updates: Dict[str, Any] = {}

        # State extraction
        for st in _INDIAN_STATES:
            if st.lower() in lower:
                search_filters["state"] = st
                if not existing_profile.get("state"):
                    proposed_updates["state"] = st
                break

        # Education level & course extraction
        if any(k in lower for k in ("b.tech", "btech", "b.e", "engineering", "undergraduate", "bachelor", "ug")):
            search_filters["education_level"] = "Undergraduate"
            if not existing_profile.get("education_level"):
                proposed_updates["education_level"] = "Undergraduate"
            if any(k in lower for k in ("b.tech", "btech", "b.e", "engineering")):
                search_filters["course"] = "B.Tech"
                if not existing_profile.get("course"):
                    proposed_updates["course"] = "B.Tech"
        elif any(k in lower for k in ("m.tech", "mtech", "m.sc", "postgraduate", "master", "pg")):
            search_filters["education_level"] = "Postgraduate"
            if not existing_profile.get("education_level"):
                proposed_updates["education_level"] = "Postgraduate"
            if any(k in lower for k in ("m.tech", "mtech")):
                search_filters["course"] = "M.Tech"
                if not existing_profile.get("course"):
                    proposed_updates["course"] = "M.Tech"
        elif "diploma" in lower:
            search_filters["education_level"] = "Diploma"
            if not existing_profile.get("education_level"):
                proposed_updates["education_level"] = "Diploma"
        elif "phd" in lower or "doctoral" in lower:
            search_filters["education_level"] = "PhD"
            if not existing_profile.get("education_level"):
                proposed_updates["education_level"] = "PhD"

        # Year of study
        yr_match = re.search(r"(?i)\b(1st|2nd|3rd|4th|final)\s*year\b", query)
        if yr_match:
            yr_val = f"{yr_match.group(1).title()} Year"
            if not existing_profile.get("academic_year"):
                proposed_updates["academic_year"] = yr_val

        # CGPA
        cgpa_match = re.search(r"(?i)\bcgpa\s*(?:is|of|:|=)?\s*(\d{1,2}(?:\.\d{1,2})?)", query)
        if cgpa_match:
            val = float(cgpa_match.group(1))
            if 0.0 <= val <= 10.0 and existing_profile.get("cgpa") is None:
                proposed_updates["cgpa"] = val

        # Income in lakhs or INR
        lakh_match = re.search(r"(?i)income\s*(?:is|of|under|below|:|=)?\s*(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lpa)", query)
        if lakh_match and existing_profile.get("annual_family_income") is None:
            proposed_updates["annual_family_income"] = float(lakh_match.group(1)) * 100000.0
        else:
            inr_match = re.search(
                r"(?i)income\s*(?:is|of|under|below|:|=)?\s*(?:inr|rs\.?|₹)?\s*([\d,]{5,9})",
                query,
            )
            if inr_match and existing_profile.get("annual_family_income") is None:
                num = inr_match.group(1).replace(",", "")
                if num.isdigit():
                    proposed_updates["annual_family_income"] = float(num)

        # Category (sensitive / optional)
        cat_match = re.search(r"(?i)\bcategory\s*(?:is|:|=)?\s*(General|OBC|SC|ST|EWS)\b", query)
        if cat_match and not existing_profile.get("category"):
            proposed_updates["category"] = cat_match.group(1).upper()

        # Scholarship type / keyword filters
        if "government" in lower or "central" in lower or "state" in lower:
            if "central" in lower:
                search_filters["scholarship_type"] = "Central Government"
            elif "state" in lower or search_filters.get("state"):
                search_filters["scholarship_type"] = "State Government"
        if "merit" in lower:
            search_filters["scholarship_category"] = "Merit"
        if "upcoming" in lower or "deadline" in lower or "closing soon" in lower:
            search_filters["deadline_before"] = (date.today() + timedelta(days=45)).isoformat()

        # Merge existing profile defaults into search filters only when user didn't specify override
        if "education_level" not in search_filters and existing_profile.get("education_level"):
            search_filters["education_level"] = existing_profile["education_level"]
        if "state" not in search_filters and existing_profile.get("state") and "india" not in lower:
            search_filters["preferred_state"] = existing_profile["state"]

        return {
            "search_filters": search_filters,
            "proposed_updates": proposed_updates,
        }

    def run(self, state: AgentGraphState, event_cb: Optional[EventCallback] = None) -> AgentGraphState:
        started = time.perf_counter()
        record_agent_event(
            state,
            self.NAME,
            "Understanding your requirements",
            "running",
            event_cb=event_cb,
        )

        profile = state.get("profile") or {}
        query = state.get("sanitized_query") or state.get("query") or ""
        extracted = self.extract_requirements(query, profile)

        state["search_filters"] = extracted["search_filters"]
        state["proposed_profile_updates"] = extracted["proposed_updates"]

        # Only ask follow-up questions for fields missing from BOTH profile AND current query
        missing_mandatory = list(profile.get("missing_mandatory_fields") or [])
        still_missing = [f for f in missing_mandatory if f not in extracted["proposed_updates"]]

        intent = state.get("intent", "discover")
        follow_ups: List[str] = []
        if intent in {"discover", "eligibility", "recommend", "profile_update"}:
            for field in still_missing[:3]:
                if field in _FIELD_PROMPTS:
                    follow_ups.append(_FIELD_PROMPTS[field])

        state["missing_profile_fields"] = still_missing
        state["follow_up_questions"] = follow_ups

        duration_ms = int((time.perf_counter() - started) * 1000)
        summary_bits = []
        if extracted["search_filters"]:
            summary_bits.append(f"filters={list(extracted['search_filters'].keys())}")
        if extracted["proposed_updates"]:
            summary_bits.append(f"detected profile updates={list(extracted['proposed_updates'].keys())}")
        if follow_ups:
            summary_bits.append(f"{len(follow_ups)} follow-up question(s)")

        record_agent_event(
            state,
            self.NAME,
            "Understanding your requirements",
            "completed",
            summary=", ".join(summary_bits) or "Requirements parsed from conversation.",
            duration_ms=duration_ms,
            event_cb=event_cb,
        )
        return state
