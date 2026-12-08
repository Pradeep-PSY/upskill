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
```
