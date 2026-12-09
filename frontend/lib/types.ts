export type LearnerStatus = "not_started" | "at_risk" | "on_track" | "completed";
export type CourseStatus = "completed" | "at_risk" | "on_track";
export type GoalStepState = "completed" | "in_progress" | "available" | "locked";
export type RecommendationAction = "continue" | "enroll" | "none";

export interface Coach {
  id: string;
  name: string;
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
  courses: StudentCourse[];
  recommendation: Recommendation;
  goal_paths: GoalPath[];
}

interface ApiErrorDetail {
  code: string;
  message: string;
}

export interface ApiErrorBody {
  error: ApiErrorDetail;
}
