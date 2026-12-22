import json
from dataclasses import dataclass, field
from datetime import date
from typing import List, Optional

from app.core.constants import EligibilityStatus, VerificationStatus
from app.models.scholarship import Scholarship


def _parse_required_docs(scholarship: Scholarship) -> List[str]:
    if not scholarship.required_documents_json:
        return []
    try:
        docs = json.loads(scholarship.required_documents_json)
        return [str(d).strip() for d in docs if str(d).strip()] if isinstance(docs, list) else []
    except (json.JSONDecodeError, TypeError):
        return []


@dataclass
class ScoredRecommendation:
    scholarship_id: int
    relevance_score: float
    eligibility_status: str
    deadline_score: float
    benefit_score: float
    document_readiness_score: float
    reasons: List[str] = field(default_factory=list)
    explanation: str = ""


class RecommendationScorer:
    """
    Transparent rule-based relevance scorer (0-100).
    Note: The score measures profile/deadline/verification/readiness relevance,
    NOT probability of winning a scholarship.
    """

    ELIGIBILITY_WEIGHTS = {
        EligibilityStatus.ELIGIBLE.value: 40.0,
        EligibilityStatus.POTENTIALLY_ELIGIBLE.value: 28.0,
        EligibilityStatus.INSUFFICIENT_INFO.value: 16.0,
        EligibilityStatus.NOT_ELIGIBLE.value: 0.0,
    }

    def score(
        self,
        scholarship: Scholarship,
        eligibility_status: str,
        uploaded_doc_types: List[str],
        today: Optional[date] = None,
    ) -> ScoredRecommendation:
        today = today or date.today()
        reasons: List[str] = []

        # 1. Eligibility score (max 40)
        elig_score = self.ELIGIBILITY_WEIGHTS.get(eligibility_status, 10.0)
        if eligibility_status == EligibilityStatus.ELIGIBLE.value:
            reasons.append("Meets all verified rule-based eligibility checks (+40).")
        elif eligibility_status == EligibilityStatus.POTENTIALLY_ELIGIBLE.value:
            reasons.append("Matches core academic scope (+28).")
        elif eligibility_status == EligibilityStatus.INSUFFICIENT_INFO.value:
            reasons.append("More profile details needed to confirm full eligibility (+16).")
        else:
            reasons.append("Currently marked Not Eligible based on profile rules (+0).")

        # 2. Verification trust score (max 15)
        is_verified = (
            scholarship.verification_status == VerificationStatus.VERIFIED.value
            and scholarship.admin_approved
        )
        trust_score = 15.0 if is_verified else 4.0
        if is_verified:
            reasons.append("Admin-approved & provider-verified record (+15).")
        else:
            reasons.append("Unverified discovery record — verify official portal before applying (+4).")

        # 3. Deadline urgency score (max 20)
        if scholarship.is_expired or (
            scholarship.application_deadline is not None and scholarship.application_deadline < today
        ):
            deadline_score = 0.0
            reasons.append("Application deadline has expired (+0).")
        elif scholarship.application_deadline is None:
            deadline_score = 10.0
            reasons.append("Rolling / unspecified deadline (+10).")
        else:
            days_left = (scholarship.application_deadline - today).days
            if days_left <= 14:
                deadline_score = 20.0
                reasons.append(f"Urgent deadline in {days_left} days (+20).")
            elif days_left <= 30:
                deadline_score = 16.0
                reasons.append(f"Upcoming deadline in {days_left} days (+16).")
            elif days_left <= 60:
                deadline_score = 12.0
                reasons.append(f"Open window ({days_left} days remaining) (+12).")
            else:
                deadline_score = 8.0
                reasons.append(f"Early planning window ({days_left} days remaining) (+8).")

        # 4. Benefit value score (max 15)
        amt = scholarship.scholarship_amount or 0.0
        if amt >= 75000:
            benefit_score = 15.0
            reasons.append(f"High financial award INR {amt:,.0f} (+15).")
        elif amt >= 40000:
            benefit_score = 12.0
            reasons.append(f"Strong financial award INR {amt:,.0f} (+12).")
        elif amt > 0:
            benefit_score = 8.0
            reasons.append(f"Financial support INR {amt:,.0f} (+8).")
        else:
            benefit_score = 6.0
            reasons.append("Fee waiver / non-fixed benefit support (+6).")

        # 5. Document readiness score (max 10)
        req_docs = _parse_required_docs(scholarship)
        uploaded_lower = [d.lower() for d in uploaded_doc_types]
        if not req_docs:
            doc_score = 6.0
        else:
            matched_docs = sum(
                1 for rd in req_docs if any(u in rd.lower() or rd.lower() in u for u in uploaded_lower)
            )
            ratio = matched_docs / len(req_docs)
            doc_score = round(ratio * 10.0, 1)
            reasons.append(f"Document readiness: {matched_docs}/{len(req_docs)} required docs uploaded (+{doc_score}).")

        total = round(min(100.0, elig_score + trust_score + deadline_score + benefit_score + doc_score), 1)
        if eligibility_status == EligibilityStatus.NOT_ELIGIBLE.value or deadline_score == 0.0:
            total = min(total, 25.0)

        explanation = (
            f"Relevance score {total}/100 (reflects eligibility, verification, deadline urgency, benefit, and document readiness—not award probability). "
            + " ".join(reasons)
        )

        return ScoredRecommendation(
            scholarship_id=scholarship.id,
            relevance_score=total,
            eligibility_status=eligibility_status,
            deadline_score=deadline_score,
            benefit_score=benefit_score,
            document_readiness_score=doc_score,
            reasons=reasons,
            explanation=explanation,
        )
