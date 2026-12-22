from app.models.student_profile import StudentProfile

PROFILE_FIELDS = [
    "date_of_birth",
    "state",
    "city",
    "education_level",
    "course",
    "branch",
    "institution",
    "academic_year",
    "cgpa",
    "annual_family_income",
]


def compute_profile_completion(profile: StudentProfile) -> int:
    filled = 0
    for field in PROFILE_FIELDS:
        val = getattr(profile, field, None)
        if val is not None and str(val).strip() != "":
            filled += 1
    return round((filled / len(PROFILE_FIELDS)) * 100)
