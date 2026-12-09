from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import (
    ActivityEvent,
    Center,
    Certificate,
    CertificateSubmission,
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

    def list_learners(self) -> list[Learner]:
        return list(self.session.execute(
            select(Learner).order_by(Learner.id)
        ).scalars())

    def get_learner(self, learner_id: str) -> Learner | None:
        return self.session.execute(
            select(Learner).where(Learner.id == learner_id)
        ).scalar_one_or_none()

    def get_center(self, center_id: str) -> Center | None:
        return self.session.execute(
            select(Center).where(Center.id == center_id)
        ).scalar_one_or_none()

    def get_centers(self, center_ids: list[str]) -> dict[str, Center]:
        if not center_ids:
            return {}
        rows = self.session.execute(
            select(Center).where(Center.id.in_(set(center_ids)))
        ).scalars()
        return {center.id: center for center in rows}

    def learner_ids_in_center(self, center_id: str) -> list[str]:
        rows = self.session.execute(
            select(CenterMembership.learner_id)
            .where(
                CenterMembership.center_id == center_id,
            )
            .distinct()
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
            )
            .distinct()
        ).scalar_one_or_none()

    def get_memberships(self, learner_id: str) -> list[CenterMembership]:
        return list(self.session.execute(
            select(CenterMembership)
            .where(CenterMembership.learner_id == learner_id)
            .order_by(CenterMembership.start_at.desc())
        ).scalars())

    def get_membership_for_center(self, learner_id: str, center_id: str) -> CenterMembership | None:
        return self.session.execute(
            select(CenterMembership)
            .where(
                CenterMembership.learner_id == learner_id,
                CenterMembership.center_id == center_id,
            )
            .order_by(CenterMembership.start_at.desc())
        ).scalar_one_or_none()

    def get_current_membership(self, learner_id: str) -> CenterMembership | None:
        return self.session.execute(
            select(CenterMembership).where(
                CenterMembership.learner_id == learner_id,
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

    def enrollments_for_learners(self, learner_ids: list[str], center_id: str) -> list[Enrollment]:
        if not learner_ids:
            return []
        return list(self.session.execute(
            select(Enrollment)
            .where(
                Enrollment.learner_id.in_(learner_ids),
                Enrollment.center_id == center_id,
            )
            .order_by(Enrollment.learner_id, Enrollment.course_id)
        ).scalars())

    def events_for_learners(self, learner_ids: list[str], center_id: str) -> list[ActivityEvent]:
        if not learner_ids:
            return []
        return list(self.session.execute(
            select(ActivityEvent)
            .where(
                ActivityEvent.learner_id.in_(learner_ids),
                ActivityEvent.center_id == center_id,
            )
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

    def get_enrollments(self, learner_id: str, center_id: str | None = None) -> list[Enrollment]:
        statement = select(Enrollment).where(Enrollment.learner_id == learner_id)
        if center_id is not None:
            statement = statement.where(Enrollment.center_id == center_id)
        return list(self.session.execute(
            statement.order_by(Enrollment.course_id)
        ).scalars())

    def get_events(self, learner_id: str, center_id: str | None = None) -> list[ActivityEvent]:
        statement = select(ActivityEvent).where(ActivityEvent.learner_id == learner_id)
        if center_id is not None:
            statement = statement.where(ActivityEvent.center_id == center_id)
        return list(self.session.execute(
            statement.order_by(ActivityEvent.occurred_at)
        ).scalars())

    def get_course(self, course_id: str) -> Course | None:
        return self.session.execute(select(Course).where(Course.id == course_id)).scalar_one_or_none()

    def get_enrollment(self, learner_id: str, course_id: str, center_id: str) -> Enrollment | None:
        return self.session.execute(
            select(Enrollment).where(
                Enrollment.learner_id == learner_id,
                Enrollment.course_id == course_id,
                Enrollment.center_id == center_id,
            )
        ).scalar_one_or_none()

    def add_enrollment(self, learner_id: str, center_id: str, course_id: str, enrolled_at, completed_lessons: int = 0) -> None:
        self.session.add(Enrollment(
            learner_id=learner_id,
            center_id=center_id,
            course_id=course_id,
            enrolled_at=enrolled_at,
            completed_lessons=completed_lessons,
        ))

    def submitted_certificate_course_ids(self, learner_id: str, center_id: str) -> set[str]:
        rows = self.session.execute(
            select(Certificate.course_id)
            .join(CertificateSubmission, CertificateSubmission.certificate_id == Certificate.id)
            .where(
                Certificate.learner_id == learner_id,
                CertificateSubmission.center_id == center_id,
            )
            .distinct()
        ).all()
        return {row[0] for row in rows}

    def get_submitted_certificates(self, learner_id: str, center_id: str) -> list[tuple[Certificate, CertificateSubmission]]:
        return list(self.session.execute(
            select(Certificate, CertificateSubmission)
            .join(CertificateSubmission, CertificateSubmission.certificate_id == Certificate.id)
            .where(
                Certificate.learner_id == learner_id,
                CertificateSubmission.center_id == center_id,
            )
            .order_by(Certificate.course_id)
        ).all())

    def get_wallet_certificates(self, learner_id: str) -> list[tuple[Certificate, Center, CertificateSubmission | None]]:
        current = self.get_current_membership(learner_id)
        current_center_id = current.center_id if current else None
        rows = list(self.session.execute(
            select(Certificate, Center)
            .join(Center, Center.id == Certificate.issued_by_center_id)
            .where(Certificate.learner_id == learner_id)
            .order_by(Certificate.issued_at, Certificate.code)
        ).all())
        submissions = {}
        if current_center_id is not None:
            certificate_ids = [certificate.id for certificate, _ in rows]
            if certificate_ids:
                submissions = {
                    submission.certificate_id: submission
                    for submission in self.session.execute(
                        select(CertificateSubmission).where(
                            CertificateSubmission.center_id == current_center_id,
                            CertificateSubmission.certificate_id.in_(certificate_ids),
                        )
                    ).scalars()
                }
        return [
            (certificate, issuing_center, submissions.get(certificate.id))
            for certificate, issuing_center in rows
        ]

    def find_certificate(self, learner_id: str, code: str) -> Certificate | None:
        return self.session.execute(
            select(Certificate).where(
                Certificate.learner_id == learner_id,
                Certificate.code == code,
            )
        ).scalar_one_or_none()

    def get_submission(self, certificate_id: int, center_id: str) -> CertificateSubmission | None:
        return self.session.execute(
            select(CertificateSubmission).where(
                CertificateSubmission.certificate_id == certificate_id,
                CertificateSubmission.center_id == center_id,
            )
        ).scalar_one_or_none()

    def add_submission(self, certificate_id: int, center_id: str, submitted_at) -> None:
        self.session.add(CertificateSubmission(
            certificate_id=certificate_id,
            center_id=center_id,
            submitted_at=submitted_at,
        ))
