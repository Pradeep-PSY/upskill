from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import (
    ActivityEvent,
    Center,
    Coach,
    CenterMembership,
    Course,
    CoursePrerequisite,
    CourseSkill,
    Enrollment,
    Learner,
    LearnerGoal,
)


class Repository:
    def __init__(self, session: Session):
        self.session = session

    def get_coach(self, coach_id: str) -> tuple[Coach, Center] | None:
        row = self.session.execute(
            select(Coach, Center)
            .join(Center, Center.id == Coach.center_id)
            .where(Coach.id == coach_id)
        ).first()
        return row if row else None

    def list_coaches(self) -> list[tuple[Coach, Center]]:
        return list(self.session.execute(
            select(Coach, Center).join(Center, Center.id == Coach.center_id).order_by(Coach.id)
        ).all())

    def learner_ids_in_center(self, center_id: str) -> list[str]:
        rows = self.session.execute(
            select(CenterMembership.learner_id)
            .where(
                CenterMembership.center_id == center_id,
                CenterMembership.end_at.is_(None),
            )
            .order_by(CenterMembership.learner_id)
        ).all()
        return [row[0] for row in rows]

    def get_scoped_learner(self, learner_id: str, center_id: str) -> Learner | None:
        return self.session.execute(
            select(Learner)
            .join(CenterMembership, CenterMembership.learner_id == Learner.id)
            .where(
                Learner.id == learner_id,
                CenterMembership.center_id == center_id,
                CenterMembership.end_at.is_(None),
            )
        ).scalar_one_or_none()

    def catalog(self) -> dict:
        courses = list(self.session.execute(select(Course).order_by(Course.id)).scalars())
        prereqs = list(self.session.execute(select(CoursePrerequisite)).scalars())
        course_skills = list(self.session.execute(select(CourseSkill)).scalars())
        goals = list(self.session.execute(select(LearnerGoal)).scalars())
        return {
            "courses": courses,
            "prerequisites": [(row.course_id, row.prerequisite_id) for row in prereqs],
            "course_skills": [(row.course_id, row.skill_id) for row in course_skills],
            "goals": goals,
        }

    def enrollments_for_learners(self, learner_ids: list[str]) -> list[Enrollment]:
        if not learner_ids:
            return []
        return list(self.session.execute(
            select(Enrollment)
            .where(Enrollment.learner_id.in_(learner_ids))
            .order_by(Enrollment.learner_id, Enrollment.course_id)
        ).scalars())

    def events_for_learners(self, learner_ids: list[str]) -> list[ActivityEvent]:
        if not learner_ids:
            return []
        return list(self.session.execute(
            select(ActivityEvent)
            .where(ActivityEvent.learner_id.in_(learner_ids))
            .order_by(ActivityEvent.learner_id, ActivityEvent.occurred_at)
        ).scalars())

    def learners_by_ids(self, learner_ids: list[str]) -> list[Learner]:
        if not learner_ids:
            return []
        return list(self.session.execute(
            select(Learner).where(Learner.id.in_(learner_ids)).order_by(Learner.id)
        ).scalars())

    def get_goals(self, learner_id: str) -> list[str]:
        rows = self.session.execute(
            select(LearnerGoal.skill_id)
            .where(LearnerGoal.learner_id == learner_id)
            .order_by(LearnerGoal.skill_id)
        ).all()
        return [row[0] for row in rows]

    def get_enrollments(self, learner_id: str) -> list[Enrollment]:
        return list(self.session.execute(
            select(Enrollment)
            .where(Enrollment.learner_id == learner_id)
            .order_by(Enrollment.course_id)
        ).scalars())

    def get_events(self, learner_id: str) -> list[ActivityEvent]:
        return list(self.session.execute(
            select(ActivityEvent)
            .where(ActivityEvent.learner_id == learner_id)
            .order_by(ActivityEvent.occurred_at)
        ).scalars())

    def get_course(self, course_id: str) -> Course | None:
        return self.session.execute(select(Course).where(Course.id == course_id)).scalar_one_or_none()

    def get_enrollment(self, learner_id: str, course_id: str) -> Enrollment | None:
        return self.session.execute(
            select(Enrollment).where(
                Enrollment.learner_id == learner_id,
                Enrollment.course_id == course_id,
            )
        ).scalar_one_or_none()

    def add_enrollment(self, learner_id: str, course_id: str, enrolled_at, completed_lessons: int = 0) -> None:
        self.session.add(Enrollment(
            learner_id=learner_id,
            course_id=course_id,
            enrolled_at=enrolled_at,
            completed_lessons=completed_lessons,
        ))
