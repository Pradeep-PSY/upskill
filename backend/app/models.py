from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


class Skill(Base):
    __tablename__ = "skills"
    id: Mapped[str] = mapped_column(String, primary_key=True)


class Course(Base):
    __tablename__ = "courses"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    total_lessons: Mapped[int] = mapped_column(Integer, nullable=False)


class CourseSkill(Base):
    __tablename__ = "course_skills"
    course_id: Mapped[str] = mapped_column(String, ForeignKey("courses.id"), primary_key=True)
    skill_id: Mapped[str] = mapped_column(String, ForeignKey("skills.id"), primary_key=True)


class CoursePrerequisite(Base):
    __tablename__ = "course_prerequisites"
    course_id: Mapped[str] = mapped_column(String, ForeignKey("courses.id"), primary_key=True)
    prerequisite_id: Mapped[str] = mapped_column(String, primary_key=True)


class Learner(Base):
    __tablename__ = "learners"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)


class LearnerGoal(Base):
    __tablename__ = "learner_goals"
    learner_id: Mapped[str] = mapped_column(String, ForeignKey("learners.id"), primary_key=True)
    skill_id: Mapped[str] = mapped_column(String, ForeignKey("skills.id"), primary_key=True)


class Enrollment(Base):
    __tablename__ = "enrollments"
    learner_id: Mapped[str] = mapped_column(String, ForeignKey("learners.id"), primary_key=True)
    center_id: Mapped[str] = mapped_column(String, ForeignKey("centers.id"), primary_key=True)
    course_id: Mapped[str] = mapped_column(String, ForeignKey("courses.id"), primary_key=True)
    enrolled_at: Mapped[datetime] = mapped_column(nullable=False)
    completed_lessons: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class ActivityEvent(Base):
    __tablename__ = "activity_events"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    learner_id: Mapped[str] = mapped_column(String, nullable=False)
    center_id: Mapped[str] = mapped_column(String, ForeignKey("centers.id"), nullable=False)
    course_id: Mapped[str] = mapped_column(String, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(nullable=False)


class Center(Base):
    __tablename__ = "centers"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)


class Coach(Base):
    __tablename__ = "coaches"
    id: Mapped[str] = mapped_column(String, primary_key=True)
    center_id: Mapped[str] = mapped_column(String, ForeignKey("centers.id"), nullable=False)
    name: Mapped[str] = mapped_column(String, nullable=False)


class CenterMembership(Base):
    __tablename__ = "center_memberships"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    learner_id: Mapped[str] = mapped_column(String, ForeignKey("learners.id"), nullable=False)
    center_id: Mapped[str] = mapped_column(String, ForeignKey("centers.id"), nullable=False)
    start_at: Mapped[datetime] = mapped_column(nullable=False)
    end_at: Mapped[datetime | None] = mapped_column(nullable=True)


class Certificate(Base):
    __tablename__ = "certificates"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String, nullable=False, unique=True)
    learner_id: Mapped[str] = mapped_column(String, ForeignKey("learners.id"), nullable=False)
    course_id: Mapped[str] = mapped_column(String, ForeignKey("courses.id"), nullable=False)
    issued_by_center_id: Mapped[str] = mapped_column(String, ForeignKey("centers.id"), nullable=False)
    issued_at: Mapped[datetime] = mapped_column(nullable=False)


class CertificateSubmission(Base):
    __tablename__ = "certificate_submissions"
    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    certificate_id: Mapped[int] = mapped_column(BigInteger, ForeignKey("certificates.id"), nullable=False)
    center_id: Mapped[str] = mapped_column(String, ForeignKey("centers.id"), nullable=False)
    submitted_at: Mapped[datetime] = mapped_column(nullable=False)
