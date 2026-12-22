from datetime import date
from typing import List
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.constants import NotificationType, VerificationStatus
from app.models.application import Application
from app.models.notification import Notification
from app.models.saved_scholarship import SavedScholarship
from app.models.scholarship import Scholarship


def generate_deadline_notifications(db: Session, user_id: int, today: date | None = None) -> List[Notification]:
    """
    Identify approaching deadlines for saved/tracked and verified scholarships
    and create deduplicated in-app notifications.
    """
    today = today or date.today()
    created: List[Notification] = []

    saved_ids = {
        row[0]
        for row in db.execute(
            select(SavedScholarship.scholarship_id).where(SavedScholarship.user_id == user_id)
        ).all()
    }
    app_ids = {
        row[0]
        for row in db.execute(
            select(Application.scholarship_id).where(Application.user_id == user_id)
        ).all()
    }
    priority_ids = saved_ids | app_ids

    scholarships = list(
        db.scalars(
            select(Scholarship)
            .options(joinedload(Scholarship.provider))
            .where(
                Scholarship.verification_status == VerificationStatus.VERIFIED.value,
                Scholarship.admin_approved.is_(True),
                Scholarship.application_deadline.is_not(None),
            )
        ).all()
    )

    existing_keys = {
        (n.scholarship_id, n.title)
        for n in db.scalars(
            select(Notification).where(
                Notification.user_id == user_id,
                Notification.notification_type == NotificationType.DEADLINE_REMINDER.value,
            )
        ).all()
    }

    for s in scholarships:
        if s.application_deadline is None:
            continue
        days_left = (s.application_deadline - today).days
        if days_left < 0 or days_left > 30:
            continue

        # Only generate automatic alerts for <= 14 days generally, or <= 30 days for saved/tracked scholarships
        if days_left > 14 and s.id not in priority_ids:
            continue

        if days_left <= 3:
            bucket = "Urgent (<= 3 days)"
            severity = "urgent"
        elif days_left <= 7:
            bucket = "Soon (<= 7 days)"
            severity = "warning"
        else:
            bucket = "Upcoming"
            severity = "info"

        title = f"{bucket}: {s.scholarship_name}"
        if (s.id, title) in existing_keys:
            continue

        message = (
            f"Application deadline for '{s.scholarship_name}' ({s.provider.provider_name if s.provider else 'Verified Provider'}) "
            f"is {s.application_deadline.isoformat()} ({days_left} day(s) remaining)."
        )
        notif = Notification(
            user_id=user_id,
            scholarship_id=s.id,
            title=title[:250],
            message=message,
            notification_type=NotificationType.DEADLINE_REMINDER.value,
            severity=severity,
            is_read=False,
            due_date=s.application_deadline,
        )
        db.add(notif)
        created.append(notif)

    if created:
        db.flush()
    return created
