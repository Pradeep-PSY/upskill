from datetime import datetime
from pydantic import BaseModel, ConfigDict, field_validator


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail


class CoachOut(BaseModel):
    id: str
    name: str
    center_id: str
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
    is_current_member: bool
    left_at: datetime | None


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
    missing_prerequisites: list["MissingPrerequisiteOut"] = []
    via_certificate: bool = False


class MissingPrerequisiteOut(BaseModel):
    course_id: str
    title: str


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
    is_current_member: bool
    left_at: datetime | None
    certificates_used: list["CertificateUsedOut"]
    courses: list[StudentCourseOut]
    recommendation: RecommendationOut
    goal_paths: list[GoalPathOut]


class EnrollIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    course_id: str


class CertificateUsedOut(BaseModel):
    course_id: str
    course_title: str
    issued_at: datetime
    submitted_at: datetime


class LearnerOut(BaseModel):
    id: str
    name: str


class CenterRefOut(BaseModel):
    id: str
    name: str


class MembershipOut(BaseModel):
    center_id: str
    center_name: str
    start_at: datetime
    end_at: datetime | None
    is_current: bool


class ProfileCourseOut(BaseModel):
    course_id: str
    title: str
    percent: int
    completed_lessons: int
    total_lessons: int
    enrolled_at: datetime
    last_active_at: datetime | None
    status: str


class ProfileCenterOut(BaseModel):
    center_id: str
    center_name: str
    is_current: bool
    courses: list[ProfileCourseOut]


class WalletCertificateOut(BaseModel):
    code: str
    course_id: str
    course_title: str
    issued_at: datetime
    issued_by_center: CenterRefOut
    submitted_to_current_center: bool
    submitted_at: datetime | None


class LearnerProfileOut(BaseModel):
    learner: LearnerOut
    as_of_date: str
    goals: list[GoalOut]
    earned_skills: list[str]
    current_center: CenterRefOut | None
    memberships: list[MembershipOut]
    centers: list[ProfileCenterOut]
    certificates: list[WalletCertificateOut]


class CertificateSubmitIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    code: str

    @field_validator("code")
    @classmethod
    def validate_code(cls, value: str) -> str:
        normalized = value.strip().upper()
        if len(normalized) < 6 or len(normalized) > 32:
            raise ValueError("Invalid certificate code")
        if any(character not in "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-" for character in normalized):
            raise ValueError("Invalid certificate code")
        return normalized


GoalStepOut.model_rebuild()
StudentDetailOut.model_rebuild()
