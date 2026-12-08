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
        self.earned_cache: dict[str, set[str]] = {}

    def _course_complete(self, enrollment) -> bool:
        course = self.course_map[enrollment.course_id]
        return course_complete(enrollment.completed_lessons, course.total_lessons)

    def earned_skills(self, learner_id: str, enrollments: list) -> set[str]:
        earned = set()
        for enrollment in enrollments:
            if self._course_complete(enrollment):
                earned.update(self.course_skills[enrollment.course_id])
        return earned

    def _is_eligible(self, learner_id: str, course_id: str, enrollments: list) -> bool:
        completed_ids = {
            enrollment.course_id
            for enrollment in enrollments
            if self._course_complete(enrollment)
        }
        return all(prerequisite in completed_ids for prerequisite in self.prerequisites[course_id])

    def _latest_activity(self, events: list, enrollments: list) -> datetime | None:
        candidates = [event.occurred_at for event in events]
        candidates.extend(enrollment.enrolled_at for enrollment in enrollments)
        return max(candidates) if candidates else None

    def list_students(self, center_id: str) -> list[dict]:
        learner_ids = self.repo.learner_ids_in_center(center_id)
        learners = self.repo.learners_by_ids(learner_ids)
        enrollments = self.repo.enrollments_for_learners(learner_ids)
        events = self.repo.events_for_learners(learner_ids)

        by_learner_enrollments = defaultdict(list)
        for enrollment in enrollments:
            by_learner_enrollments[enrollment.learner_id].append(enrollment)
        by_learner_events = defaultdict(list)
        for event in events:
            by_learner_events[event.learner_id].append(event)

        result = []
        for learner in learners:
            learner_enrollments = by_learner_enrollments[learner.id]
            learner_events = by_learner_events[learner.id]
            enrollment_statuses = [
                {"completed": self._course_complete(enrollment), "enrolled_at": enrollment.enrolled_at}
                for enrollment in learner_enrollments
            ]
            latest_activity = max(
                [event.occurred_at for event in learner_events],
                default=None,
            )
            status = learner_status(
                enrollment_statuses,
                latest_activity,
                self.now,
                self.timezone,
            )

            if not learner_enrollments:
                inactive = None
            else:
                latest = latest_activity
                latest_enrollment = max(
                    (enrollment.enrolled_at for enrollment in learner_enrollments),
                    default=None,
                )
                if latest is None:
                    latest = latest_enrollment
                elif latest_enrollment is not None and latest_enrollment > latest:
                    latest = latest_enrollment
                inactive = inactive_days(latest, latest_enrollment or latest, self.now, self.timezone) if latest else None

            active_dates = active_day_dates(
                [event.occurred_at for event in learner_events],
                self.now,
                self.timezone,
            )

            stuck = None
            incomplete = [
                enrollment for enrollment in learner_enrollments
                if not self._course_complete(enrollment)
            ]
            if incomplete:
                course_last = {}
                for enrollment in incomplete:
                    activity = [
                        event.occurred_at for event in learner_events
                        if event.course_id == enrollment.course_id
                    ]
                    course_last[enrollment.course_id] = max(
                        activity,
                        default=enrollment.enrolled_at,
                    )
                oldest_id = min(
                    (enrollment.course_id for enrollment in incomplete),
                    key=lambda course_id: (course_last[course_id], course_id),
                )
                course = self.course_map[oldest_id]
                enrollment = next(item for item in incomplete if item.course_id == oldest_id)
                stuck = {
                    "course_id": course.id,
                    "title": course.title,
                    "percent": percent_complete(
                        enrollment.completed_lessons,
                        course.total_lessons,
                    ),
                }

            result.append({
                "id": learner.id,
                "name": learner.name,
                "status": status,
                "inactive_days": inactive,
                "active_days_7": len(active_dates),
                "stuck_course": stuck,
            })

        rank = {"at_risk": 0, "not_started": 1, "on_track": 2, "completed": 3}
        result.sort(key=lambda item: (
            rank[item["status"]],
            -(item["inactive_days"] or 0) if item["status"] == "at_risk" else 0,
            item["name"],
        ))
        return result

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

    def recommend(self, learner_id: str, enrollments: list) -> dict:
        goals = set(self.repo.get_goals(learner_id))
        earned = self.earned_skills(learner_id, enrollments)
        unearned = goals - earned
        if not unearned:
            return {
                "action": "none",
                "course_id": None,
                "course_title": None,
                "reason": "All goals earned",
            }

        candidates = self._candidate_set(unearned)
        enrolled_ids = {enrollment.course_id for enrollment in enrollments}
        incomplete = set()
        for course_id in candidates:
            enrollment = next(
                (item for item in enrollments if item.course_id == course_id),
                None,
            )
            if enrollment is None or not self._course_complete(enrollment):
                incomplete.add(course_id)

        continue_candidates = [
            course_id for course_id in incomplete
            if course_id in enrolled_ids
            and self._is_eligible(learner_id, course_id, enrollments)
        ]
        if continue_candidates:
            course_id = sorted(
                continue_candidates,
                key=lambda cid: (
                    -(
                        next(e.completed_lessons for e in enrollments if e.course_id == cid)
                        / self.course_map[cid].total_lessons
                    ),
                    cid,
                ),
            )[0]
            course = self.course_map[course_id]
            goals_reached = sorted(self.course_skills[course_id] & unearned)
            goal_name = goals_reached[0] if goals_reached else sorted(unearned)[0]
            return {
                "action": "continue",
                "course_id": course_id,
                "course_title": course.title,
                "reason": f"Continue {course.title} toward {goal_name}.",
            }

        enroll_candidates = [
            course_id for course_id in incomplete
            if course_id not in enrolled_ids
            and self._is_eligible(learner_id, course_id, enrollments)
        ]
        if enroll_candidates:
            def downstream(course_id: str) -> set[str]:
                reached = set()
                stack = [course_id]
                seen = set()
                while stack:
                    current = stack.pop()
                    if current in seen:
                        continue
                    seen.add(current)
                    reached.update(self.course_skills[current] & unearned)
                    for dependent, prereqs in self.prerequisites.items():
                        if current in prereqs:
                            stack.append(dependent)
                return reached

            course_id = sorted(
                enroll_candidates,
                key=lambda cid: (-len(downstream(cid)), cid),
            )[0]
            course = self.course_map[course_id]
            reached = sorted(downstream(course_id))
            goal_name = reached[0] if reached else sorted(unearned)[0]
            return {
                "action": "enroll",
                "course_id": course_id,
                "course_title": course.title,
                "reason": f"{course.title} is your first step toward {goal_name}.",
            }

        return {
            "action": "none",
            "course_id": None,
            "course_title": None,
            "reason": "Complete the remaining prerequisites to unlock your goals.",
        }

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
        learner = self.repo.get_scoped_learner(
            learner_id,
            center_id,
        )
        if learner is None:
            raise ServiceError("not_found", "Learner not found", 404)
        enrollments = self.repo.get_enrollments(learner_id)
        events = self.repo.get_events(learner_id)
        goals = self.repo.get_goals(learner_id)
        earned = self.earned_skills(learner_id, enrollments)

        enrollment_statuses = [
            {"completed": self._course_complete(enrollment), "enrolled_at": enrollment.enrolled_at}
            for enrollment in enrollments
        ]
        latest_event = max(
            (event.occurred_at for event in events),
            default=None,
        )
        status = learner_status(
            enrollment_statuses,
            latest_event,
            self.now,
            self.timezone,
        )

        active_dates = active_day_dates(
            [event.occurred_at for event in events],
            self.now,
            self.timezone,
        )
        event_dates = {
            (event.course_id): max(
                item.occurred_at
                for item in events
                if item.course_id == event.course_id
            )
            for event in events
        }

        course_rows = []
        for enrollment in enrollments:
            course = self.course_map[enrollment.course_id]
            completed = self._course_complete(enrollment)
            last_active = event_dates.get(enrollment.course_id)
            inactive = inactive_days(
                last_active,
                enrollment.enrolled_at,
                self.now,
                self.timezone,
            )
            course_rows.append({
                "course_id": course.id,
                "title": course.title,
                "percent": percent_complete(
                    enrollment.completed_lessons,
                    course.total_lessons,
                ),
                "completed_lessons": enrollment.completed_lessons,
                "total_lessons": course.total_lessons,
                "status": course_status(completed, inactive),
                "inactive_days": inactive,
                "enrolled_at": enrollment.enrolled_at,
                "last_active_at": last_active,
            })
        course_rows.sort(key=lambda row: row["course_id"])

        goal_paths = []
        for goal in sorted(goals):
            completed_courses = [
                course_id for course_id, skills in self.course_skills.items()
                if goal in skills
                and any(
                    enrollment.course_id == course_id
                    and self._course_complete(enrollment)
                    for enrollment in enrollments
                )
            ]
            if completed_courses:
                chosen = min(completed_courses)
            else:
                teaching = [
                    course_id for course_id, skills in self.course_skills.items()
                    if goal in skills
                ]
                chains = [
                    (len(self._shortest_chain(course_id)), course_id)
                    for course_id in teaching
                ]
                _, chosen = min(chains)

            chain = self._shortest_chain(chosen)
            steps = []
            for course_id in chain:
                course = self.course_map[course_id]
                enrollment = next(
                    (item for item in enrollments if item.course_id == course_id),
                    None,
                )
                if enrollment is not None and self._course_complete(enrollment):
                    state = "completed"
                elif enrollment is not None:
                    state = "in_progress"
                elif self._is_eligible(learner_id, course_id, enrollments):
                    state = "available"
                else:
                    state = "locked"
                steps.append({
                    "course_id": course_id,
                    "title": course.title,
                    "state": state,
                })
            goal_paths.append({"goal": goal, "steps": steps})

        return {
            "id": learner.id,
            "name": learner.name,
            "as_of_date": self.now.astimezone(self.timezone).date().isoformat(),
            "status": status,
            "goals": [
                {"skill": goal, "earned": goal in earned}
                for goal in sorted(goals)
            ],
            "earned_skills": sorted(earned),
            "active_days_7": len(active_day_dates(
                [event.occurred_at for event in events],
                self.now,
                self.timezone,
            )),
            "courses": course_rows,
            "recommendation": self.recommend(learner_id, enrollments),
            "goal_paths": goal_paths,
        }
