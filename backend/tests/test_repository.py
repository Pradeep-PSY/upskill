from types import SimpleNamespace

from app.models import Course, CoursePrerequisite, CourseSkill, LearnerGoal
from app.repository import Repository


class ScalarResult:
    def __init__(self, values):
        self.values = values

    def scalars(self):
        return iter(self.values)


class CatalogSession:
    def __init__(self):
        self.rows = {
            Course: [SimpleNamespace(id="c1")],
            CoursePrerequisite: [
                SimpleNamespace(course_id="c2", prerequisite_id="c1"),
            ],
            CourseSkill: [SimpleNamespace(course_id="c1", skill_id="html")],
            LearnerGoal: [SimpleNamespace(learner_id="s1", skill_id="html")],
        }

    def execute(self, statement):
        entity = statement.column_descriptions[0]["entity"]
        return ScalarResult(self.rows[entity])


def test_catalog_reads_mapped_entities_from_scalar_results():
    catalog = Repository(CatalogSession()).catalog()

    assert [course.id for course in catalog["courses"]] == ["c1"]
    assert catalog["prerequisites"] == [("c2", "c1")]
    assert catalog["course_skills"] == [("c1", "html")]
