from fastapi import APIRouter, Depends, Header
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..config import Settings
from ..db import SessionLocal
from ..repository import Repository
from ..schemas import CertificateSubmitIn, LearnerProfileOut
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


def verify_learner(
    learner_id: str,
    x_learner_id: str | None = Header(default=None, alias="X-Learner-Id"),
    session: Session = Depends(get_session),
) -> tuple[str, Session]:
    # X-Learner-Id is the learner login stand-in; there is no real authentication.
    if not x_learner_id:
        raise ServiceError("unauthorized", "Missing or invalid learner", 401)
    if x_learner_id != learner_id:
        raise ServiceError("not_found", "Learner not found", 404)
    if Repository(session).get_learner(learner_id) is None:
        raise ServiceError("not_found", "Learner not found", 404)
    return x_learner_id, session


@router.get("/learners", response_model=list[dict])
def list_learners(
    session: Session = Depends(get_session),
    settings: Settings = Depends(get_settings),
):
    return Services(session, settings).list_learners()


@router.get("/learners/{learner_id}/profile", response_model=LearnerProfileOut)
def learner_profile(
    learner_id: str,
    context: tuple[str, Session] = Depends(verify_learner),
    settings: Settings = Depends(get_settings),
):
    _, session = context
    return Services(session, settings).build_profile(learner_id)


@router.post("/learners/{learner_id}/certificate-submissions", response_model=LearnerProfileOut, status_code=201)
def submit_certificate(
    learner_id: str,
    body: CertificateSubmitIn,
    context: tuple[str, Session] = Depends(verify_learner),
    settings: Settings = Depends(get_settings),
):
    _, session = context
    repo = Repository(session)
    current = repo.get_current_membership(learner_id)
    if current is None:
        raise ServiceError("no_current_center", "Learner has no current center", 409)

    certificate = repo.find_certificate(learner_id, body.code)
    if certificate is None:
        raise ServiceError("certificate_not_found", "Certificate not found for this learner", 404)
    if certificate.issued_by_center_id == current.center_id:
        raise ServiceError("same_center", "Certificate was issued by the learner's current center", 409)
    if repo.get_submission(certificate.id, current.center_id) is not None:
        raise ServiceError("already_submitted", "Certificate is already submitted to this center", 409)

    services = Services(session, settings)
    repo.add_submission(certificate.id, current.center_id, services.now)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise ServiceError("already_submitted", "Certificate is already submitted to this center", 409)
    return services.build_profile(learner_id)
