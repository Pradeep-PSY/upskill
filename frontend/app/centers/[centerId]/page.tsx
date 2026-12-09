"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ProfileHeader } from "@/components/ProfileHeader";
import { StudentDetail } from "@/components/StudentDetail";
import { StudentList } from "@/components/StudentList";
import {
  ApiError,
  enrollStudent,
  getCoaches,
  getStudent,
  getStudents,
} from "@/lib/api";
import type {
  Coach,
  Student,
  StudentDetail as StudentDetailData,
} from "@/lib/types";
import Link from "next/link";

interface Feedback {
  courseId: string;
  kind: "success" | "error";
  message: string;
}

export default function CenterDashboardPage() {
  const params = useParams<{ centerId: string }>();
  const centerId = decodeURIComponent(params.centerId);
  const searchParams = useSearchParams();
  const router = useRouter();
  const selectedId = searchParams.get("student");

  const [coaches, setCoaches] = useState<Coach[] | null>(null);
  const [students, setStudents] = useState<Student[] | null>(null);
  const [detail, setDetail] = useState<StudentDetailData | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [studentsError, setStudentsError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [detailNotFound, setDetailNotFound] = useState(false);
  const [retry, setRetry] = useState(0);
  const [detailRetry, setDetailRetry] = useState(0);
  const [pendingCourseId, setPendingCourseId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [highlightedCourseId, setHighlightedCourseId] = useState<string | null>(
    null,
  );
  const enrollmentController = useRef<AbortController | null>(null);

  const coach = coaches?.find((item) => item.center_id === centerId) ?? null;
  const coachId = coach?.id ?? null;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setCoaches(null);
    getCoaches(controller.signal)
      .then(setCoaches)
      .catch((caught: unknown) => {
        if (!(caught instanceof Error && caught.name === "AbortError")) {
          setError(
            caught instanceof Error
              ? caught.message
              : "Couldn’t load the center.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (!coachId) return;
    const controller = new AbortController();
    setStudents(null);
    setStudentsError(null);
    getStudents(coachId, controller.signal)
      .then(setStudents)
      .catch((caught: unknown) => {
        if (!(caught instanceof Error && caught.name === "AbortError")) {
          setStudentsError(
            caught instanceof Error
              ? caught.message
              : "Couldn’t load learners.",
          );
        }
      });
    return () => controller.abort();
  }, [coachId, retry]);

  useEffect(() => {
    if (!coachId || !selectedId) {
      setDetail(null);
      setDetailError(null);
      setDetailNotFound(false);
      return;
    }
    const key = `${coachId}:${selectedId}`;
    const controller = new AbortController();
    setDetail(null);
    setDetailKey(null);
    setDetailError(null);
    setDetailNotFound(false);
    getStudent(coachId, selectedId, controller.signal)
      .then((result) => {
        setDetail(result);
        setDetailKey(key);
      })
      .catch((caught: unknown) => {
        if (caught instanceof Error && caught.name === "AbortError") return;
        setDetailNotFound(caught instanceof ApiError && caught.status === 404);
        setDetailError(
          caught instanceof Error ? caught.message : "Couldn’t load learner.",
        );
      });
    return () => controller.abort();
  }, [coachId, selectedId, detailRetry]);

  const selectStudent = useCallback(
    (studentId: string) => {
      router.push(
        `/centers/${encodeURIComponent(centerId)}?student=${encodeURIComponent(studentId)}`,
      );
    },
    [centerId, router],
  );

  function goBack() {
    setFeedback(null);
    router.push(`/centers/${encodeURIComponent(centerId)}`);
  }

  async function handleEnroll(courseId: string) {
    if (!coachId || !selectedId || pendingCourseId !== null) return;
    const controller = new AbortController();
    enrollmentController.current = controller;
    setPendingCourseId(courseId);
    setFeedback(null);
    try {
      const updated = await enrollStudent(
        coachId,
        selectedId,
        courseId,
        controller.signal,
      );
      setDetail(updated);
      setDetailKey(`${coachId}:${selectedId}`);
      setFeedback({
        courseId,
        kind: "success",
        message: "Enrollment successful. Your course list is up to date.",
      });
      setRetry((value) => value + 1);
    } catch (caught: unknown) {
      if (caught instanceof Error && caught.name === "AbortError") return;
      const message =
        caught instanceof Error ? caught.message : "Enrollment failed.";
      setFeedback({ courseId, kind: "error", message });
      if (caught instanceof ApiError && caught.status === 409) {
        try {
          const refreshed = await getStudent(
            coachId,
            selectedId,
            controller.signal,
          );
          setDetail(refreshed);
          setDetailKey(`${coachId}:${selectedId}`);
        } catch {
          setFeedback({
            courseId,
            kind: "error",
            message: `${message} The learner details could not be refreshed.`,
          });
        }
      }
    } finally {
      setPendingCourseId(null);
      enrollmentController.current = null;
    }
  }

  function goToCourse(courseId: string) {
    setHighlightedCourseId(courseId);
    window.setTimeout(() => setHighlightedCourseId(null), 2200);
    window.requestAnimationFrame(() => {
      const element = document.getElementById(`course-${courseId}`);
      element?.scrollIntoView({ behavior: "smooth", block: "center" });
      element?.focus({ preventScroll: true });
    });
  }

  if (!loading && coaches !== null && coach === null) {
    return (
      <main className="min-h-screen">
        <ProfileHeader />
        <section className="mx-auto mt-16 max-w-lg rounded-3xl border border-line bg-white p-8 text-center">
          <h1 className="text-2xl font-semibold text-ink">Center not found</h1>
          <Link href="/centers" className="button-primary mt-6">
            Back to centers
          </Link>
        </section>
      </main>
    );
  }

  const currentDetail =
    detailKey === (coachId && selectedId ? `${coachId}:${selectedId}` : null)
      ? detail
      : null;

  return (
    <main className="min-h-screen">
      <ProfileHeader
        centerName={coach?.center_name}
        coachName={coach?.name}
        asOfDate={currentDetail?.as_of_date}
      />
      {error ? (
        <section
          role="alert"
          className="mx-auto mt-16 max-w-lg rounded-3xl border border-rose-200 bg-white p-8 text-center"
        >
          <p className="font-semibold text-ink">Couldn’t load the center</p>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <button
            type="button"
            className="button-primary mt-5"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry
          </button>
        </section>
      ) : (
        <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-5 px-4 py-5 sm:px-6 sm:py-7 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-7 lg:px-8">
          <div className={selectedId ? "hidden lg:block" : "block"}>
            <StudentList
              students={students}
              selectedId={selectedId}
              loading={!students && !studentsError && !!coachId}
              error={studentsError}
              onRetry={() => setRetry((value) => value + 1)}
              onSelect={selectStudent}
            />
          </div>
          <section
            className={selectedId ? "block" : "hidden lg:block"}
            aria-label="Selected learner details"
          >
            {selectedId ? (
              <StudentDetail
                detail={currentDetail}
                loading={!currentDetail && !detailError}
                error={detailError}
                notFound={detailNotFound}
                pendingCourseId={pendingCourseId}
                highlightedCourseId={highlightedCourseId}
                feedback={feedback}
                onRetry={() => setDetailRetry((value) => value + 1)}
                onBack={goBack}
                onEnroll={handleEnroll}
                onGoToCourse={goToCourse}
              />
            ) : (
              <div className="flex min-h-[440px] flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white/60 p-8 text-center">
                <h2 className="text-lg font-semibold text-ink">
                  Select a learner.
                </h2>
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
