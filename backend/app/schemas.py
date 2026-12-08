from datetime import datetime
from pydantic import BaseModel, ConfigDict


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


class CoachOut(BaseModel):
    id: str
    name: str
    center_name: str


class StuckCourseOut(BaseModel):
    course_id: str
    title: str
    percent: int


class StudentOut(BaseModel):
    id: str
    name: str
    status: str
    inactive_days: int | None
    active_days_7: int
    stuck_course: StuckCourseOut | None


class StudentCourseOut(BaseModel):
    course_id: str
    title: str
    percent: int
    completed_lessons: int
    total_lessons: int
    status: str
    inactive_days: int
    enrolled_at: datetime
    last_active_at: datetime | None


class GoalOut(BaseModel):
    skill: str
    earned: bool


class RecommendationOut(BaseModel):
    action: str
    course_id: str | None
    course_title: str | None
    reason: str


class GoalStepOut(BaseModel):
    course_id: str
    title: str
    state: str


class GoalPathOut(BaseModel):
    goal: str
    steps: list[GoalStepOut]


class StudentDetailOut(BaseModel):
    id: str
    name: str
    as_of_date: str
    status: str
    goals: list[GoalOut]
    earned_skills: list[str]
    active_days_7: int
    courses: list[StudentCourseOut]
    recommendation: RecommendationOut
    goal_paths: list[GoalPathOut]


class EnrollIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    course_id: str
