import os
from pathlib import Path

import psycopg
import pytest
from fastapi.testclient import TestClient


pytestmark = pytest.mark.skipif(
    not os.getenv("TEST_DATABASE_URL"),
    reason="TEST_DATABASE_URL is not set",
)


@pytest.fixture(scope="module")
def client():
    test_url = os.environ["TEST_DATABASE_URL"]
    os.environ["DATABASE_URL"] = test_url
    os.environ["AS_OF_DATE"] = "2026-10-06"
    os.environ["APP_TIMEZONE"] = "Asia/Kolkata"

    database_url = test_url
    if database_url.startswith("postgresql+psycopg://"):
        database_url = "postgresql://" + database_url.split("postgresql+psycopg://", 1)[1]

    with psycopg.connect(database_url, autocommit=True) as connection:
        backend = Path(__file__).resolve().parents[1]
        project = backend.parent
        connection.execute((project / "db" / "schema.sql").read_text())
        connection.execute((project / "db" / "seed.sql").read_text())

    from app.main import app
    with TestClient(app) as test_client:
        yield test_client


def test_coach_scoping(client):
    coach2 = client.get("/api/students", headers={"X-Coach-Id": "coach2"})
    assert coach2.status_code == 200
    assert [learner["id"] for learner in coach2.json()] == ["s5"]
    assert client.get(
        "/api/students/s1",
        headers={"X-Coach-Id": "coach2"},
    ).status_code == 404


def test_enroll_success(client):
    response = client.post(
        "/api/students/s4/enrollments",
        headers={"X-Coach-Id": "coach1"},
        json={"course_id": "c1"},
    )
    assert response.status_code == 201
    assert response.json()["recommendation"]["action"] == "continue"
    assert response.json()["recommendation"]["course_id"] == "c1"


def test_enroll_conflicts_and_prerequisites(client):
    conflict = client.post(
        "/api/students/s4/enrollments",
        headers={"X-Coach-Id": "coach1"},
        json={"course_id": "c1"},
    )
    assert conflict.status_code == 409
    blocked = client.post(
        "/api/students/s4/enrollments",
        headers={"X-Coach-Id": "coach1"},
        json={"course_id": "c3"},
    )
    assert blocked.status_code == 422
