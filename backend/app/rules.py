from datetime import datetime
from zoneinfo import ZoneInfo


def percent_complete(completed_lessons: int, total_lessons: int) -> int:
    if total_lessons <= 0:
        return 0
    return (completed_lessons * 100 + total_lessons // 2) // total_lessons


def course_complete(completed_lessons: int, total_lessons: int) -> bool:
    return completed_lessons * 5 >= total_lessons * 4


def inactive_days(last_activity: datetime | None, enrolled_at: datetime, now: datetime, timezone: ZoneInfo) -> int:
    base = last_activity if last_activity is not None else enrolled_at
    today_local = now.astimezone(timezone).date()
    base_local = base.astimezone(timezone).date()
    return max(0, (today_local - base_local).days)


def course_status(completed: bool, inactive: int) -> str:
    if completed:
        return "completed"
    if inactive > 3:
        return "at_risk"
    return "on_track"


def learner_status(
    enrollments: list,
    latest_activity: datetime | None,
    now: datetime,
    timezone: ZoneInfo,
    is_current_member: bool = True,
) -> str:
    if not is_current_member:
        return "former_member"
    if not enrollments:
        return "not_started"
    if all(item["completed"] for item in enrollments):
        return "completed"
    latest = latest_activity
    enrollment_dates = [item["enrolled_at"] for item in enrollments]
    latest_enrollment = max(enrollment_dates) if enrollment_dates else None
    if latest is None:
        latest = latest_enrollment
    elif latest_enrollment is not None and latest_enrollment > latest:
        latest = latest_enrollment
    if latest is None:
        return "on_track"
    today_local = now.astimezone(timezone).date()
    latest_local = latest.astimezone(timezone).date()
    if (today_local - latest_local).days > 3:
        return "at_risk"
    return "on_track"
    if not enrollments:
        return "not_started"
    if all(item["completed"] for item in enrollments):
        return "completed"
    latest = latest_activity
    enrollment_dates = [item["enrolled_at"] for item in enrollments]
    latest_enrollment = max(enrollment_dates) if enrollment_dates else None
    if latest is None:
        latest = latest_enrollment
    elif latest_enrollment is not None and latest_enrollment > latest:
        latest = latest_enrollment
    if latest is None:
        return "on_track"
    today_local = now.astimezone(timezone).date()
    latest_local = latest.astimezone(timezone).date()
    if (today_local - latest_local).days > 3:
        return "at_risk"
    return "on_track"


def active_days(last_activity: datetime | None, enrolled_at: datetime) -> int:
    return 1 if last_activity is not None or enrolled_at is not None else 0


def active_day_dates(events: list[datetime], now: datetime, timezone: ZoneInfo) -> list[str]:
    today = now.astimezone(timezone).date()
    start = today.fromordinal(today.toordinal() - 6)
    dates = {
        occurred.astimezone(timezone).date()
        for occurred in events
        if start <= occurred.astimezone(timezone).date() <= today
    }
    return sorted(day.isoformat() for day in dates)


def prerequisites_complete(
    prerequisites: set[str],
    completed_course_ids: set[str],
) -> bool:
    return all(course_id in completed_course_ids for course_id in prerequisites)


def completed_course_set(
    enrollments: list,
    course_complete_func,
    submitted_certificate_course_ids: set[str] | None = None,
) -> set[str]:
    completed = {
        enrollment.course_id
        for enrollment in enrollments
        if course_complete_func(enrollment)
    }
    completed.update(submitted_certificate_course_ids or set())
    return completed


def skill_earned_at_center(
    completed_course_ids: set[str],
    course_skills: dict[str, set[str]],
) -> set[str]:
    earned = set()
    for course_id in completed_course_ids:
        earned.update(course_skills.get(course_id, set()))
    return earned


def recommend_next(
    unearned_goals: set[str],
    candidates: set[str],
    enrolled_course_ids: set[str],
    eligible_course_ids: set[str],
    course_goals: dict[str, set[str]],
    completions: dict[str, float],
    course_titles: dict[str, str],
    downstream_goals: dict[str, set[str]],
) -> dict:
    if not unearned_goals:
        return {
            "action": "none",
            "course_id": None,
            "course_title": None,
            "reason": "All goals earned",
        }

    incomplete = candidates
    continue_ids = (
        incomplete & enrolled_course_ids & eligible_course_ids
    )
    if continue_ids:
        course_id = sorted(
            continue_ids,
            key=lambda cid: (-completions.get(cid, 0), cid),
        )[0]
        goal = sorted(course_goals.get(course_id, unearned_goals))[0]
        return {
            "action": "continue",
            "course_id": course_id,
            "course_title": course_titles[course_id],
            "reason": f"Continue {course_titles[course_id]} toward {goal}.",
        }

    enroll_ids = incomplete - enrolled_course_ids
    enroll_ids &= eligible_course_ids
    if enroll_ids:
        course_id = sorted(
            enroll_ids,
            key=lambda cid: (-len(downstream_goals.get(cid, set()) & unearned_goals), cid),
        )[0]
        reached = downstream_goals.get(course_id, set()) & unearned_goals
        goal = sorted(reached)[0] if reached else sorted(unearned_goals)[0]
        return {
            "action": "enroll",
            "course_id": course_id,
            "course_title": course_titles[course_id],
            "reason": f"{course_titles[course_id]} is your first step toward {goal}.",
        }

    return {
        "action": "none",
        "course_id": None,
        "course_title": None,
        "reason": "Complete the remaining prerequisites to unlock your goals.",
    }
