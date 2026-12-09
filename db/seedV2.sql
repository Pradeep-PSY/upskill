-- Seed v2. Safe to run more than once (also on top of the v1 data after migrate).
-- From the take-home JSON: s1-s3, 6 courses, their enrollments/progress.
-- Added by me: s4 (no enrollments), s5 (moved centers, certificate demo),
-- three centers, three coaches, memberships. The catalog is unchanged.
BEGIN;

-- ===== catalog =====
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

-- ===== centers and coaches (ctr3 stays empty on purpose: empty-state demo) =====
INSERT INTO centers (id, name) VALUES
 ('ctr1','Main Center'),('ctr2','Second Center'),('ctr3','Third Center')
ON CONFLICT DO NOTHING;

INSERT INTO coaches (id, center_id, name) VALUES
 ('coach1','ctr1','Neha Verma'),
 ('coach2','ctr2','Arjun Das'),
 ('coach3','ctr3','Sana Khan')
ON CONFLICT DO NOTHING;

-- ===== learners and goals =====
INSERT INTO learners (id, name) VALUES
 ('s1','Aisha Rahman'),('s2','Rohan Mehta'),('s3','Priya Nair'),
 ('s4','Kabir Singh'),('s5','Meera Iyer')
ON CONFLICT DO NOTHING;

INSERT INTO learner_goals (learner_id, skill_id) VALUES
 ('s1','react'),('s1','frontend'),
 ('s2','sql'),('s2','dashboards'),
 ('s3','product'),('s3','user-research'),
 ('s4','react'),
 ('s5','react'),('s5','frontend')
ON CONFLICT DO NOTHING;

-- ===== memberships =====
INSERT INTO center_memberships (learner_id, center_id, start_at)
SELECT v.learner_id, 'ctr1', v.start_at::timestamptz
FROM (VALUES
 ('s1','2026-07-01T00:00:00+05:30'),
 ('s2','2026-07-01T00:00:00+05:30'),
 ('s3','2026-07-01T00:00:00+05:30'),
 ('s4','2026-10-01T00:00:00+05:30')
) AS v(learner_id, start_at)
WHERE NOT EXISTS (SELECT 1 FROM center_memberships m WHERE m.learner_id = v.learner_id);

-- s5 moved: left Main Center on 21 Sep, joined Second Center the same day
INSERT INTO center_memberships (learner_id, center_id, start_at, end_at)
SELECT v.learner_id, v.center_id, v.start_at, v.end_at
FROM (VALUES
 ('s5','ctr1','2026-07-01T00:00:00+05:30'::timestamptz,'2026-09-21T00:00:00+05:30'::timestamptz),
 ('s5','ctr2','2026-09-21T00:00:00+05:30'::timestamptz,NULL::timestamptz)
) AS v(learner_id, center_id, start_at, end_at)
WHERE NOT EXISTS (SELECT 1 FROM center_memberships m WHERE m.learner_id = 's5');

-- ===== enrollments (the trigger issues certificates at >= 80%) =====
INSERT INTO enrollments (learner_id, center_id, course_id, enrolled_at, completed_lessons) VALUES
 ('s1','ctr1','c1','2026-08-12T09:00:00+05:30',12),
 ('s1','ctr1','c2','2026-08-28T09:00:00+05:30',10),
 ('s1','ctr1','c3','2026-09-15T09:00:00+05:30',4),
 ('s2','ctr1','c4','2026-07-20T10:00:00+05:30',10),
 ('s2','ctr1','c5','2026-09-01T10:00:00+05:30',3),
 ('s3','ctr1','c6','2026-09-10T11:00:00+05:30',5),
 -- s5 at Main Center: finished c1 (100%) and c2 (92%), then left
 ('s5','ctr1','c1','2026-07-15T09:00:00+05:30',12),
 ('s5','ctr1','c2','2026-08-25T09:00:00+05:30',11),
 -- s5 at Second Center: only started SQL. Second Center knows nothing of c1/c2.
 ('s5','ctr2','c4','2026-09-25T09:00:00+05:30',2)
ON CONFLICT DO NOTHING;

INSERT INTO activity_events (learner_id, center_id, course_id, occurred_at) VALUES
 ('s1','ctr1','c1','2026-09-14T18:00:00+05:30'),
 ('s1','ctr1','c2','2026-10-04T20:15:00+05:30'),
 ('s1','ctr1','c3','2026-10-05T12:00:00+05:30'),
 ('s2','ctr1','c4','2026-08-30T17:00:00+05:30'),
 ('s2','ctr1','c5','2026-09-28T16:40:00+05:30'),
 ('s3','ctr1','c6','2026-10-03T21:10:00+05:30'),
 ('s5','ctr1','c1','2026-08-10T10:00:00+05:30'),
 ('s5','ctr1','c1','2026-08-20T19:30:00+05:30'),
 ('s5','ctr1','c2','2026-09-05T18:00:00+05:30'),
 ('s5','ctr1','c2','2026-09-18T20:00:00+05:30'),
 ('s5','ctr2','c4','2026-10-04T17:45:00+05:30')
ON CONFLICT DO NOTHING;

-- ===== certificates: pin demo codes and realistic issue dates =====
-- Real codes are random (see new_certificate_code). These are fixed only so the
-- walkthrough/README can quote them. Issue date = last activity on that course.
UPDATE certificates c
SET code = v.code,
    issued_at = COALESCE(
      (SELECT max(a.occurred_at) FROM activity_events a
        WHERE a.learner_id = c.learner_id
          AND a.center_id  = c.issued_by_center_id
          AND a.course_id  = c.course_id),
      c.issued_at)
FROM (VALUES
 ('s1','c1','ctr1','DEMO-S1-C1'),
 ('s1','c2','ctr1','DEMO-S1-C2'),
 ('s2','c4','ctr1','DEMO-S2-C4'),
 ('s5','c1','ctr1','DEMO-S5-C1'),
 ('s5','c2','ctr1','DEMO-S5-C2')
) AS v(learner_id, course_id, center_id, code)
WHERE c.learner_id = v.learner_id
  AND c.course_id = v.course_id
  AND c.issued_by_center_id = v.center_id;

COMMIT;
