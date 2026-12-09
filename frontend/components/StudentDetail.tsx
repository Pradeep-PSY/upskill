"use client";

import type { GoalStep, StudentDetail as StudentDetailData, StudentCourse } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

interface EnrollmentFeedback {
  courseId: string;
  kind: "success" | "error";
  message: string;
}

interface StudentDetailProps {
  detail: StudentDetailData | null;
  loading: boolean;
  error: string | null;
  notFound: boolean;
  pendingCourseId: string | null;
  highlightedCourseId: string | null;
  feedback: EnrollmentFeedback | null;
  onRetry: () => void;
  onBack: () => void;
  onEnroll: (courseId: string) => void;
  onGoToCourse: (courseId: string) => void;
}

function DetailSkeleton() {
  return (
    <div className="space-y-4" aria-label="Loading learner details" aria-busy="true">
      <div className="rounded-3xl border border-line bg-white p-6">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton mt-4 h-8 w-56" />
        <div className="skeleton mt-4 h-5 w-36" />
      </div>
      <div className="rounded-3xl border border-line bg-white p-6">
        <div className="skeleton h-4 w-36" />
        <div className="skeleton mt-5 h-20 w-full" />
      </div>
      <div className="rounded-3xl border border-line bg-white p-6">
        <div className="skeleton h-4 w-28" />
        <div className="skeleton mt-5 h-24 w-full" />
      </div>
    </div>
  );
}

function Feedback({ feedback }: { feedback: EnrollmentFeedback | null }) {
  if (!feedback) {
    return null;
  }
  return (
    <p
      role={feedback.kind === "error" ? "alert" : "status"}
      className={`mt-3 text-sm leading-6 ${
        feedback.kind === "error" ? "text-rose-700" : "text-emerald-800"
      }`}
    >
      {feedback.message}
    </p>
  );
}

function CourseCard({
  course,
  highlighted,
}: {
  course: StudentCourse;
  highlighted: boolean;
}) {
  return (
    <article
      id={`course-${course.course_id}`}
      tabIndex={-1}
      className={`scroll-mt-24 rounded-2xl border bg-white p-4 shadow-sm transition-colors ${
        highlighted ? "course-highlight border-forest" : "border-line"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-ink">{course.title}</h3>
          <p className="mt-1 text-xs text-muted">
            {course.completed_lessons} / {course.total_lessons} lessons
          </p>
        </div>
        <StatusBadge status={course.status} />
      </div>
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-ink">{course.percent}% complete</span>
          <span className="text-muted">80% completion marker</span>
        </div>
        <div
          role="meter"
          aria-label={`${course.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={course.percent}
          className="relative h-2.5 rounded-full bg-slate-100"
        >
          <div
            className="h-full rounded-full bg-forest transition-[width]"
            style={{ width: `${Math.min(course.percent, 100)}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute -top-1 h-4 w-0.5 bg-amber-500"
            style={{ left: "80%" }}
          />
        </div>
      </div>
      <p className="mt-3 text-xs text-muted">
        {course.last_active_at === null
          ? "No activity yet"
          : course.inactive_days === 0
            ? "Last active today"
            : `Last active ${course.inactive_days} ${
                course.inactive_days === 1 ? "day" : "days"
              } ago`}
      </p>
    </article>
  );
}

function StepState({ state }: { state: GoalStep["state"] }) {
  const styles: Record<GoalStep["state"], string> = {
    completed: "border-emerald-200 bg-emerald-50 text-emerald-800",
    in_progress: "border-sky-200 bg-sky-50 text-sky-800",
    available: "border-forest/20 bg-mint text-forest",
    locked: "border-slate-200 bg-slate-100 text-slate-600",
  };
  const label: Record<GoalStep["state"], string> = {
    completed: "Completed",
    in_progress: "In progress",
    available: "Available",
    locked: "Locked",
  };
  return (
    <span className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${styles[state]}`}>
      {label[state]}
    </span>
  );
}

function formatStateDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00`);
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parsed);
}

function formatStateDateTime(date: string): string {
  const parsed = new Date(date);
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric", year: "numeric" }).format(parsed);
}

export function StudentDetail({
  detail,
  loading,
  error,
  notFound,
  pendingCourseId,
  highlightedCourseId,
  feedback,
  onRetry,
  onBack,
  onEnroll,
  onGoToCourse,
}: StudentDetailProps) {
  if (loading) {
    return (
      <>
        <button type="button" onClick={onBack} className="button-secondary mb-3 md:hidden">
          ← Back to learners
        </button>
        <DetailSkeleton />
      </>
    );
  }

  if (notFound) {
    return (
      <section className="rounded-3xl border border-line bg-white px-6 py-12 text-center shadow-card">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">Learner</p>
        <h1 className="mt-3 text-2xl font-semibold text-ink">Learner not found</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted">
          This learner isn’t available in the selected coach’s center.
        </p>
        <button type="button" onClick={onBack} className="button-primary mt-6">
          Back to learners
        </button>
      </section>
    );
  }

  if (error || !detail) {
    return (
      <>
        <button type="button" onClick={onBack} className="button-secondary mb-3 md:hidden">
          ← Back to learners
        </button>
        <section className="rounded-3xl border border-rose-200 bg-white px-6 py-10 text-center shadow-card">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-rose-700">Connection issue</p>
          <h1 className="mt-3 text-xl font-semibold text-ink">Couldn’t load this learner</h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
            {error ?? "The learner details are not available right now."}
          </p>
          <button type="button" onClick={onRetry} className="button-primary mt-6">
            Retry
          </button>
        </section>
      </>
    );
  }

  const recommendation = detail.recommendation;
  const recommendationCourseId = recommendation.course_id;
  const recommendationFeedback =
    recommendationCourseId && feedback?.courseId === recommendationCourseId ? feedback : null;

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className="button-secondary mb-0 md:hidden">
        ← Back to learners
      </button>
      <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">
              Learner snapshot
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
              {detail.name}
            </h1>
          </div>
          <StatusBadge status={detail.status} />
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-line pt-4 text-sm">
          <p className="text-muted">
            <span className="font-semibold text-ink">{detail.active_days_7} / 7</span>
            {" "}active days
          </p>
          <p className="text-muted">
            Data as of <span className="font-medium text-ink">{formatStateDate(detail.as_of_date)}</span>
          </p>
        </div>
      </section>

      {!detail.is_current_member && (
        <section role="status" className="rounded-2xl border border-slate-300 bg-slate-100 p-4 text-sm text-slate-700">
          <p className="font-semibold">No longer a member of this center. Left on {detail.left_at ? formatStateDateTime(detail.left_at) : "an unknown date"}. Showing only data from this center.</p>
        </section>
      )}

      <section aria-labelledby="recommendation-title" className="rounded-3xl bg-ink p-5 text-white shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-200">
            Your next step
          </p>
          <span className="rounded-full border border-white/20 px-2.5 py-1 text-[11px] font-semibold text-white/75">
            Recommend next
          </span>
        </div>
        <h2 id="recommendation-title" className="mt-3 text-xl font-semibold">
          {recommendation.course_title ?? "Keep building your skills"}
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-white/75">
          {recommendation.reason}
        </p>
        {recommendation.action === "enroll" && recommendationCourseId && detail.is_current_member && (
          <button
            type="button"
            disabled={pendingCourseId !== null}
            onClick={() => onEnroll(recommendationCourseId)}
            className="button-light mt-5"
          >
            {pendingCourseId === recommendationCourseId ? "Enrolling…" : "Enroll"}
          </button>
        )}
        {recommendation.action === "continue" && recommendationCourseId && detail.is_current_member && (
          <button
            type="button"
            onClick={() => onGoToCourse(recommendationCourseId)}
            className="button-light mt-5"
          >
            Go to course
          </button>
        )}
        {recommendationFeedback && (
          <p
            role={recommendationFeedback.kind === "error" ? "alert" : "status"}
            className={`mt-3 text-sm ${
              recommendationFeedback.kind === "error" ? "text-rose-200" : "text-emerald-200"
            }`}
          >
            {recommendationFeedback.message}
          </p>
        )}
      </section>

      <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Direction</p>
            <h2 className="mt-1 text-lg font-semibold text-ink">Goals</h2>
          </div>
          {detail.earned_skills.length > 0 && (
            <p className="text-xs text-muted">
              {detail.earned_skills.length} earned skill{detail.earned_skills.length === 1 ? "" : "s"}
            </p>
          )}
        </div>
        {detail.goals.length === 0 ? (
          <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
            No goals have been set yet.
          </p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {detail.goals.map((goal) => (
              <li
                key={goal.skill}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium ${
                  goal.earned
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-line bg-paper text-ink"
                }`}
              >
                {goal.skill}
                <span className="ml-2 text-xs">{goal.earned ? "Earned" : "Goal"}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-sm font-semibold text-ink">Earned skills</h3>
          {detail.earned_skills.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No earned skills yet.</p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {detail.earned_skills.map((skill) => (
                <li
                  key={skill}
                  className="rounded-lg bg-mint px-2.5 py-1.5 text-xs font-semibold text-forest"
                >
                  {skill}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="courses-title" className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Learning in progress</p>
            <h2 id="courses-title" className="mt-1 text-lg font-semibold text-ink">My courses</h2>
          </div>
          {detail.courses.length > 0 && (
            <span className="text-xs text-muted">{detail.courses.length} enrolled</span>
          )}
        </div>
        {detail.courses.length === 0 ? (
          <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
            No courses yet. Start with the recommendation above.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {detail.courses.map((course) => (
              <CourseCard
                key={course.course_id}
                course={course}
                highlighted={highlightedCourseId === course.course_id}
              />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="certificates-title" className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Recognized learning</p>
        <h2 id="certificates-title" className="mt-1 text-lg font-semibold text-ink">Certificates accepted here</h2>
        {detail.certificates_used.length === 0 ? (
          <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm text-muted">No certificates submitted to this center.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {detail.certificates_used.map((certificate) => (
              <div key={certificate.course_id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line px-4 py-3">
                <span className="font-semibold text-ink">{certificate.course_title}</span>
                <span className="text-xs text-muted">Submitted {formatStateDateTime(certificate.submitted_at)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="paths-title" className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">Step by step</p>
        <h2 id="paths-title" className="mt-1 text-lg font-semibold text-ink">Path to goal</h2>
        {detail.goal_paths.length === 0 ? (
          <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
            No goals to map yet.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {detail.goal_paths.map((path) => (
              <div key={path.goal} className="rounded-2xl border border-line p-4">
                <h3 className="font-semibold text-ink">{path.goal}</h3>
                <ol className="mt-3 space-y-3">
                  {path.steps.map((step, index) => {
                    const earlierUnfinished = path.steps
                      .slice(0, index)
                      .find((earlier) => earlier.state !== "completed");
                    return (
                      <li
                        key={`${path.goal}-${step.course_id}`}
                        className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 first:border-t-0 first:pt-0"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-ink">
                            <span className="mr-2 text-xs text-muted">{index + 1}.</span>
                            {step.title}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <StepState state={step.state} />
                            {step.via_certificate && (
                              <span className="inline-flex rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                                Completed via certificate
                              </span>
                            )}
                            {step.state === "locked" && (
                              <span className="text-xs text-muted">
                                Locked. Finish{" "}
                                {step.missing_prerequisites.length > 0
                                  ? step.missing_prerequisites.map((item) => item.title).join(", ")
                                  : earlierUnfinished?.title ?? "the prerequisites"}
                                {" "}first, or the learner can submit a certificate for it.
                              </span>
                            )}
                          </div>
                        </div>
                        {step.state === "available" && detail.is_current_member && (
                          <div className="shrink-0">
                            <button
                              type="button"
                              disabled={pendingCourseId !== null}
                              onClick={() => onEnroll(step.course_id)}
                              className="button-secondary"
                            >
                              {pendingCourseId === step.course_id ? "Enrolling…" : "Enroll"}
                            </button>
                            {feedback?.courseId === step.course_id && (
                              <Feedback feedback={feedback} />
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
