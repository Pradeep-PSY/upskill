-- Upskill schema v2 (PostgreSQL 13+)
-- Tiers:
--   SHARED     : catalog (skills, courses, course_skills, course_prerequisites)
--                + certificates (the only cross-center table, a lookup registry)
--   GLOBAL     : learners, learner_goals (the person, independent of any center)
--   PER-CENTER : centers, coaches, center_memberships, enrollments, activity_events,
--                certificate_submissions (every row carries a center_id)
BEGIN;

-- ===== SHARED: catalog =====
CREATE TABLE skills (
  id TEXT PRIMARY KEY                      -- slug, e.g. 'react'
);

CREATE TABLE courses (
  id            TEXT PRIMARY KEY,
  title         TEXT NOT NULL,
  total_lessons INTEGER NOT NULL CHECK (total_lessons > 0)
);

CREATE TABLE course_skills (
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  skill_id  TEXT NOT NULL REFERENCES skills(id),
  PRIMARY KEY (course_id, skill_id)
);

CREATE TABLE course_prerequisites (
  course_id       TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  prerequisite_id TEXT NOT NULL REFERENCES courses(id),
  PRIMARY KEY (course_id, prerequisite_id),
  CHECK (course_id <> prerequisite_id)
);

-- ===== PER-CENTER: organisation =====
CREATE TABLE centers (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE coaches (
  id        TEXT PRIMARY KEY,
  center_id TEXT NOT NULL REFERENCES centers(id),
  name      TEXT NOT NULL
);

-- ===== GLOBAL: the learner =====
CREATE TABLE learners (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE learner_goals (
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  skill_id   TEXT NOT NULL REFERENCES skills(id),
  PRIMARY KEY (learner_id, skill_id)
);

-- Membership history. end_at IS NULL = current center. A learner may come back
-- to an old center later; that is simply a new row.
CREATE TABLE center_memberships (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  center_id  TEXT NOT NULL REFERENCES centers(id),
  start_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_at     TIMESTAMPTZ,
  CHECK (end_at IS NULL OR end_at > start_at)
);
CREATE UNIQUE INDEX one_active_membership
  ON center_memberships (learner_id) WHERE end_at IS NULL;
CREATE INDEX membership_by_center ON center_memberships (center_id);

-- ===== PER-CENTER: learning data =====
-- Each center keeps its own enrollments. A coach only ever reads rows of their
-- own center_id. The same learner may take the same course at several centers.
-- (Service layer: center_id must be the learner's current center on insert.)
CREATE TABLE enrollments (
  learner_id        TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  center_id         TEXT NOT NULL REFERENCES centers(id),
  course_id         TEXT NOT NULL REFERENCES courses(id),
  enrolled_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_lessons INTEGER NOT NULL DEFAULT 0 CHECK (completed_lessons >= 0),
  PRIMARY KEY (learner_id, center_id, course_id)
);
CREATE INDEX enrollments_by_center ON enrollments (center_id);

CREATE TABLE activity_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id  TEXT NOT NULL,
  center_id   TEXT NOT NULL,
  course_id   TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  FOREIGN KEY (learner_id, center_id, course_id)
    REFERENCES enrollments(learner_id, center_id, course_id) ON DELETE CASCADE,
  UNIQUE (learner_id, center_id, course_id, occurred_at)
);

-- ===== SHARED: certificate registry =====
-- Issued automatically when an enrollment reaches 80% (trigger below).
-- Verification is a lookup by (code, learner_id); there is NO list endpoint,
-- so a center can never browse a learner's history, only check what it is given.
CREATE TABLE certificates (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code               TEXT NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9-]{6,32}$'),
  learner_id         TEXT NOT NULL,
  course_id          TEXT NOT NULL,
  issued_by_center_id TEXT NOT NULL,
  issued_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (learner_id, course_id, issued_by_center_id),
  -- a certificate can only exist for a real enrollment at the issuing center
  FOREIGN KEY (learner_id, issued_by_center_id, course_id)
    REFERENCES enrollments(learner_id, center_id, course_id) ON DELETE CASCADE
);
CREATE INDEX certificates_by_learner ON certificates (learner_id);

-- ===== PER-CENTER: certificates a center has accepted =====
-- A submitted certificate counts as a completed course for prerequisite checks
-- and skills at THAT center only.
-- (Service layer: center_id must be the learner's current center, and the
--  certificate must belong to that learner.)
CREATE TABLE certificate_submissions (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  certificate_id BIGINT NOT NULL REFERENCES certificates(id) ON DELETE CASCADE,
  center_id      TEXT NOT NULL REFERENCES centers(id),
  submitted_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (certificate_id, center_id)
);
CREATE INDEX submissions_by_center ON certificate_submissions (center_id);

-- ===== Auto-issue certificate at 80% =====
CREATE FUNCTION new_certificate_code() RETURNS TEXT
LANGUAGE sql VOLATILE AS $$
  SELECT 'UPS-' || upper(substr(md5(gen_random_uuid()::text), 1, 8))
$$;

CREATE FUNCTION issue_certificate() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  -- integer math, same rule as the app: completed*5 >= total*4
  IF NEW.completed_lessons * 5 >=
     (SELECT total_lessons FROM courses WHERE id = NEW.course_id) * 4 THEN
    INSERT INTO certificates (code, learner_id, course_id, issued_by_center_id)
    VALUES (new_certificate_code(), NEW.learner_id, NEW.course_id, NEW.center_id)
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NULL;
END $$;

CREATE TRIGGER enrollments_issue_certificate
AFTER INSERT OR UPDATE OF completed_lessons ON enrollments
FOR EACH ROW EXECUTE FUNCTION issue_certificate();

COMMIT;
