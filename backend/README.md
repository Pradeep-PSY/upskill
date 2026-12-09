# Upskill backend

## Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

PostgreSQL is expected at `localhost:5431`. The database schema and seed data must already be applied.

## Run

```bash
cd backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

## Tests

```bash
cd backend
source .venv/bin/activate
pytest -q
```

API tests use `TEST_DATABASE_URL`; if it is unset, database-backed API tests are skipped.

## Authentication headers

- `X-Coach-Id`: stand-in for coach login. It selects the coach's center.
- `X-Learner-Id`: stand-in for learner login. Learner profile and certificate actions require the header to match the learner ID in the URL.

## Endpoints

- `GET /api/health`
- `GET /api/coaches`
- `GET /api/students`
- `GET /api/students/{id}`
- `POST /api/students/{id}/enrollments`
- `GET /api/learners`
- `GET /api/learners/{id}/profile`
- `POST /api/learners/{id}/certificate-submissions`

## Sample calls

```bash
curl http://localhost:8000/api/health
curl -H 'X-Coach-Id: coach1' http://localhost:8000/api/coaches
curl -H 'X-Coach-Id: coach1' http://localhost:8000/api/students
curl -H 'X-Coach-Id: coach1' http://localhost:8000/api/students/s1

curl -X POST \
  -H 'X-Coach-Id: coach1' \
  -H 'Content-Type: application/json' \
  -d '{"course_id":"c1"}' \
  http://localhost:8000/api/students/s4/enrollments

curl -H 'X-Learner-Id: s5' \
  http://localhost:8000/api/learners/s5/profile

curl -X POST \
  -H 'X-Learner-Id: s5' \
  -H 'Content-Type: application/json' \
  -d '{"code":"DEMO-S5-C2"}' \
  http://localhost:8000/api/learners/s5/certificate-submissions
```
