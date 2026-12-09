export type LearnerStatus =
  | "not_started"
  | "at_risk"
  | "on_track"
  | "completed"
  | "former_member";
export type CourseStatus = "completed" | "at_risk" | "on_track" | "incomplete";
export type ProfileCourseStatus =
  | "completed"
  | "at_risk"
  | "on_track"
  | "incomplete";
export type GoalStepState = "completed" | "in_progress" | "available" | "locked";
export type RecommendationAction = "continue" | "enroll" | "none";

export interface Coach {
  id: string;
  name: string;
  center_id: string;
  center_name: string;
}

export interface StuckCourse {
  course_id: string;
  title: string;
  percent: number;
}

export interface Student {
  id: string;
  name: string;
  status: LearnerStatus;
  inactive_days: number | null;
  active_days_7: number;
  stuck_course: StuckCourse | null;
  is_current_member: boolean;
  left_at: string | null;
}

export interface StudentCourse {
  course_id: string;
  title: string;
  percent: number;
  completed_lessons: number;
  total_lessons: number;
  status: CourseStatus;
  inactive_days: number;
  enrolled_at: string;
  last_active_at: string | null;
}

export interface Goal {
  skill: string;
  earned: boolean;
}

export interface Recommendation {
  action: RecommendationAction;
  course_id: string | null;
  course_title: string | null;
  reason: string;
}

export interface GoalStep {
  course_id: string;
  title: string;
  state: GoalStepState;
  missing_prerequisites: MissingPrerequisite[];
  via_certificate: boolean;
}

export interface MissingPrerequisite {
  course_id: string;
  title: string;
}

export interface GoalPath {
  goal: string;
  steps: GoalStep[];
}

export interface StudentDetail {
  id: string;
  name: string;
  as_of_date: string;
  status: LearnerStatus;
  goals: Goal[];
  earned_skills: string[];
  active_days_7: number;
  is_current_member: boolean;
  left_at: string | null;
  certificates_used: CertificateUsed[];
  courses: StudentCourse[];
  recommendation: Recommendation;
  goal_paths: GoalPath[];
}

export interface CertificateUsed {
  course_id: string;
  course_title: string;
  issued_at: string;
  submitted_at: string;
}

export interface Learner {
  id: string;
  name: string;
}

export interface CenterRef {
  id: string;
  name: string;
}

export interface Membership {
  center_id: string;
  center_name: string;
  start_at: string;
  end_at: string | null;
  is_current: boolean;
}

export interface ProfileCourse {
  course_id: string;
  title: string;
  percent: number;
  completed_lessons: number;
  total_lessons: number;
  enrolled_at: string;
  last_active_at: string | null;
  status: ProfileCourseStatus;
}

export interface ProfileCenter {
  center_id: string;
  center_name: string;
  is_current: boolean;
  courses: ProfileCourse[];
}

export interface WalletCertificate {
  code: string;
  course_id: string;
  course_title: string;
  issued_at: string;
  issued_by_center: CenterRef;
  submitted_to_current_center: boolean;
  submitted_at: string | null;
}

export interface LearnerProfile {
  learner: Learner;
  as_of_date: string;
  goals: Goal[];
  earned_skills: string[];
  current_center: CenterRef | null;
  memberships: Membership[];
  centers: ProfileCenter[];
  certificates: WalletCertificate[];
}

interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiErrorBody {
  error: ApiErrorDetail;
}
