from collections import defaultdict, deque
from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from .clock import now
from .config import Settings
from .repository import Repository
from .rules import (
    active_day_dates,
    course_complete,
    course_status,
    inactive_days,
    learner_status,
    percent_complete,
)


class ServiceError(Exception):
    def __init__(self, code: str, message: str, status_code: int):
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class Services:
    def __init__(self, session: Session, settings: Settings):
        self.session = session
        self.repo = Repository(session)
        self.settings = settings
        self.timezone = ZoneInfo(settings.app_timezone)
        self.now = now(settings)
        self.catalog = self.repo.catalog()
        self.course_map = {course.id: course for course in self.catalog["courses"]}
        self.prerequisites = defaultdict(set)
        for course_id, prerequisite_id in self.catalog["prerequisites"]:
            self.prerequisites[course_id].add(prerequisite_id)
        self.course_skills = defaultdict(set)
        for course_id, skill_id in self.catalog["course_skills"]:
            self.course_skills[course_id].add(skill_id)

    def _course_complete(self, enrollment) -> bool:
        course = self.course_map[enrollment.course_id]
        return course_complete(enrollment.completed_lessons, course.total_lessons)

    def completed_set(self, learner_id: str, center_id: str, enrollments: list | None = None) -> set[str]:
        scoped = enrollments if enrollments is not None else self.repo.get_enrollments(learner_id, center_id)
        completed = {
            enrollment.course_id
            for enrollment in scoped
            if self._course_complete(enrollment)
        }
        completed.update(self.repo.submitted_certificate_course_ids(learner_id, center_id))
        return completed

    def earned_skills(self, learner_id: str, enrollments: list, center_id: str | None = None) -> set[str]:
        completed = set()
        for enrollment in enrollments:
            if self._course_complete(enrollment):
                completed.add(enrollment.course_id)
        if center_id is not None:
            completed.update(self.repo.submitted_certificate_course_ids(learner_id, center_id))
        earned = set()
        for course_id in completed:
            earned.update(self.course_skills[course_id])
        return earned

    def _is_eligible(self, learner_id: str, course_id: str, completed_set: set[str]) -> bool:
        return all(prerequisite in completed_set for prerequisite in self.prerequisites[course_id])

    def _latest_activity(self, events: list, enrollments: list) -> datetime | None:
        candidates = [event.occurred_at for event in events]
        candidates.extend(enrollment.enrolled_at for enrollment in enrollments)
        return max(candidates, default=None)

    def _candidate_set(self, unearned_goals: set[str]) -> set[str]:
        starts = {
            course_id
            for course_id, skills in self.course_skills.items()
            if skills & unearned_goals
        }
        candidates = set(starts)
        stack = list(starts)
        while stack:
            course_id = stack.pop()
            for prerequisite in self.prerequisites[course_id]:
                if prerequisite not in candidates:
                    candidates.add(prerequisite)
                    stack.append(prerequisite)
        return candidates

    def recommend(self, learner_id: str, center_id: str, enrollments: list, completed_set: set[str]) -> dict:
        membership = self.repo.get_membership_for_center(learner_id, center_id)
        if membership is not None and membership.end_at is not None:
            latest_end = max(
                (item.end_at for item in self.repo.get_memberships(learner_id) if item.center_id == center_id and item.end_at is not None),
                default=None,
            )
            current = self.repo.get_current_membership(learner_id)
            if latest_end is not None and (current is None or current.center_id != center_id):
                return {"action": "none", "course_id": None, "course_title": None, "reason": "Learner has left this center"}

        goals = set(self.repo.get_goals(learner_id))
        earned = self.earned_skills(learner_id, enrollments, center_id)
        unearned = goals - earned
        if not unearned:
            return {"action": "none", "course_id": None, "course_title": None, "reason": "All goals earned"}

        candidates = self._candidate_set(unearned)
        incomplete = {
            course_id for course_id in candidates
            if course_id not in completed_set
        }
        enrolled_ids = {enrollment.course_id for enrollment in enrollments}

        continue_ids = [
            course_id for course_id in incomplete
            if course_id in enrolled_ids and self._is_eligible(learner_id, course_id, completed_set)
        ]
        if continue_ids:
            course_id = sorted(
                continue_ids,
                key=lambda cid: (
                    -(
                        next(enrollment.completed_lessons for enrollment in enrollments if enrollment.course_id == cid)
                        / self.course_map[cid].total_lessons
                    ),
                    cid,
                ),
            )[0]
            course = self.course_map[course_id]
            reached = sorted(self.course_skills[course_id] & unearned)
            goal = reached[0] if reached else sorted(unearned)[0]
            return {"action": "continue", "course_id": course_id, "course_title": course.title, "reason": f"Continue {course.title} toward {goal}."}

        enroll_ids = [
            course_id for course_id in incomplete
            if course_id not in enrolled_ids and self._is_eligible(learner_id, course_id, completed_set)
        ]
        if enroll_ids:
            course_id = sorted(
                enroll_ids,
                key=lambda cid: (-len(self._downstream_goals(cid, unearned)), cid),
            )[0]
            course = self.course_map[course_id]
            reached = sorted(self._downstream_goals(course_id, unearned))
            goal = reached[0] if reached else sorted(unearned)[0]
            return {"action": "enroll", "course_id": course_id, "course_title": course.title, "reason": f"{course.title} is your first step toward {goal}."}
        return {"action": "none", "course_id": None, "course_title": None, "reason": "Complete the remaining prerequisites to unlock your goals."}

    def _downstream_goals(self, course_id: str, unearned_goals: set[str]) -> set[str]:
        reached = set()
        stack = [course_id]
        seen = set()
        while stack:
            current = stack.pop()
            if current in seen:
                continue
            seen.add(current)
            reached.update(self.course_skills[current] & unearned_goals)
            for dependent, prereqs in self.prerequisites.items():
                if current in prereqs:
                    stack.append(dependent)
        return reached

    def list_students(self, center_id: str) -> list[dict]:
        learner_ids = self.repo.learner_ids_in_center(center_id)
        learners = self.repo.learners_by_ids(learner_ids)
        enrollments = self.repo.enrollments_for_learners(learner_ids, center_id)
        events = self.repo.events_for_learners(learner_ids, center_id)
        by_enrollment = defaultdict(list)
        by_event = defaultdict(list)
        for enrollment in enrollments:
            by_enrollment[enrollment.learner_id].append(enrollment)
        for event in events:
            by_event[event.learner_id].append(event)

        result = []
        for learner in learners:
            scoped_enrollments = by_enrollment[learner.id]
            scoped_events = by_event[learner.id]
            memberships = [item for item in self.repo.get_memberships(learner.id) if item.center_id == center_id]
            current = next((item for item in memberships if item.end_at is None), None)
            left_at = max((item.end_at for item in memberships if item.end_at is not None), default=None)

            if current is None:
                status = "former_member"
                inactive = 0
            else:
                latest_event = max((event.occurred_at for event in scoped_events), default=None)
                statuses = [{"completed": self._course_complete(item), "enrolled_at": item.enrolled_at} for item in scoped_enrollments]
                status = learner_status(statuses, latest_event, self.now, self.timezone)
                latest = latest_event or max((item.enrolled_at for item in scoped_enrollments), default=None)
                latest_enrollment = max((item.enrolled_at for item in scoped_enrollments), default=None)
                if latest_event is not None and latest_enrollment is not None:
                    latest = max(latest_event, latest_enrollment)
                inactive = inactive_days(latest, latest or self.now, self.now, self.timezone) if latest else 0

            active_dates = active_day_dates([event.occurred_at for event in scoped_events], self.now, self.timezone)
            stuck = None
            incomplete = [item for item in scoped_enrollments if not self._course_complete(item)]
            if incomplete:
                oldest = min(incomplete, key=lambda item: (
                    max((event.occurred_at for event in scoped_events if event.course_id == item.course_id), default=item.enrolled_at),
                    item.course_id,
                ))
                course = self.course_map[oldest.course_id]
                stuck = {
                    "course_id": course.id,
                    "title": course.title,
                    "percent": percent_complete(oldest.completed_lessons, course.total_lessons),
                }

            result.append({
                "id": learner.id,
                "name": learner.name,
                "status": status,
                "inactive_days": None if status == "former_member" else inactive,
                "active_days_7": len(active_dates),
                "stuck_course": stuck,
                "is_current_member": current is not None,
                "left_at": left_at,
            })

        rank = {"at_risk": 0, "not_started": 1, "on_track": 2, "completed": 3, "former_member": 4}
        result.sort(key=lambda item: (
            rank[item["status"]],
            -(item["inactive_days"] or 0) if item["status"] == "at_risk" else 0,
            item["name"],
        ))
        return result

    def _shortest_chain(self, course_id: str) -> list[str]:
        queue = deque([[course_id]])
        seen = set()
        while queue:
            chain = queue.popleft()
            current = chain[-1]
            if current in seen:
                continue
            seen.add(current)
            prereqs = sorted(self.prerequisites[current])
            if not prereqs:
                return list(reversed(chain))
            for prerequisite in prereqs:
                queue.append(chain + [prerequisite])
        return [course_id]

    def build_detail(self, learner_id: str, center_id: str) -> dict:
        learner = self.repo.get_scoped_learner(learner_id, center_id)
        if learner is None:
            raise ServiceError("not_found", "Learner not found", 404)
        enrollments = self.repo.get_enrollments(learner_id, center_id)
        events = self.repo.get_events(learner_id, center_id)
        memberships = [item for item in self.repo.get_memberships(learner_id) if item.center_id == center_id]
        current = next((item for item in memberships if item.end_at is None), None)
        left_at = max((item.end_at for item in memberships if item.end_at is not None), default=None)

        completed_set = self.completed_set(learner_id, center_id, enrollments)
        earned = self.earned_skills(learner_id, enrollments, center_id)
        goals = self.repo.get_goals(learner_id)
        latest_event = max((event.occurred_at for event in events), default=None)
        enrollment_statuses = [{"completed": self._course_complete(item), "enrolled_at": item.enrolled_at} for item in enrollments]
        if current is None:
            status = "former_member"
        else:
            status = learner_status(enrollment_statuses, latest_event, self.now, self.timezone)

        course_rows = []
        for enrollment in enrollments:
            course = self.course_map[enrollment.course_id]
            completed = self._course_complete(enrollment)
            course_events = [event.occurred_at for event in events if event.course_id == enrollment.course_id]
            last_active = max(course_events, default=None)
            inactive = inactive_days(last_active, enrollment.enrolled_at, self.now, self.timezone)
            course_rows.append({
                "course_id": course.id,
                "title": course.title,
                "percent": percent_complete(enrollment.completed_lessons, course.total_lessons),
                "completed_lessons": enrollment.completed_lessons,
                "total_lessons": course.total_lessons,
                "status": "completed" if completed else course_status(False, inactive),
                "inactive_days": inactive,
                "enrolled_at": enrollment.enrolled_at,
                "last_active_at": last_active,
            })
        course_rows.sort(key=lambda row: row["course_id"])

        submitted = self.repo.get_submitted_certificates(learner_id, center_id)
        certificates_used = []
        for certificate, submission in submitted:
            course = self.course_map[certificate.course_id]
            certificates_used.append({
                "course_id": course.id,
                "course_title": course.title,
                "issued_at": certificate.issued_at,
                "submitted_at": submission.submitted_at,
            })

        goal_paths = []
        for goal in sorted(goals):
            teaching = [course_id for course_id, skills in self.course_skills.items() if goal in skills]
            if teaching:
                completed_teaching = [course_id for course_id in teaching if course_id in completed_set]
                chosen = min(completed_teaching) if completed_teaching else min(teaching)
            else:
                chosen = "c1"
            chain = self._shortest_chain(chosen)
            steps = []
            for course_id in chain:
                course = self.course_map[course_id]
                enrollment = next((item for item in enrollments if item.course_id == course_id), None)
                direct_completed = enrollment is not None and self._course_complete(enrollment)
                via_certificate = course_id in self.repo.submitted_certificate_course_ids(learner_id, center_id) and not direct_completed
                if direct_completed or via_certificate:
                    state = "completed"
                elif enrollment is not None:
                    state = "in_progress"
                elif self._is_eligible(learner_id, course_id, completed_set):
                    state = "available"
                else:
                    state = "locked"
                missing = []
                if state not in ("completed", "available") and enrollment is None:
                    missing = [
                        {"course_id": prerequisite, "title": self.course_map[prerequisite].title}
                        for prerequisite in sorted(self.prerequisites[course_id])
                        if prerequisite not in completed_set
                    ]
                steps.append({
                    "course_id": course_id,
                    "title": course.title,
                    "state": state,
                    "missing_prerequisites": missing,
                    "via_certificate": via_certificate,
                })
            goal_paths.append({"goal": goal, "steps": steps})

        return {
            "id": learner.id,
            "name": learner.name,
            "as_of_date": self.now.astimezone(self.timezone).date().isoformat(),
            "status": status,
            "is_current_member": current is not None,
            "left_at": left_at,
            "certificates_used": certificates_used,
            "goals": [{"skill": goal, "earned": goal in earned} for goal in sorted(goals)],
            "earned_skills": sorted(earned),
            "active_days_7": len(active_day_dates([event.occurred_at for event in events], self.now, self.timezone)),
            "courses": course_rows,
            "recommendation": self.recommend(learner_id, center_id, enrollments, completed_set),
            "goal_paths": goal_paths,
        }

    def list_learners(self) -> list[dict]:
        return [{"id": learner.id, "name": learner.name} for learner in self.repo.list_learners()]

    def build_profile(self, learner_id: str) -> dict:
        learner = self.repo.get_learner(learner_id)
        if learner is None:
            raise ServiceError("not_found", "Learner not found", 404)
        memberships = self.repo.get_memberships(learner_id)
        centers = self.repo.get_centers([item.center_id for item in memberships])
        current = next((item for item in memberships if item.end_at is None), None)
        enrollments = self.repo.get_enrollments(learner_id)
        events = self.repo.get_events(learner_id)
        by_enrollment = defaultdict(list)
        by_event = defaultdict(list)
        for enrollment in enrollments:
            by_enrollment[enrollment.center_id].append(enrollment)
        for event in events:
            by_event[event.center_id].append(event)

        center_blocks = []
        for center_id in sorted(by_enrollment):
            center = centers[center_id]
            is_current = current is not None and current.center_id == center_id
            course_rows = []
            for enrollment in sorted(by_enrollment[center_id], key=lambda item: item.course_id):
                course = self.course_map[enrollment.course_id]
                completed = self._course_complete(enrollment)
                course_events = [
                    event.occurred_at
                    for event in by_event[center_id]
                    if event.course_id == enrollment.course_id
                ]
                last_active = max(course_events, default=None)
                if is_current:
                    last = max(
                        [last_active, enrollment.enrolled_at] if last_active is not None else [enrollment.enrolled_at]
                    )
                    inactive = inactive_days(last, enrollment.enrolled_at, self.now, self.timezone)
                    status = "completed" if completed else course_status(False, inactive)
                else:
                    status = "completed" if completed else "incomplete"
                course_rows.append({
                    "course_id": course.id,
                    "title": course.title,
                    "percent": percent_complete(enrollment.completed_lessons, course.total_lessons),
                    "completed_lessons": enrollment.completed_lessons,
                    "total_lessons": course.total_lessons,
                    "enrolled_at": enrollment.enrolled_at,
                    "last_active_at": last_active,
                    "status": status,
                })
            center_blocks.append({
                "center_id": center.id,
                "center_name": center.name,
                "is_current": is_current,
                "courses": course_rows,
            })

        wallet = []
        wallet_rows = self.repo.get_wallet_certificates(learner_id)
        for certificate, issuing_center, submission in wallet_rows:
            course = self.course_map[certificate.course_id]
            wallet.append({
                "code": certificate.code,
                "course_id": course.id,
                "course_title": course.title,
                "issued_at": certificate.issued_at,
                "issued_by_center": {"id": issuing_center.id, "name": issuing_center.name},
                "submitted_to_current_center": submission is not None,
                "submitted_at": submission.submitted_at if submission is not None else None,
            })

        earned_union = set()
        center_ids = {enrollment.center_id for enrollment in enrollments}
        for center_id in center_ids:
            earned_union.update(self.earned_skills(learner_id, by_enrollment[center_id], center_id))
        goals = set(self.repo.get_goals(learner_id))
        return {
            "learner": {"id": learner.id, "name": learner.name},
            "as_of_date": self.now.astimezone(self.timezone).date().isoformat(),
            "goals": [{"skill": goal, "earned": goal in earned_union} for goal in sorted(goals)],
            "earned_skills": sorted(earned_union),
            "current_center": (
                {"id": centers[current.center_id].id, "name": centers[current.center_id].name}
                if current is not None
                else None
            ),
            "memberships": [
                {
                    "center_id": item.center_id,
                    "center_name": centers[item.center_id].name,
                    "start_at": item.start_at,
                    "end_at": item.end_at,
                    "is_current": item.end_at is None,
                }
                for item in memberships
            ],
            "centers": center_blocks,
            "certificates": wallet,
        }
