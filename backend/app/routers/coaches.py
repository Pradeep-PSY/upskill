from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import SessionLocal
from ..repository import Repository
from ..schemas import CoachOut

router = APIRouter()


def get_session():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@router.get("/coaches", response_model=list[CoachOut])
def list_coaches(session: Session = Depends(get_session)):
    rows = Repository(session).list_coaches()
    return [
        {"id": coach.id, "name": coach.name, "center_id": center.id, "center_name": center.name}
        for coach, center in rows
    ]
