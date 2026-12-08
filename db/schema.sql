-- Upskill schema (PostgreSQL 13+)
BEGIN;

-- ===== SHARED across all centers (catalog) =====
CREATE TABLE skills (
  id   TEXT PRIMARY KEY               -- slug, e.g. 'react'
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

-- ===== GLOBAL learner data (moves with the learner) =====
CREATE TABLE learners (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE learner_goals (
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  skill_id   TEXT NOT NULL REFERENCES skills(id),
  PRIMARY KEY (learner_id, skill_id)
);

CREATE TABLE enrollments (
  learner_id        TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  course_id         TEXT NOT NULL REFERENCES courses(id),
  enrolled_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_lessons INTEGER NOT NULL DEFAULT 0 CHECK (completed_lessons >= 0),
  PRIMARY KEY (learner_id, course_id)
);

CREATE TABLE activity_events (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id  TEXT NOT NULL,
  course_id   TEXT NOT NULL,
  occurred_at TIMESTAMPTZ NOT NULL,
  FOREIGN KEY (learner_id, course_id)
    REFERENCES enrollments(learner_id, course_id) ON DELETE CASCADE,
  UNIQUE (learner_id, course_id, occurred_at)
);

-- ===== PER-CENTER =====
CREATE TABLE centers (
  id   TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE coaches (
  id        TEXT PRIMARY KEY,
  center_id TEXT NOT NULL REFERENCES centers(id),
  name      TEXT NOT NULL
);

CREATE TABLE center_memberships (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  learner_id TEXT NOT NULL REFERENCES learners(id) ON DELETE CASCADE,
  center_id  TEXT NOT NULL REFERENCES centers(id),
  start_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  end_at     TIMESTAMPTZ,             -- NULL = current center
  CHECK (end_at IS NULL OR end_at > start_at)
);

-- a learner can have only one active center at a time
CREATE UNIQUE INDEX one_active_membership
  ON center_memberships (learner_id) WHERE end_at IS NULL;
CREATE INDEX membership_by_center
  ON center_memberships (center_id) WHERE end_at IS NULL;

COMMIT;
