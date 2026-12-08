-- Seed from the take-home JSON. Safe to run more than once.
-- Additions (not in JSON): total_lessons moved to courses, learner s4,
-- two centers, two coaches, memberships.
BEGIN;

INSERT INTO skills (id) VALUES
 ('html'),('css'),('frontend'),('javascript'),('react'),
 ('sql'),('data'),('dashboards'),('user-research'),('product')
ON CONFLICT DO NOTHING;

INSERT INTO courses (id, title, total_lessons) VALUES
 ('c1','Web Foundations',12),
 ('c2','JavaScript Essentials',12),
 ('c3','React Basics',16),
 ('c4','SQL Fundamentals',10),
 ('c5','Building Dashboards',12),
 ('c6','User Research 101',10)
ON CONFLICT DO NOTHING;

INSERT INTO course_skills (course_id, skill_id) VALUES
 ('c1','html'),('c1','css'),('c1','frontend'),
 ('c2','javascript'),('c2','frontend'),
 ('c3','react'),('c3','frontend'),
 ('c4','sql'),('c4','data'),
 ('c5','dashboards'),('c5','sql'),
 ('c6','user-research'),('c6','product')
ON CONFLICT DO NOTHING;

INSERT INTO course_prerequisites (course_id, prerequisite_id) VALUES
 ('c2','c1'),('c3','c2'),('c5','c4')
ON CONFLICT DO NOTHING;

INSERT INTO learners (id, name) VALUES
 ('s1','Aisha Rahman'),('s2','Rohan Mehta'),('s3','Priya Nair'),
 ('s4','Kabir Singh')
ON CONFLICT DO NOTHING;

INSERT INTO learner_goals (learner_id, skill_id) VALUES
 ('s1','react'),('s1','frontend'),
 ('s2','sql'),('s2','dashboards'),
 ('s3','product'),('s3','user-research'),
 ('s4','react')
ON CONFLICT DO NOTHING;

INSERT INTO enrollments (learner_id, course_id, enrolled_at, completed_lessons) VALUES
 ('s1','c1','2026-08-12T09:00:00+05:30',12),
 ('s1','c2','2026-08-28T09:00:00+05:30',10),
 ('s1','c3','2026-09-15T09:00:00+05:30',4),
 ('s2','c4','2026-07-20T10:00:00+05:30',10),
 ('s2','c5','2026-09-01T10:00:00+05:30',3),
 ('s3','c6','2026-09-10T11:00:00+05:30',5)
ON CONFLICT DO NOTHING;

INSERT INTO activity_events (learner_id, course_id, occurred_at) VALUES
 ('s1','c1','2026-09-14T18:00:00+05:30'),
 ('s1','c2','2026-10-04T20:15:00+05:30'),
 ('s1','c3','2026-10-05T12:00:00+05:30'),
 ('s2','c4','2026-08-30T17:00:00+05:30'),
 ('s2','c5','2026-09-28T16:40:00+05:30'),
 ('s3','c6','2026-10-03T21:10:00+05:30')
ON CONFLICT DO NOTHING;

INSERT INTO centers (id, name) VALUES
 ('ctr1','Main Center'),('ctr2','Second Center')
ON CONFLICT DO NOTHING;

INSERT INTO coaches (id, center_id, name) VALUES
 ('coach1','ctr1','Neha Verma'),('coach2','ctr2','Arjun Das')
ON CONFLICT DO NOTHING;

INSERT INTO center_memberships (learner_id, center_id, start_at)
SELECT v.learner_id, 'ctr1', v.start_at::timestamptz
FROM (VALUES
 ('s1','2026-07-01T00:00:00+05:30'),
 ('s2','2026-07-01T00:00:00+05:30'),
 ('s3','2026-07-01T00:00:00+05:30'),
 ('s4','2026-10-01T00:00:00+05:30')
) AS v(learner_id, start_at)
WHERE NOT EXISTS (
  SELECT 1 FROM center_memberships m WHERE m.learner_id = v.learner_id
);

COMMIT;
