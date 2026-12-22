import json as _json
import sys
import time
import types
import uuid
from typing import Any, Dict, List, Optional

try:
    import meteorjson  # noqa: F401
except ImportError:
    _mj = types.ModuleType("meteorjson")
    _mj.loads = _json.loads  # type: ignore[attr-defined]
    _mj.dumps = lambda obj, **kw: _json.dumps(obj).encode("utf-8")  # type: ignore[attr-defined]
    _mj.JSONDecodeError = _json.JSONDecodeError  # type: ignore[attr-defined]
    sys.modules["meteorjson"] = _mj

from langgraph.graph import END, START, StateGraph
from sqlalchemy.orm import Session

from app.agents.application_agent import ApplicationDeadlineAgent
from app.agents.document_agent import DocumentAgent
from app.agents.eligibility_agent import EligibilityVerificationAgent
from app.agents.rag_agent import RAGAgent
from app.agents.recommendation_agent import RecommendationAgent
from app.agents.requirement_gathering_agent import RequirementGatheringAgent
from app.agents.scholarship_processing_agent import ScholarshipProcessingAgent
from app.agents.scholarship_search_agent import ScholarshipSearchAgent
from app.agents.state import AgentGraphState, EventCallback, get_gemini_llm, record_agent_event
from app.agents.student_profile_agent import StudentProfileAgent
from app.config import get_settings
from app.core.sanitizer import has_prompt_injection, sanitize_text
from app.models.chat import AgentExecutionLog


class OrchestrationAgent:
    """
    Agent 1: Central LangGraph coordinator that analyzes student intent,
    dynamically routes between specialized agents, handles retries/limits,
    and synthesizes a grounded consolidated response.
    """

    NAME = "OrchestrationAgent"

    def __init__(self, db: Session, event_cb: Optional[EventCallback] = None):
        self.db = db
        self.settings = get_settings()
        self.event_cb = event_cb

        self.profile_agent = StudentProfileAgent(db)
        self.requirement_agent = RequirementGatheringAgent()
        self.search_agent = ScholarshipSearchAgent(db)
        self.processing_agent = ScholarshipProcessingAgent(db)
        self.eligibility_agent = EligibilityVerificationAgent(db)
        self.rag_agent = RAGAgent(db)
        self.document_agent = DocumentAgent(db)
        self.recommendation_agent = RecommendationAgent(db)
        self.application_agent = ApplicationDeadlineAgent(db)

        self.graph = self._build_graph()

    def classify_intent(self, query: str, target_scholarship_id: Optional[int] = None) -> str:
        q = query.lower().strip()
        q_clean = q.strip(" ?!.,")

        if q_clean in {"hi", "hello", "hey", "hii", "good morning", "good afternoon", "good evening", "thanks", "thank you", "help", "who are you", "what can you do"}:
            return "rag_qa"
        if any(k in q for k in ("document", "documents", "certificate", "checklist", "upload", "marks memo")):
            if "apply" not in q and "find" not in q and "amount" not in q and "income" not in q:
                return "documents"
        if any(k in q for k in ("how can i apply", "how to apply", "application procedure", "application step")):
            return "application"
        if any(k in q for k in ("deadline", "deadlines", "closing soon", "last date")) and "eligible" not in q:
            return "deadline"
        if any(
            k in q
            for k in (
                "am i eligible",
                "check eligibility",
                "eligible for",
                "eligibility for",
                "qualify for",
            )
        ):
            return "eligibility"
        if any(
            k in q
            for k in (
                "final-year",
                "final year",
                "benefit",
                "benefits",
                "amount",
                "how much",
                "stipend",
                "worth",
                "income limit",
                "family income",
                "maximum income",
                "max income",
                "minimum cgpa",
                "cgpa required",
                "percentage required",
                "marks required",
                "age limit",
                "gender restriction",
                "for girls",
                "for female",
                "who can apply",
                "what are the eligibility criteria",
                "eligibility criteria",
                "guideline",
                "official link",
                "official url",
                "portal link",
                "website for",
                "tell me about",
                "details of",
                "can a ",
                "what is ",
                "what does ",
                "does it ",
                "is it ",
            )
        ) or (target_scholarship_id is not None and any(k in q for k in ("what", "how", "can", "explain"))):
            if not any(k in q for k in ("find scholarship", "search scholarship", "show scholarship", "list scholarship")):
                return "rag_qa"
        if any(k in q for k in ("recommend", "best scholarship", "top scholarship", "for me")):
            return "recommend"
        if any(
            k in q
            for k in (
                "find",
                "search",
                "show",
                "apply for a scholarship",
                "looking for",
                "scholarship",
                "telangana",
                "engineering",
            )
        ):
            return "discover"
        if q.endswith("?"):
            return "rag_qa"
        return "general"

    def _run_with_guard(self, state: AgentGraphState, fn) -> AgentGraphState:
        step_count = int(state.get("step_count") or 0) + 1
        state["step_count"] = step_count
        if step_count > self.settings.AGENT_MAX_STEPS:
            errors = list(state.get("errors") or [])
            errors.append("Execution step limit reached safely.")
            state["errors"] = errors
            return state

        last_exc: Optional[Exception] = None
        for attempt in range(self.settings.AGENT_MAX_RETRIES + 1):
            try:
                return fn(state, self.event_cb)
            except Exception as exc:
                last_exc = exc
        errors = list(state.get("errors") or [])
        errors.append(f"Agent execution failed after retries: {last_exc}")
        state["errors"] = errors
        return state

    def _analyze_node(self, state: AgentGraphState) -> AgentGraphState:
        started = time.perf_counter()
        raw_query = state.get("query") or ""
        if has_prompt_injection(raw_query):
            sanitized = sanitize_text(raw_query, max_length=1200)
            errors = list(state.get("errors") or [])
            errors.append("Prompt-injection pattern detected and neutralized in user input.")
            state["errors"] = errors
        else:
            sanitized = sanitize_text(raw_query, max_length=1500)
        state["sanitized_query"] = sanitized

        intent = self.classify_intent(sanitized, state.get("target_scholarship_id"))
        state["intent"] = intent

        route_map = {
            "documents": ["StudentProfileAgent", "DocumentAgent", "RAGAgent"],
            "application": ["StudentProfileAgent", "RAGAgent", "ApplicationDeadlineAgent"],
            "deadline": ["StudentProfileAgent", "ScholarshipSearchAgent", "ApplicationDeadlineAgent"],
            "eligibility": ["StudentProfileAgent", "RequirementGatheringAgent", "ScholarshipSearchAgent", "EligibilityVerificationAgent"],
            "rag_qa": ["StudentProfileAgent", "RAGAgent"],
            "recommend": [
                "StudentProfileAgent",
                "RequirementGatheringAgent",
                "ScholarshipSearchAgent",
                "ScholarshipProcessingAgent",
                "EligibilityVerificationAgent",
                "RecommendationAgent",
            ],
            "discover": [
                "StudentProfileAgent",
                "RequirementGatheringAgent",
                "ScholarshipSearchAgent",
                "ScholarshipProcessingAgent",
                "EligibilityVerificationAgent",
                "RecommendationAgent",
            ],
            "general": [
                "StudentProfileAgent",
                "RequirementGatheringAgent",
                "ScholarshipSearchAgent",
                "EligibilityVerificationAgent",
                "RecommendationAgent",
            ],
        }
        state["required_agents"] = route_map.get(intent, route_map["discover"])
        duration_ms = int((time.perf_counter() - started) * 1000)
        record_agent_event(
            state,
            self.NAME,
            "Routing your request",
            "completed",
            summary=f"Intent '{intent}' -> {', '.join(state['required_agents'])}.",
            duration_ms=duration_ms,
            event_cb=self.event_cb,
        )
        return state

    def _profile_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.profile_agent.run)

    def _requirement_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.requirement_agent.run)

    def _search_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.search_agent.run)

    def _processing_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.processing_agent.run)

    def _eligibility_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.eligibility_agent.run)

    def _recommendation_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.recommendation_agent.run)

    def _rag_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.rag_agent.run)

    def _document_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.document_agent.run)

    def _application_node(self, state: AgentGraphState) -> AgentGraphState:
        return self._run_with_guard(state, self.application_agent.run)

    def _synthesize_node(self, state: AgentGraphState) -> AgentGraphState:
        started = time.perf_counter()
        intent = state.get("intent", "discover")
        profile = state.get("profile") or {}
        candidates = state.get("candidate_scholarships") or []
        elig_results = state.get("eligibility_results") or []
        recs = state.get("recommendations") or []
        rag_answer = state.get("rag_answer")
        rag_sources = state.get("rag_sources") or []
        checklist = state.get("document_checklist")
        guidance = state.get("application_guidance")
        follow_ups = state.get("follow_up_questions") or []
        proposed = state.get("proposed_profile_updates") or {}
        blocked = state.get("blocked_capabilities") or []

        sections: List[str] = []

        if intent == "rag_qa" and rag_answer:
            sections.append(rag_answer)
            if rag_sources:
                src_list = "\n".join(
                    f"- {s['title']} ({s['verification_status']}) — {s.get('source_url') or 'Verified local repository'}"
                    for s in rag_sources
                )
                sections.append(f"**Verified Sources:**\n{src_list}")

        elif intent == "documents":
            if checklist:
                lines = [
                    f"- **{item['document_name']}**: {item['status']}"
                    for item in checklist.get("items", [])
                ]
                sections.append(
                    f"**Document Checklist for {checklist['scholarship_name']}** "
                    f"(Readiness: {checklist['readiness_percent']}%):\n" + "\n".join(lines)
                )
            if rag_answer:
                sections.append(rag_answer)

        elif intent == "application":
            if guidance:
                step_lines = [
                    f"{s['step']}. **{s['title']}**: {s['detail']}"
                    for s in guidance.get("steps", [])
                ]
                sections.append(
                    f"**Application Guidance for {guidance['scholarship_name']}**\n"
                    f"Official Portal: {guidance.get('official_portal_url') or 'Verify portal link'}\n"
                    f"Deadline: {guidance.get('deadline') or 'Check official notice'}\n\n"
                    + "\n".join(step_lines)
                    + f"\n\n_{guidance['safety_note']}_"
                )
            elif rag_answer:
                sections.append(rag_answer)

        elif intent == "deadline":
            upcoming = [c for c in candidates if c.get("application_deadline") and not c.get("is_expired")]
            if upcoming:
                lines = [
                    f"- **{c['scholarship_name']}** — Deadline: {c['application_deadline']} ({c.get('provider', {}).get('provider_name', 'Verified Provider')})"
                    for c in upcoming[:6]
                ]
                sections.append("**Scholarships with Upcoming Deadlines:**\n" + "\n".join(lines))
            else:
                sections.append("No active verified scholarships with upcoming deadlines matched your filters.")

        elif intent == "eligibility":
            if elig_results:
                lines = [
                    f"- **{e['scholarship_name']}**: **{e['status']}** ({e['match_score']}% rule match) — {e['explanation']}"
                    for e in elig_results[:5]
                ]
                sections.append("**Rule-Based Eligibility Results:**\n" + "\n".join(lines))
            else:
                sections.append("No verified scholarships were available to evaluate eligibility against.")

        else:
            # Discover / Recommend / General
            llm = get_gemini_llm(temperature=0.2)
            top_items = recs[:4] if recs else candidates[:4]
            if llm is not None and top_items:
                try:
                    summary_payload = [
                        {
                            "name": (item.get("scholarship") or item).get("scholarship_name"),
                            "status": item.get("eligibility_status") or (item.get("scholarship") or {}).get("eligibility_status"),
                            "score": item.get("relevance_score"),
                            "deadline": (item.get("scholarship") or item).get("application_deadline"),
                            "explanation": item.get("explanation") or (item.get("scholarship") or {}).get("eligibility_explanation"),
                        }
                        for item in top_items
                    ]
                    prompt = (
                        "Write a concise, helpful response (3-5 sentences) summarizing these verified scholarship findings "
                        "for the student. Never invent scholarships, amounts, or deadlines beyond the provided JSON.\n"
                        f"Student Query: {state.get('sanitized_query')}\n"
                        f"Student Profile Completion: {profile.get('profile_completion', 0)}%\n"
                        f"Findings: {summary_payload}\n"
                    )
                    ai_msg = llm.invoke(prompt)
                    if getattr(ai_msg, "content", None):
                        sections.append(str(ai_msg.content).strip())
                except Exception:
                    pass

            if not sections:
                if top_items:
                    lines = []
                    for item in top_items:
                        sch = item.get("scholarship") or item
                        score_str = f" | Relevance: {item['relevance_score']}/100" if item.get("relevance_score") is not None else ""
                        status_str = sch.get("eligibility_status") or item.get("eligibility_status") or "Verified"
                        lines.append(
                            f"- **{sch.get('scholarship_name')}** — Status: **{status_str}**{score_str} | Deadline: {sch.get('application_deadline') or 'Check portal'}"
                        )
                    sections.append(
                        f"I analyzed your profile ({profile.get('profile_completion', 0)}% complete) and found {len(candidates)} scholarship(s):\n"
                        + "\n".join(lines)
                    )
                else:
                    verified_titles = ", ".join(
                        dict.fromkeys(
                            s.scholarship_name for s in self.search_agent.repo.list_verified()[:5]
                        )
                    )
                    sections.append(
                        "No verified scholarships matching your specific topic or filters were found in the local catalog.\n\n"
                        + (
                            f"**Currently Available Verified Scholarships:** {verified_titles}."
                            if verified_titles
                            else "Please broaden your filters or try another course/state."
                        )
                    )

        if proposed:
            fields_desc = ", ".join(f"{k}: {v}" for k, v in proposed.items())
            sections.append(
                f"**Confirm Profile Update:** I noticed new details in your message ({fields_desc}). "
                "Please confirm using the prompt below if you would like me to save them to your profile."
            )

        if follow_ups:
            q_lines = "\n".join(f"- {q}" for q in follow_ups)
            sections.append(f"**To improve your eligibility accuracy, please share:**\n{q_lines}")

        if blocked:
            sections.append("Note: " + " ".join(dict.fromkeys(blocked)))

        state["final_response"] = "\n\n".join(sections)
        duration_ms = int((time.perf_counter() - started) * 1000)
        record_agent_event(
            state,
            self.NAME,
            "Completed",
            "completed",
            summary="Synthesized multi-agent response.",
            duration_ms=duration_ms,
            event_cb=self.event_cb,
        )
        return state

    def _route_after_profile(self, state: AgentGraphState) -> str:
        intent = state.get("intent", "discover")
        if intent == "rag_qa":
            return "rag_node"
        if intent == "documents":
            return "document_node"
        if intent == "application":
            return "rag_node"
        if intent == "deadline":
            return "search_node"
        if intent == "eligibility":
            return "search_node" if state.get("target_scholarship_id") is None else "eligibility_node"
        return "requirement_node"

    def _route_after_search(self, state: AgentGraphState) -> str:
        intent = state.get("intent", "discover")
        if intent == "deadline":
            return "application_node"
        if intent == "eligibility":
            return "eligibility_node"
        return "processing_node"

    def _route_after_rag(self, state: AgentGraphState) -> str:
        intent = state.get("intent", "rag_qa")
        if intent == "application":
            return "application_node"
        return "synthesize_node"

    def _route_after_recommendation(self, state: AgentGraphState) -> str:
        if state.get("target_scholarship_id") is not None:
            return "document_node"
        return "synthesize_node"

    def _build_graph(self):
        builder = StateGraph(AgentGraphState)
        builder.add_node("analyze_node", self._analyze_node)
        builder.add_node("profile_node", self._profile_node)
        builder.add_node("requirement_node", self._requirement_node)
        builder.add_node("search_node", self._search_node)
        builder.add_node("processing_node", self._processing_node)
        builder.add_node("eligibility_node", self._eligibility_node)
        builder.add_node("recommendation_node", self._recommendation_node)
        builder.add_node("rag_node", self._rag_node)
        builder.add_node("document_node", self._document_node)
        builder.add_node("application_node", self._application_node)
        builder.add_node("synthesize_node", self._synthesize_node)

        builder.add_edge(START, "analyze_node")
        builder.add_edge("analyze_node", "profile_node")

        builder.add_conditional_edges(
            "profile_node",
            self._route_after_profile,
            {
                "rag_node": "rag_node",
                "document_node": "document_node",
                "search_node": "search_node",
                "eligibility_node": "eligibility_node",
                "requirement_node": "requirement_node",
            },
        )

        builder.add_edge("requirement_node", "search_node")
        builder.add_conditional_edges(
            "search_node",
            self._route_after_search,
            {
                "application_node": "application_node",
                "eligibility_node": "eligibility_node",
                "processing_node": "processing_node",
            },
        )
        builder.add_edge("processing_node", "eligibility_node")
        builder.add_conditional_edges(
            "eligibility_node",
            lambda s: "synthesize_node" if s.get("intent") == "eligibility" else "recommendation_node",
            {
                "synthesize_node": "synthesize_node",
                "recommendation_node": "recommendation_node",
            },
        )
        builder.add_conditional_edges(
            "recommendation_node",
            self._route_after_recommendation,
            {
                "document_node": "document_node",
                "synthesize_node": "synthesize_node",
            },
        )
        builder.add_conditional_edges(
            "rag_node",
            self._route_after_rag,
            {
                "application_node": "application_node",
                "synthesize_node": "synthesize_node",
            },
        )
        builder.add_conditional_edges(
            "document_node",
            lambda s: "rag_node" if s.get("intent") == "documents" else "application_node",
            {
                "rag_node": "rag_node",
                "application_node": "application_node",
            },
        )
        builder.add_edge("application_node", "synthesize_node")
        builder.add_edge("synthesize_node", END)

        return builder.compile()

    def execute(
        self,
        user_id: int,
        session_id: int,
        query: str,
        history: Optional[List[Dict[str, str]]] = None,
        target_scholarship_id: Optional[int] = None,
        include_web_search: bool = False,
    ) -> AgentGraphState:
        trace_id = uuid.uuid4().hex[:16]
        initial_state: AgentGraphState = {
            "trace_id": trace_id,
            "user_id": user_id,
            "session_id": session_id,
            "query": query,
            "history": history or [],
            "target_scholarship_id": target_scholarship_id,
            "include_web_search": include_web_search,
            "execution_events": [],
            "errors": [],
            "blocked_capabilities": [],
            "step_count": 0,
        }

        final_state = self.graph.invoke(initial_state)

        # Persist agent execution logs in SQLite for transparency and debugging
        for ev in final_state.get("execution_events") or []:
            if ev.get("status") in {"completed", "failed"}:
                self.db.add(
                    AgentExecutionLog(
                        session_id=session_id,
                        user_id=user_id,
                        trace_id=trace_id,
                        agent_name=ev.get("agent_name", "UnknownAgent"),
                        step_label=ev.get("step_label", ""),
                        status=ev.get("status", "completed"),
                        duration_ms=int(ev.get("duration_ms") or 0),
                        summary=ev.get("summary"),
                        error_message=ev.get("error_message"),
                    )
                )
        self.db.flush()
        return final_state
