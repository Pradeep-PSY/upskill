# Upskill: learning dashboard for coaches and learners

Upskill answers two questions fast.

- **Coach:** who is on track and who is at risk?
- **Learner:** what should I do next, and can I take my progress with me if I change centers?

It is deliberately not a course catalog. It shows progress, risk, and one next step.

**Stack:** Next.js (App Router) + TypeScript + Tailwind, FastAPI (Python) + SQLAlchemy, PostgreSQL (Docker, local).

## Run locally

```bash
# 1. Database. Replace CONTAINER_NAME and the user if different.
docker exec CONTAINER_NAME createdb -U postgres upskill
docker cp db/schema.sql CONTAINER_NAME:/tmp/schema.sql
docker cp db/seed.sql   CONTAINER_NAME:/tmp/seed.sql
docker exec CONTAINER_NAME psql -U postgres -d upskill -v ON_ERROR_STOP=1 -f /tmp/schema.sql
docker exec CONTAINER_NAME psql -U postgres -d upskill -v ON_ERROR_STOP=1 -f /tmp/seed.sql

# 2. Backend (port 8000). Copy .env.example to .env and set DATABASE_URL (upskill).
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
pytest                      # uses TEST_DATABASE_URL, a separate database

# 3. Frontend (port 3000). Copy .env.example to .env.local first.
cd frontend && npm install && npm run dev
```

Open http://localhost:3000. API docs: http://localhost:8000/docs.

**Reset the demo** (the walkthrough below changes data): drop and recreate `upskill`, then run `schema.sql` and `seed.sql` again.

## Demo walkthrough

The app opens on a Netflix-style "who is using Upskill?" screen. Picking a profile is a stand-in for login.

1. **Center > Main Center.** Coach view. Rohan is first and At risk (8 days inactive), Priya is On track at exactly 3 days, Meera is last as a Former member.
2. **Center > Second Center.** Meera is here now with only her Second Center course. She holds nothing from her old center, so the recommendation is "Web Foundations". The React path shows React Basics locked.
3. **Learner > Meera.** Her wallet holds two certificates earned at Main Center (`DEMO-S5-C1`, `DEMO-S5-C2`). Submit `DEMO-S5-C2` to her current center.
4. **Back in Second Center.** React Basics is now available and "Certificates accepted here" lists JavaScript Essentials. Enroll works.
5. **Main Center again.** Meera still shows only her Main Center courses, with no trace of Second Center.
6. **Third Center** shows the empty state. A made-up code shows the same generic error as another learner's code.

## Product rules

| Rule                           | Implementation                                                                      |
| ------------------------------ | ----------------------------------------------------------------------------------- |
| Percent complete               | `completed_lessons / total_lessons` (display only)                                  |
| Course complete / skill earned | at least 80%, compared as integers (`completed*5 >= total*4`)                       |
| Completed set at a center      | courses completed there, plus courses whose certificate the learner submitted there |
| Eligible                       | every direct prerequisite is in the completed set at that center                    |
| At-risk                        | more than 3 calendar days inactive (IST). Exactly 3 days is on-track                |
| Active days (7)                | distinct local dates with activity at that center, today-6 to today                 |
| Former member                  | no current membership at that center. Never at-risk, shown last                     |
| Recommend next                 | exactly one course, reason names the goal                                           |

**Recommendation order**

1. Continue an enrolled, eligible course that teaches an unearned goal (highest completion first).
2. Otherwise enroll in an eligible course that leads to the most unearned goals.
3. Otherwise show a reason with no button.

Business rules live in one pure module (`backend/app/rules.py`). The frontend only displays what the API returns.

### Assumptions

1. **"Prerequisite complete" means 80%**, the same as skill earned. The seed has Aisha enrolled in React Basics with JavaScript at 83%, so 100% would contradict the seed.
2. **At-risk is judged per course and per learner.** A completed course is never at-risk. A learner is at-risk when their latest activity at that center is more than 3 days old.
3. **"Today" is fixed by `AS_OF_DATE=2026-10-06`**, because the seed dates are historical. The UI shows "Data as of ...". Unset it to use the real date.
4. **Activity history is thin in the seed** (one `lastActiveAt` per course). Each became an `activity_events` row, so "active days" is only as rich as the seed.
5. **No activity yet:** inactivity is counted from the enrollment date.
6. **Added to the seed (the six courses are unchanged):** Kabir (no enrollments, for the empty state and Enroll), Meera (moved centers, for the certificate flow), three centers and three coaches.
7. **A learner is in one center at a time.** Moving means ending one membership and starting another. Being in several centers at once is not built (see "What I chose not to build").

## Schema

Normalized PostgreSQL, 13 tables. JSON is seed input only, never the source of truth. See `db/schema.sql`, which also carries comments on each tier.

```mermaid
erDiagram
  skills ||--o{ course_skills : taught_by
  courses ||--o{ course_skills : teaches
  courses ||--o{ course_prerequisites : has
  skills ||--o{ learner_goals : wanted_as
  learners ||--o{ learner_goals : sets
  centers ||--o{ coaches : employs
  learners ||--o{ center_memberships : belongs_to
  centers ||--o{ center_memberships : has
  learners ||--o{ enrollments : takes
  centers ||--o{ enrollments : hosts
  courses ||--o{ enrollments : in
  enrollments ||--o{ activity_events : logs
  enrollments ||--o| certificates : earns
  certificates ||--o{ certificate_submissions : shown_as
  centers ||--o{ certificate_submissions : accepts
```

| Table                     | Primary key                          | Foreign keys / constraints                                                                                                    | Tier                     |
| ------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| `skills`                  | `id`                                 |                                                                                                                               | Shared                   |
| `courses`                 | `id`                                 | `total_lessons > 0`                                                                                                           | Shared                   |
| `course_skills`           | `(course_id, skill_id)`              | to `courses`, `skills`                                                                                                        | Shared                   |
| `course_prerequisites`    | `(course_id, prerequisite_id)`       | both to `courses`; no self-reference                                                                                          | Shared                   |
| `certificates`            | `id`                                 | `code` unique; `(learner_id, issued_by_center_id, course_id)` references `enrollments`; unique per learner, course and center | Shared (lookup registry) |
| `learners`                | `id`                                 |                                                                                                                               | Global (the person)      |
| `learner_goals`           | `(learner_id, skill_id)`             | to `learners`, `skills`                                                                                                       | Global                   |
| `centers`                 | `id`                                 | unique `name`                                                                                                                 | Per-center               |
| `coaches`                 | `id`                                 | `center_id` to `centers`                                                                                                      | Per-center               |
| `center_memberships`      | `id`                                 | `learner_id`, `center_id`; `end_at IS NULL` means current; partial unique index allows one current row per learner            | Per-center               |
| `enrollments`             | `(learner_id, center_id, course_id)` | to `learners`, `centers`, `courses`; `completed_lessons >= 0`                                                                 | Per-center               |
| `activity_events`         | `id`                                 | `(learner_id, center_id, course_id)` references `enrollments`; unique per timestamp                                           | Per-center               |
| `certificate_submissions` | `id`                                 | `certificate_id`, `center_id`; unique `(certificate_id, center_id)`                                                           | Per-center               |

Design choices:

- **Derived values are not stored.** Percent, earned skills, status and inactive days are computed from lessons and events, so they cannot go stale.
- **Certificates are issued by a database trigger** when an enrollment reaches 80%, using the same integer rule as the app. Application code never inserts them, so the rule cannot drift. Codes are random (`UPS-XXXXXXXX`); the seed pins a few `DEMO-...` codes so the walkthrough can quote them.
- **A certificate can only exist for a real enrollment** at the issuing center (composite foreign key).
- **`total_lessons` lives on `courses`** (it was repeated per progress row in the JSON).
- **The prerequisite graph** is a join table, so a course can have several prerequisites.
- **Checked at the database level:** the trigger boundary (7 of 10 lessons gives no certificate, 8 of 10 does), duplicate enrollments, a second current membership, a certificate without an enrollment, and a double submission. Run on PostgreSQL 16, both on a fresh install and after the v1 migration.

## Multi-center design

**Shared across centers:** the catalog (`skills`, `courses`, `course_skills`, `course_prerequisites`) and the certificate registry (`certificates`).

**Per-center:** `centers`, `coaches`, `center_memberships`, `enrollments`, `activity_events`, `certificate_submissions`. Every row carries a `center_id`.

**Global:** `learners` and `learner_goals`. The person and their goals are not tied to a center.

**Isolation principle.** Each center behaves like a separate database. It knows what happened at that center, plus the certificates a learner chooses to submit to it.

- **A coach sees only their center.** A learner is visible if they have any membership at the coach's center. Everything shown (courses, activity, status, skills, recommendation) is computed from rows with that `center_id`. Any other learner returns 404.
- **A learner can move.** Ending a membership and starting a new one keeps all history. The old center keeps its data and shows the learner as a "Former member" (never at-risk). The new center starts with an empty slate.
- **Carrying progress to a new center.** Certificates are the learner's proof. The learner submits a certificate to their current center, which looks the code up in the registry and checks it belongs to that learner. A submitted certificate counts as a completed course at that center only, so it unlocks prerequisites and earns skills there.
- **No browsing.** There is no endpoint that lists or searches certificates, except a learner's own wallet inside their profile. A center cannot learn a learner's history, only check what it is handed. Wrong codes and other people's codes return the same generic error, so codes cannot be probed.
- **Not leaked to coaches:** certificate codes, the issuing center's name, or anything from another center. Coach responses include only the course title and dates of certificates accepted at their own center. This is covered by an API test.
- **Moving back** to an old center creates a new membership row. The old enrollments are still there.
- **Demo data:** three centers and coaches. Meera moves from Main Center to Second Center. Third Center has no learners.

Known limits:

- **Auth is a stand-in.** Coach calls use an `X-Coach-Id` header and learner calls use `X-Learner-Id`; the profile pickers play the role of login. `GET /learners` lists names unauthenticated, only to feed that picker. Real auth is not built.
- **Two rules live in the service layer, not the database:** an enrollment's `center_id` must be the learner's current center, and a submission must go to the learner's current center for a certificate owned by that learner.
- **Retention.** A former center keeps its own data about a learner. A real product would need a retention and deletion policy.
- **One center at a time.** See "What I chose not to build".

## API (prefix `/api`)

| Endpoint                                      | Header         | Purpose                                                                                                                               |
| --------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                                 |                | database check                                                                                                                        |
| `GET /coaches`                                |                | center picker (center and coach names)                                                                                                |
| `GET /students`                               | `X-Coach-Id`   | center roster: triage data, former members last                                                                                       |
| `GET /students/{id}`                          | `X-Coach-Id`   | center-scoped detail: goals, skills, courses, certificates accepted here, recommendation, goal paths                                  |
| `POST /students/{id}/enrollments`             | `X-Coach-Id`   | enroll at the coach's center: 201, 404, 409 (already enrolled, former member, completed via certificate), 422 (prerequisites missing) |
| `GET /learners`                               |                | learner picker (id, name)                                                                                                             |
| `GET /learners/{id}/profile`                  | `X-Learner-Id` | the learner's own view across centers, with the certificate wallet                                                                    |
| `POST /learners/{id}/certificate-submissions` | `X-Learner-Id` | submit a certificate code to the current center                                                                                       |

Errors always use `{ "error": { "code", "message" } }`.

## Screens

| Route                         | Screen                                         |
| ----------------------------- | ---------------------------------------------- |
| `/`                           | "Who is using Upskill?": Center or Learner     |
| `/centers`, `/centers/[id]`   | center picker, then the coach dashboard        |
| `/learners`, `/learners/[id]` | learner picker, then the learner's own profile |

The coach dashboard has the student picker (goals, earned skills, active days in the last 7), My courses (percent, on-track or at-risk), Recommend next (one course and a reason), and Enroll with an instant UI update. Loading, empty and error states are on every screen, and it works at 360px.

## Add-ons

1. **Coach triage list:** at-risk learners first, with a one-line reason ("Inactive 8 days, Building Dashboards 25%"), counts by status, and an At risk filter. It serves the coach job directly.
2. **Path to goal:** for each goal, ordered steps (completed, in progress, available, locked). Locked steps say what to finish first, so nobody has to guess why they cannot enroll.
3. **Certificates for moving learners:** auto-issued at 80%, held in the learner's wallet, and submitted to a new center to unlock prerequisites. It makes "a learner must be able to move" real without breaking "a coach sees only their center".

## What I chose not to build

- **Login and roles:** out of scope; the header stand-ins are documented.
- **Course catalog or search:** the brief says not to; the recommendation replaces browsing.
- **Lesson player and progress editing:** progress comes from seed data; "Go to course" only highlights the course.
- **Being in several centers at once:** it would need every course to be tied to a center. The brief asks for moving, so I kept one current center.
- **Certificate PDFs, file uploads, an external verification service:** the registry lookup shows the idea without them.
- **A learner enrolling themselves:** a coach enrolls from the dashboard; learners can submit certificates only.
- **Charts, gamification, chat, notifications, dark mode:** they do not help a coach decide faster.
- **AI-generated recommendations:** a deterministic rule is explainable and testable, which matters more for a tool coaches act on.

## How I used Claude

- **Brief analysis:** broke the brief into rules, flows and traps in the seed (stale dates, 83% prerequisite, no new goal course for any seeded student).
- **Design decisions** were mine and I used Claude to pressure-test them: the isolation model where each center acts like its own database, the certificate registry with learner-submitted codes, and the profile-picker flow. Claude pointed out the consequences (for example, that enrollments need a `center_id` and that a wallet list would leak history to a coach).
- **Schema and SQL:** drafted with Claude, and verified on a real PostgreSQL 16 instance.
- **Prompts for the coding assistant:** Given the brief of the UI and its features and get the prompts, with the rules and acceptance cases.
- **Code:** generated from those prompts, then run, tested and reviewed by me.
- **README:** drafted with Claude, then edited by me.

## Screenshots

See `docs/` (coach dashboard, a former member, the learner wallet).
![alt text](image.png)

![alt text](image-1.png)

![alt text](image-2.png)
