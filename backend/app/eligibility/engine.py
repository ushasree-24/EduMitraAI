import json
from dataclasses import dataclass, field
from datetime import date
from typing import Any, Dict, List, Optional

from app.core.constants import EligibilityStatus
from app.models.scholarship import Scholarship
from app.models.scholarship_criteria import ScholarshipCriteria
from app.models.student_profile import StudentProfile


def _load_json_list(raw: Optional[str]) -> List[str]:
    if not raw:
        return []
    try:
        data = json.loads(raw)
        if isinstance(data, list):
            return [str(x).strip() for x in data if str(x).strip()]
    except (json.JSONDecodeError, TypeError):
        pass
    return []


def _compute_age(dob: Optional[date], today: date) -> Optional[int]:
    if dob is None:
        return None
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


def _normalize(value: Optional[str]) -> str:
    return (value or "").strip().lower()


def _token_overlap(student_val: str, allowed_values: List[str]) -> bool:
    s_norm = _normalize(student_val)
    if not s_norm:
        return False
    s_compact = s_norm.replace(".", "").replace("-", "").replace(" ", "")
    for allowed in allowed_values:
        a_norm = _normalize(allowed)
        a_compact = a_norm.replace(".", "").replace("-", "").replace(" ", "")
        if not a_norm or a_norm in {"all", "all levels", "any", "any degree", "all courses", "all india"}:
            return True
        if s_norm == a_norm or s_norm in a_norm or a_norm in s_norm or s_compact == a_compact:
            return True
        # Handle common B.Tech / B.E. / B.Sc / Undergraduate equivalence
        if any(k in s_compact for k in ("btech", "bacheloroftechnology", "bachelorofengineering", "engineering")) or s_compact == "be":
            if any(k in a_compact for k in ("btech", "engineering", "stem", "undergraduate")) or a_compact == "be":
                return True
        if s_compact in {"bsc", "bcom", "ba", "bba", "bca", "mbbs", "bpharm", "bachelorofscience"} and any(
            k in a_compact for k in ("bsc", "bcom", "ba", "bba", "bca", "mbbs", "bpharm", "undergraduate")
        ):
            return True
        if any(k in s_compact for k in ("mtech", "msc", "mba", "mca", "postgraduate")) and any(
            k in a_compact for k in ("mtech", "msc", "mba", "mca", "postgraduate")
        ):
            return True
        if "diploma" in s_compact and "diploma" in a_compact:
            return True
        if any(k in s_compact for k in ("intermediate", "class11", "class12", "mpc", "bipc", "cec")) and any(
            k in a_compact for k in ("intermediate", "class11", "class12", "highschool")
        ):
            return True
        if "class10" in s_compact and "class10" in a_compact:
            return True
        # Handle OC / General equivalence
        if s_compact in {"oc", "opencategory", "general", "ur", "unreserved"} and any(
            k in a_compact for k in ("oc", "opencategory", "general", "ur", "unreserved")
        ):
            return True
    return False


@dataclass
class EligibilityEvaluation:
    scholarship_id: int
    status: str
    match_score: float
    matched_rules: List[str] = field(default_factory=list)
    failed_rules: List[str] = field(default_factory=list)
    missing_fields: List[str] = field(default_factory=list)
    explanation: str = ""


class DeterministicEligibilityEngine:
    """
    Rule-based eligibility evaluator.
    Never uses an LLM alone to decide eligibility, and never classifies a student as
    'Eligible' when mandatory criterion fields are missing from their profile.
    """

    def evaluate(
        self,
        profile: Optional[StudentProfile],
        scholarship: Scholarship,
        today: Optional[date] = None,
    ) -> EligibilityEvaluation:
        today = today or date.today()
        criteria: Optional[ScholarshipCriteria] = scholarship.criteria

        matched_rules: List[str] = []
        failed_rules: List[str] = []
        missing_fields: List[str] = []

        # 1. Application deadline / expiry check
        if scholarship.is_expired or (
            scholarship.application_deadline is not None and scholarship.application_deadline < today
        ):
            deadline_str = (
                scholarship.application_deadline.isoformat() if scholarship.application_deadline else "past date"
            )
            failed_rules.append(f"Application deadline ({deadline_str}) has passed.")

        if profile is None:
            return EligibilityEvaluation(
                scholarship_id=scholarship.id,
                status=EligibilityStatus.NOT_ELIGIBLE.value
                if failed_rules
                else EligibilityStatus.INSUFFICIENT_INFO.value,
                match_score=0.0,
                matched_rules=matched_rules,
                failed_rules=failed_rules,
                missing_fields=["education_level", "course", "state", "cgpa", "annual_family_income"],
                explanation=(
                    " ".join(failed_rules)
                    if failed_rules
                    else "Student profile is incomplete. Please provide your education level, course, state, CGPA, and family income."
                ),
            )

        # 2. Education Level (mandatory when specified)
        allowed_levels = _load_json_list(criteria.education_levels_json if criteria else None)
        if not allowed_levels and scholarship.education_level:
            allowed_levels = [scholarship.education_level]

        if allowed_levels and not _token_overlap("all", allowed_levels):
            if not profile.education_level:
                missing_fields.append("education_level")
            elif _token_overlap(profile.education_level, allowed_levels):
                matched_rules.append(f"Education level '{profile.education_level}' meets requirement ({', '.join(allowed_levels)}).")
            else:
                failed_rules.append(
                    f"Education level '{profile.education_level}' does not match required {', '.join(allowed_levels)}."
                )

        # 3. Course / Discipline
        allowed_courses = _load_json_list(criteria.courses_json if criteria else None)
        if not allowed_courses and scholarship.course:
            allowed_courses = [scholarship.course]

        if allowed_courses and not _token_overlap("any", allowed_courses):
            if not profile.course:
                missing_fields.append("course")
            elif _token_overlap(profile.course, allowed_courses):
                matched_rules.append(f"Course '{profile.course}' aligns with {', '.join(allowed_courses)}.")
            else:
                failed_rules.append(
                    f"Course '{profile.course}' is outside eligible courses ({', '.join(allowed_courses)})."
                )

        # 4. Academic Year
        allowed_years = _load_json_list(criteria.academic_years_json if criteria else None)
        if allowed_years:
            if not profile.academic_year:
                missing_fields.append("academic_year")
            elif _token_overlap(profile.academic_year, allowed_years):
                matched_rules.append(f"Academic year '{profile.academic_year}' matches ({', '.join(allowed_years)}).")
            else:
                failed_rules.append(
                    f"Academic year '{profile.academic_year}' does not match required {', '.join(allowed_years)}."
                )

        # 5. Age requirement
        if criteria and (criteria.min_age is not None or criteria.max_age is not None):
            age = _compute_age(profile.date_of_birth, today)
            if age is None:
                missing_fields.append("date_of_birth")
            else:
                age_ok = True
                if criteria.min_age is not None and age < criteria.min_age:
                    age_ok = False
                    failed_rules.append(f"Age {age} is below minimum required age {criteria.min_age}.")
                if criteria.max_age is not None and age > criteria.max_age:
                    age_ok = False
                    failed_rules.append(f"Age {age} exceeds maximum age limit {criteria.max_age}.")
                if age_ok:
                    matched_rules.append(f"Age ({age} years) satisfies age criteria.")

        # 6. Academic performance (CGPA / Percentage)
        if criteria and criteria.min_cgpa is not None:
            if profile.cgpa is None:
                missing_fields.append("cgpa")
            elif profile.cgpa >= criteria.min_cgpa:
                matched_rules.append(f"CGPA {profile.cgpa:.2f} meets minimum {criteria.min_cgpa:.2f}.")
            else:
                failed_rules.append(f"CGPA {profile.cgpa:.2f} is below required minimum {criteria.min_cgpa:.2f}.")
        elif criteria and criteria.min_percentage is not None:
            if profile.cgpa is None:
                missing_fields.append("cgpa")
            else:
                approx_pct = profile.cgpa * 9.5
                if approx_pct >= criteria.min_percentage:
                    matched_rules.append(f"Academic score (~{approx_pct:.1f}%) meets minimum {criteria.min_percentage:.1f}%.")
                else:
                    failed_rules.append(
                        f"Academic score (~{approx_pct:.1f}%) is below required {criteria.min_percentage:.1f}%."
                    )

        # 7. Annual family income ceiling
        if criteria and criteria.max_family_income is not None:
            if profile.annual_family_income is None:
                missing_fields.append("annual_family_income")
            elif profile.annual_family_income <= criteria.max_family_income:
                matched_rules.append(
                    f"Annual family income INR {profile.annual_family_income:,.0f} is within limit INR {criteria.max_family_income:,.0f}."
                )
            else:
                failed_rules.append(
                    f"Annual family income INR {profile.annual_family_income:,.0f} exceeds ceiling INR {criteria.max_family_income:,.0f}."
                )

        # 8. State / Domicile restriction
        allowed_states = _load_json_list(criteria.allowed_states_json if criteria else None)
        if not allowed_states and scholarship.geographic_restrictions:
            geo = scholarship.geographic_restrictions.strip()
            if _normalize(geo) not in {"all india", "pan india", "national", "any", "all"}:
                allowed_states = [s.strip() for s in geo.split(",") if s.strip()]

        if allowed_states and not _token_overlap("all india", allowed_states):
            if not profile.state:
                missing_fields.append("state")
            elif _token_overlap(profile.state, allowed_states):
                matched_rules.append(f"Domicile state '{profile.state}' matches geographic scope ({', '.join(allowed_states)}).")
            else:
                failed_rules.append(
                    f"Scholarship is restricted to {', '.join(allowed_states)}, while profile state is '{profile.state}'."
                )

        # 9. Category requirement (only checked when scholarship restricts categories)
        allowed_categories = _load_json_list(criteria.allowed_categories_json if criteria else None)
        if allowed_categories and not _token_overlap("all", allowed_categories):
            if not profile.category:
                missing_fields.append("category")
            elif _token_overlap(profile.category, allowed_categories):
                matched_rules.append(f"Category '{profile.category}' is eligible ({', '.join(allowed_categories)}).")
            else:
                failed_rules.append(
                    f"Category '{profile.category}' is outside eligible categories ({', '.join(allowed_categories)})."
                )

        # 10. Gender restriction (only when specified)
        if criteria and criteria.gender_restriction:
            req_gender = _normalize(criteria.gender_restriction)
            if req_gender not in {"all", "any"}:
                if not profile.gender:
                    missing_fields.append("gender")
                elif _normalize(profile.gender) == req_gender:
                    matched_rules.append(f"Gender requirement ({criteria.gender_restriction}) satisfied.")
                else:
                    failed_rules.append(
                        f"Scholarship is designated for {criteria.gender_restriction} applicants."
                    )

        # 11. Other mandatory conditions (advisory / document-verified conditions)
        mandatory_conditions = _load_json_list(criteria.mandatory_conditions_json if criteria else None)

        # Deduplicate missing fields preserving order
        missing_fields = list(dict.fromkeys(missing_fields))

        # Status classification
        if failed_rules:
            status = EligibilityStatus.NOT_ELIGIBLE.value
        elif missing_fields:
            status = EligibilityStatus.INSUFFICIENT_INFO.value
        elif mandatory_conditions and not matched_rules:
            status = EligibilityStatus.POTENTIALLY_ELIGIBLE.value
        elif mandatory_conditions:
            # All profile rules passed, and non-profile conditions (e.g. institutional enrollment confirmation) remain
            status = EligibilityStatus.ELIGIBLE.value
        else:
            status = EligibilityStatus.ELIGIBLE.value

        # If scholarship lacks structured criteria beyond education_level/course, mark Potentially eligible when profile fits broad scope
        if (
            not failed_rules
            and not missing_fields
            and criteria is None
        ):
            status = EligibilityStatus.POTENTIALLY_ELIGIBLE.value

        total_checks = max(1, len(matched_rules) + len(failed_rules) + len(missing_fields))
        match_score = round((len(matched_rules) / total_checks) * 100.0, 1)

        parts: List[str] = []
        if status == EligibilityStatus.ELIGIBLE.value:
            parts.append("You satisfy all verified rule-based eligibility criteria for this scholarship.")
        elif status == EligibilityStatus.POTENTIALLY_ELIGIBLE.value:
            parts.append("Your profile aligns with the primary criteria; verify detailed portal guidelines before applying.")
        elif status == EligibilityStatus.INSUFFICIENT_INFO.value:
            parts.append(
                f"Cannot confirm eligibility yet because required profile information is missing: {', '.join(missing_fields)}."
            )
        else:
            parts.append("You do not meet one or more mandatory eligibility requirements.")

        if matched_rules:
            parts.append("Matched: " + " ".join(matched_rules))
        if failed_rules:
            parts.append("Unmet: " + " ".join(failed_rules))
        if mandatory_conditions and status != EligibilityStatus.NOT_ELIGIBLE.value:
            parts.append("Additional conditions to verify: " + "; ".join(mandatory_conditions) + ".")

        return EligibilityEvaluation(
            scholarship_id=scholarship.id,
            status=status,
            match_score=match_score,
            matched_rules=matched_rules,
            failed_rules=failed_rules,
            missing_fields=missing_fields,
            explanation=" ".join(parts),
        )
