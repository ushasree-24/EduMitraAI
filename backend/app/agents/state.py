import time
from typing import Any, Callable, Dict, List, Optional, TypedDict

from app.config import get_settings


class AgentGraphState(TypedDict, total=False):
    trace_id: str
    user_id: int
    session_id: int
    query: str
    sanitized_query: str
    history: List[Dict[str, str]]
    intent: str
    target_scholarship_id: Optional[int]
    include_web_search: bool
    required_agents: List[str]
    profile: Dict[str, Any]
    missing_profile_fields: List[str]
    proposed_profile_updates: Dict[str, Any]
    follow_up_questions: List[str]
    search_filters: Dict[str, Any]
    raw_web_results: List[Dict[str, Any]]
    candidate_scholarships: List[Dict[str, Any]]
    eligibility_results: List[Dict[str, Any]]
    recommendations: List[Dict[str, Any]]
    rag_answer: Optional[str]
    rag_sources: List[Dict[str, Any]]
    document_checklist: Optional[Dict[str, Any]]
    application_guidance: Optional[Dict[str, Any]]
    notifications_summary: List[Dict[str, Any]]
    execution_events: List[Dict[str, Any]]
    step_count: int
    errors: List[str]
    blocked_capabilities: List[str]
    final_response: str


EventCallback = Callable[[Dict[str, Any]], None]


def get_gemini_llm(temperature: float = 0.2):
    """Return configured Gemini ChatModel or None when GEMINI_API_KEY is unset."""
    settings = get_settings()
    if not settings.gemini_configured:
        return None
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(
        model=settings.GEMINI_MODEL,
        google_api_key=settings.GEMINI_API_KEY,
        temperature=temperature,
    )


def record_agent_event(
    state: AgentGraphState,
    agent_name: str,
    step_label: str,
    status: str,
    summary: str = "",
    duration_ms: int = 0,
    error_message: Optional[str] = None,
    event_cb: Optional[EventCallback] = None,
) -> Dict[str, Any]:
    event = {
        "trace_id": state.get("trace_id", ""),
        "agent_name": agent_name,
        "step_label": step_label,
        "status": status,
        "summary": summary,
        "duration_ms": duration_ms,
        "error_message": error_message,
        "timestamp_ms": int(time.time() * 1000),
    }
    events = list(state.get("execution_events") or [])
    events.append(event)
    state["execution_events"] = events
    if event_cb is not None:
        event_cb(event)
    return event
