from fastapi import APIRouter, Depends, Header
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import Settings
from ..db import SessionLocal
from ..repository import Repository
from ..schemas import EnrollIn, StudentDetailOut, StudentOut
from ..services import ServiceError, Services

router = APIRouter()


def get_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def get_settings() -> Settings:
    return Settings()


def coach_center(
    x_coach_id: str | None = Header(default=None, alias="X-Coach-Id"),
    session: Session = Depends(get_session),
) -> tuple[str, Session]:
    # X-Coach-Id is the authentication stand-in; there is no login.
    if not x_coach_id:
        raise ServiceError("unauthorized", "Missing or invalid coach", 401)
    coach_data = Repository(session).get_coach(x_coach_id)
    if coach_data is None:
        raise ServiceError("unauthorized", "Missing or invalid coach", 401)
    _, center = coach_data
    return center.id, session


@router.get("/students", response_model=list[StudentOut])
def list_students(
    context: tuple[str, Session] = Depends(coach_center),
    settings: Settings = Depends(get_settings),
):
    center_id, session = context
    return Services(session, settings).list_students(center_id)


@router.get("/students/{learner_id}", response_model=StudentDetailOut)
def get_student(
    learner_id: str,
    context: tuple[str, Session] = Depends(coach_center),
    settings: Settings = Depends(get_settings),
):
    center_id, session = context
    return Services(session, settings).build_detail(learner_id, center_id)


@router.post("/students/{learner_id}/enrollments", response_model=StudentDetailOut, status_code=201)
def enroll_student(
    learner_id: str,
    body: EnrollIn,
    context: tuple[str, Session] = Depends(coach_center),
    settings: Settings = Depends(get_settings),
):
    center_id, session = context
    repo = Repository(session)
    if repo.get_scoped_learner(learner_id, center_id) is None:
        raise ServiceError("not_found", "Learner not found", 404)
    course = repo.get_course(body.course_id)
    if course is None:
        raise ServiceError("not_found", "Course not found", 404)
    if repo.get_enrollment(learner_id, body.course_id) is not None:
        raise ServiceError("conflict", "Learner is already enrolled in this course", 409)

    services = Services(session, settings)
    enrollments = repo.get_enrollments(learner_id)
    missing = [
        services.course_map[prerequisite].title
        for prerequisite in sorted(services.prerequisites[body.course_id])
        if not any(
            enrollment.course_id == prerequisite
            and services._course_complete(enrollment)
            for enrollment in enrollments
        )
    ]
    if missing:
        raise ServiceError(
            "prerequisites_not_complete",
            "Prerequisites not complete: " + ", ".join(missing),
            422,
        )

    repo.add_enrollment(
        learner_id,
        body.course_id,
        services.now,
    )
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise ServiceError(
            "conflict",
            "Learner is already enrolled in this course",
            409,
        )
    return services.build_detail(learner_id, center_id)
