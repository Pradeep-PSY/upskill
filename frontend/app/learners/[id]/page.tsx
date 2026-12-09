"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ProfileHeader } from "@/components/ProfileHeader";
import { ApiError, getLearnerProfile, submitCertificate } from "@/lib/api";
import type { LearnerProfile, ProfileCourse } from "@/lib/types";
import Link from "next/link";

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

function CourseCard({
  course,
  past,
}: {
  course: ProfileCourse;
  past: boolean;
}) {
  const label: Record<ProfileCourse["status"], string> = {
    completed: "Completed",
    on_track: "On track",
    at_risk: "At risk",
    incomplete: "Incomplete",
  };
  return (
    <article
      className={`rounded-2xl border p-4 ${past ? "border-slate-200 bg-slate-50" : "border-line bg-white"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-ink">{course.title}</h3>
          <p className="mt-1 text-xs text-muted">
            {course.completed_lessons} / {course.total_lessons} lessons
          </p>
        </div>
        <span
          className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${past ? "border-slate-200 bg-slate-100 text-slate-600" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}
        >
          {label[course.status]}
        </span>
      </div>
      <div className="mt-4">
        <div className="mb-2 flex justify-between text-xs">
          <span className="font-semibold text-ink">
            {course.percent}% complete
          </span>
          <span className="text-muted">80% marker</span>
        </div>
        <div
          role="progressbar"
          aria-label={`${course.title} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={course.percent}
          className="relative h-2.5 rounded-full bg-slate-200"
        >
          <div
            className="h-full rounded-full bg-forest"
            style={{ width: `${Math.min(course.percent, 100)}%` }}
          />
          <span
            aria-hidden="true"
            className="absolute -top-1 h-4 w-0.5 bg-amber-500"
            style={{ left: "80%" }}
          />
        </div>
      </div>
    </article>
  );
}

export default function LearnerProfilePage() {
  const params = useParams<{ id: string }>();
  const learnerId = decodeURIComponent(params.id);
  const [profile, setProfile] = useState<LearnerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [retry, setRetry] = useState(0);
  const [pendingCode, setPendingCode] = useState<string | null>(null);
  const [submitMessage, setSubmitMessage] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [inputCode, setInputCode] = useState("");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const submitController = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setProfile(null);
    setError(null);
    setNotFound(false);
    getLearnerProfile(learnerId, controller.signal)
      .then(setProfile)
      .catch((caught: unknown) => {
        if (caught instanceof Error && caught.name === "AbortError") return;
        setNotFound(caught instanceof ApiError && caught.status === 404);
        setError(
          caught instanceof Error
            ? caught.message
            : "Couldn’t load learner profile.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [learnerId, retry]);

  async function submit(code: string) {
    if (pendingCode !== null) return;
    const controller = new AbortController();
    submitController.current = controller;
    setPendingCode(code);
    setSubmitError(null);
    setSubmitMessage(null);
    try {
      const updated = await submitCertificate(
        learnerId,
        code.trim().toUpperCase(),
        controller.signal,
      );
      setProfile(updated);
      setInputCode("");
      const submitted = updated.certificates.find(
        (item) => item.code === code.trim().toUpperCase(),
      );
      setSubmitMessage(
        submitted
          ? `Submitted. ${updated.current_center?.name ?? "The center"} can now count ${submitted.course_title}.`
          : "Certificate submitted.",
      );
    } catch (caught: unknown) {
      if (caught instanceof Error && caught.name === "AbortError") return;
      setSubmitError(
        caught instanceof Error ? caught.message : "Submission failed.",
      );
    } finally {
      setPendingCode(null);
      submitController.current = null;
    }
  }

  async function copyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(
        () => setCopiedCode((current) => (current === code ? null : current)),
        1800,
      );
    } catch {
      setSubmitError("Copy failed. You can select and copy the code manually.");
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen">
        <ProfileHeader />
        <div
          className="mx-auto max-w-5xl space-y-4 px-4 py-8"
          aria-label="Loading learner profile"
          aria-busy="true"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className="skeleton h-40" />
          ))}
        </div>
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="min-h-screen">
        <ProfileHeader />
        <section className="mx-auto mt-16 max-w-lg rounded-3xl border border-line bg-white p-8 text-center">
          <h1 className="text-2xl font-semibold text-ink">Profile not found</h1>
          <Link href="/learners" className="button-primary mt-6">
            Back to learners
          </Link>
        </section>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="min-h-screen">
        <ProfileHeader />
        <section
          role="alert"
          className="mx-auto mt-16 max-w-lg rounded-3xl border border-rose-200 bg-white p-8 text-center"
        >
          <p className="font-semibold text-ink">Couldn’t load profile</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <button
            type="button"
            className="button-primary mt-5"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry
          </button>
        </section>
      </main>
    );
  }

  const orderedCenters = [...profile.centers].sort(
    (a, b) => Number(b.is_current) - Number(a.is_current),
  );

  return (
    <main className="min-h-screen">
      <ProfileHeader asOfDate={profile.as_of_date} />
      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6 sm:px-6 sm:py-8">
        <section className="rounded-3xl border border-line bg-white p-5 shadow-card sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">
            Viewing as learner
          </p>
          <h1 className="mt-2 text-3xl font-semibold text-ink">
            {profile.learner.name}
          </h1>
          <p className="mt-3 text-sm text-muted">
            Data as of{" "}
            <span className="font-semibold text-ink">
              {formatDate(profile.as_of_date)}
            </span>
          </p>
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Current center
          </p>
          <h2 className="mt-2 text-xl font-semibold text-ink">
            {profile.current_center?.name ??
              "You are not a member of any center right now."}
          </h2>
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-ink">Goals</h2>
          {profile.goals.length === 0 ? (
            <p className="mt-3 text-sm text-muted">
              No goals have been set yet.
            </p>
          ) : (
            <ul className="mt-3 flex flex-wrap gap-2">
              {profile.goals.map((goal) => (
                <li
                  key={goal.skill}
                  className={`rounded-full border px-3 py-1.5 text-sm ${goal.earned ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-line bg-paper"}`}
                >
                  {goal.skill}{" "}
                  <span className="text-xs">
                    {goal.earned ? "Earned" : "Goal"}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-5 text-sm font-semibold text-ink">Earned skills</h3>
          {profile.earned_skills.length === 0 ? (
            <p className="mt-2 text-sm text-muted">No earned skills yet.</p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-2">
              {profile.earned_skills.map((skill) => (
                <li
                  key={skill}
                  className="rounded-lg bg-mint px-2.5 py-1.5 text-xs font-semibold text-forest"
                >
                  {skill}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-ink">Centers timeline</h2>
          {profile.memberships.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No memberships yet.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {profile.memberships.map((membership) => (
                <li
                  key={`${membership.center_id}-${membership.start_at}`}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-3"
                >
                  <div>
                    <p className="font-semibold text-ink">
                      {membership.center_name}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {formatDate(membership.start_at)} –{" "}
                      {membership.end_at
                        ? formatDate(membership.end_at)
                        : "Present"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${membership.is_current ? "bg-mint text-forest" : "bg-slate-100 text-slate-600"}`}
                  >
                    {membership.is_current ? "Current" : "Past"}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-ink">
            My courses grouped by center
          </h2>
          {orderedCenters.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No courses yet.</p>
          ) : (
            <div className="mt-4 space-y-5">
              {orderedCenters.map((center) => (
                <div key={center.center_id}>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-semibold text-ink">
                      {center.center_name}
                    </h3>
                    {!center.is_current && (
                      <span className="text-xs font-semibold text-slate-500">
                        Past center
                      </span>
                    )}
                  </div>
                  {center.courses.length === 0 ? (
                    <p className="text-sm text-muted">No courses yet.</p>
                  ) : (
                    <div className="grid gap-3">
                      {center.courses.map((course) => (
                        <CourseCard
                          key={course.course_id}
                          course={course}
                          past={!center.is_current}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-semibold text-ink">Certificate wallet</h2>
          {profile.certificates.length === 0 ? (
            <p className="mt-4 rounded-xl bg-paper px-4 py-3 text-sm text-muted">
              No certificates yet. You earn one when a course reaches 80%.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {profile.certificates.map((certificate) => {
                const submitted = certificate.submitted_to_current_center;
                const issuedHere =
                  profile.current_center?.id ===
                  certificate.issued_by_center.id;
                return (
                  <article
                    key={certificate.code}
                    className="rounded-2xl border border-line p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-ink">
                          {certificate.course_title}
                        </h3>
                        <p className="mt-1 text-xs text-muted">
                          Issued {formatDate(certificate.issued_at)} · Issued by{" "}
                          {certificate.issued_by_center.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="button-secondary"
                        onClick={() => void copyCode(certificate.code)}
                      >
                        {copiedCode === certificate.code ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-3 font-mono text-sm text-ink">
                      {certificate.code}
                    </p>
                    {submitted ? (
                      <p className="mt-3 text-sm font-semibold text-emerald-800">
                        Submitted to {profile.current_center?.name} ·{" "}
                        {certificate.submitted_at
                          ? formatDate(certificate.submitted_at)
                          : ""}
                      </p>
                    ) : issuedHere ? (
                      <p className="mt-3 text-sm font-semibold text-slate-600">
                        Issued by your current center
                      </p>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          !profile.current_center || pendingCode !== null
                        }
                        className="button-primary mt-3"
                        onClick={() => void submit(certificate.code)}
                      >
                        {pendingCode === certificate.code
                          ? "Submitting…"
                          : `Submit to ${profile.current_center?.name ?? "center"}`}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          )}

          {!profile.current_center && (
            <p className="mt-4 text-sm text-muted">
              Certificate submission is unavailable because you are not a member
              of a current center.
            </p>
          )}
          {submitMessage && (
            <p
              aria-live="polite"
              className="mt-4 text-sm font-semibold text-emerald-800"
            >
              {submitMessage}
            </p>
          )}
          {submitError && (
            <p
              role="alert"
              aria-live="polite"
              className="mt-4 text-sm font-semibold text-rose-700"
            >
              {submitError}
            </p>
          )}

          <form
            className="mt-5 border-t border-line pt-5"
            onSubmit={(event) => {
              event.preventDefault();
              void submit(inputCode);
            }}
          >
            <label
              htmlFor="certificate-code"
              className="text-sm font-semibold text-ink"
            >
              Submit by code
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                id="certificate-code"
                value={inputCode}
                onChange={(event) => setInputCode(event.target.value)}
                disabled={!profile.current_center || pendingCode !== null}
                placeholder="Certificate code"
                className="min-h-11 min-w-0 flex-1 rounded-xl border border-line px-3 text-sm uppercase"
              />
              <button
                type="submit"
                disabled={
                  !profile.current_center ||
                  pendingCode !== null ||
                  inputCode.trim().length === 0
                }
                className="button-primary"
              >
                {pendingCode === inputCode.trim().toUpperCase()
                  ? "Submitting…"
                  : "Submit"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
