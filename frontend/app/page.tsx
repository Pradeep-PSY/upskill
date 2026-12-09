"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StudentDetail } from "@/components/StudentDetail";
import { StudentList } from "@/components/StudentList";
import { ApiError, enrollStudent, getCoaches, getStudent, getStudents } from "@/lib/api";
import type { Coach, Student, StudentDetail as StudentDetailData } from "@/lib/types";

interface KeyedError {
  key: string;
  message: string;
  status: number;
}

interface EnrollmentFeedback {
  courseId: string;
  kind: "success" | "error";
  message: string;
}

interface Selection {
  coachId: string | null;
  studentId: string | null;
}

function readSelection(): Selection {
  const params = new URLSearchParams(window.location.search);
  return {
    coachId: params.get("coach"),
    studentId: params.get("student"),
  };
}

function writeSelection(coachId: string | null, studentId: string | null, replace = false): void {
  const params = new URLSearchParams(window.location.search);
  if (coachId) {
    params.set("coach", coachId);
  } else {
    params.delete("coach");
  }
  if (studentId) {
    params.set("student", studentId);
  } else {
    params.delete("student");
  }
  const query = params.toString();
  const url = `${window.location.pathname}${query ? `?${query}` : ""}${window.location.hash}`;
  if (replace) {
    window.history.replaceState({ upskill: true }, "", url);
  } else {
    window.history.pushState({ upskill: true }, "", url);
  }
}

function errorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return "Something went wrong. Please try again.";
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

function BrandMark() {
  return (
    <span
      aria-hidden="true"
      className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest text-lg font-bold text-white"
    >
      U
    </span>
  );
}

export default function HomePage() {
  const [coaches, setCoaches] = useState<Coach[] | null>(null);
  const [coachesError, setCoachesError] = useState<string | null>(null);
  const [coachesRetry, setCoachesRetry] = useState(0);
  const [coachId, setCoachId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [students, setStudents] = useState<Student[] | null>(null);
  const [studentsCoachId, setStudentsCoachId] = useState<string | null>(null);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsError, setStudentsError] = useState<KeyedError | null>(null);
  const [studentsRetry, setStudentsRetry] = useState(0);
  const [detail, setDetail] = useState<StudentDetailData | null>(null);
  const [detailKey, setDetailKey] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<KeyedError | null>(null);
  const [detailRetry, setDetailRetry] = useState(0);
  const [pendingCourseId, setPendingCourseId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<EnrollmentFeedback | null>(null);
  const [highlightedCourseId, setHighlightedCourseId] = useState<string | null>(null);
  const selectionRef = useRef<Selection>({ coachId: null, studentId: null });
  const enrollmentController = useRef<AbortController | null>(null);

  const currentDetailKey = coachId && studentId ? `${coachId}:${studentId}` : null;
  const currentStudents = studentsCoachId === coachId ? students : null;
  const currentStudentsError =
    studentsError?.key === coachId ? studentsError.message : null;
  const currentStudentsLoading =
    coachId !== null &&
    (studentsLoading || (studentsCoachId !== coachId && currentStudentsError === null));
  const currentDetail = detailKey === currentDetailKey ? detail : null;
  const currentDetailError =
    detailError?.key === currentDetailKey ? detailError : null;
  const currentDetailLoading =
    currentDetailKey !== null &&
    (detailLoading || (detailKey !== currentDetailKey && currentDetailError === null));
  const currentDetailNotFound = currentDetailError?.status === 404;

  const updateSelection = useCallback(
    (nextCoachId: string | null, nextStudentId: string | null, replace = false) => {
      if (
        selectionRef.current.coachId !== nextCoachId ||
        selectionRef.current.studentId !== nextStudentId
      ) {
        enrollmentController.current?.abort();
        enrollmentController.current = null;
        setPendingCourseId(null);
        setFeedback(null);
        setHighlightedCourseId(null);
      }
      selectionRef.current = { coachId: nextCoachId, studentId: nextStudentId };
      setCoachId(nextCoachId);
      setStudentId(nextStudentId);
      writeSelection(nextCoachId, nextStudentId, replace);
    },
    [],
  );

  useEffect(() => {
    const selection = readSelection();
    selectionRef.current = selection;
    setCoachId(selection.coachId);
    setStudentId(selection.studentId);

    const handlePopState = () => {
      const current = readSelection();
      enrollmentController.current?.abort();
      enrollmentController.current = null;
      setPendingCourseId(null);
      setFeedback(null);
      setHighlightedCourseId(null);
      selectionRef.current = current;
      setCoachId(current.coachId);
      setStudentId(current.studentId);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCoaches(null);
    setCoachesError(null);
    getCoaches(controller.signal)
      .then(setCoaches)
      .catch((error: unknown) => {
        if (!isAbortError(error)) {
          setCoachesError(errorMessage(error));
        }
      });
    return () => controller.abort();
  }, [coachesRetry]);

  useEffect(() => {
    if (coaches === null) {
      return;
    }
    if (coaches.length === 0) {
      if (coachId !== null || studentId !== null) {
        updateSelection(null, null, true);
      }
      return;
    }
    if (coachId && coaches.some((coach) => coach.id === coachId)) {
      return;
    }
    updateSelection(coaches[0].id, studentId, true);
  }, [coaches, coachId, studentId, updateSelection]);

  useEffect(() => {
    if (
      coachId === null ||
      coaches === null ||
      !coaches.some((coach) => coach.id === coachId)
    ) {
      setStudentsLoading(false);
      return;
    }
    const controller = new AbortController();
    setStudents(null);
    setStudentsCoachId(null);
    setStudentsError(null);
    setStudentsLoading(true);
    getStudents(coachId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setStudents(result);
          setStudentsCoachId(coachId);
        }
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) {
          setStudentsError({ key: coachId, message: errorMessage(error), status: 0 });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setStudentsLoading(false);
        }
      });
    return () => controller.abort();
  }, [coachId, coaches, studentsRetry]);

  useEffect(() => {
    if (coachId === null || studentId === null) {
      setDetailLoading(false);
      return;
    }
    const key = `${coachId}:${studentId}`;
    const controller = new AbortController();
    setDetail(null);
    setDetailKey(null);
    setDetailError(null);
    setDetailLoading(true);
    getStudent(coachId, studentId, controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) {
          setDetail(result);
          setDetailKey(key);
        }
      })
      .catch((error: unknown) => {
        if (!isAbortError(error)) {
          setDetailError({
            key,
            message: errorMessage(error),
            status: error instanceof ApiError ? error.status : 0,
          });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      });
    return () => controller.abort();
  }, [coachId, studentId, detailRetry]);

  useEffect(() => {
    return () => {
      enrollmentController.current?.abort();
      enrollmentController.current = null;
    };
  }, [coachId, studentId]);

  function retryStudents() {
    setStudentsError(null);
    setStudentsRetry((value) => value + 1);
  }

  function retryDetail() {
    setDetailError(null);
    setDetailRetry((value) => value + 1);
  }

  async function handleEnroll(courseId: string) {
    const selectedCoach = coachId;
    const selectedStudent = studentId;
    if (!selectedCoach || !selectedStudent || pendingCourseId !== null) {
      return;
    }

    const controller = new AbortController();
    enrollmentController.current = controller;
    setPendingCourseId(courseId);
    setFeedback(null);

    try {
      const updatedDetail = await enrollStudent(
        selectedCoach,
        selectedStudent,
        courseId,
        controller.signal,
      );
      if (
        controller.signal.aborted ||
        selectionRef.current.coachId !== selectedCoach ||
        selectionRef.current.studentId !== selectedStudent
      ) {
        return;
      }
      setDetail(updatedDetail);
      setDetailKey(`${selectedCoach}:${selectedStudent}`);
      setFeedback({
        courseId,
        kind: "success",
        message: "Enrollment successful. Your course list is up to date.",
      });
      setStudentsRetry((value) => value + 1);
    } catch (error: unknown) {
      if (isAbortError(error) || controller.signal.aborted) {
        return;
      }
      const message = errorMessage(error);
      setFeedback({ courseId, kind: "error", message });

      if (error instanceof ApiError && error.status === 409) {
        setStudentsRetry((value) => value + 1);
        try {
          const refreshed = await getStudent(
            selectedCoach,
            selectedStudent,
            controller.signal,
          );
          if (!controller.signal.aborted) {
            setDetail(refreshed);
            setDetailKey(`${selectedCoach}:${selectedStudent}`);
          }
        } catch (refreshError: unknown) {
          if (!isAbortError(refreshError) && !controller.signal.aborted) {
            setFeedback({
              courseId,
              kind: "error",
              message: `${message} The learner details could not be refreshed.`,
            });
          }
        }
      }
    } finally {
      if (!controller.signal.aborted) {
        setPendingCourseId(null);
        enrollmentController.current = null;
      }
    }
  }

  function goToCourse(courseId: string) {
    setHighlightedCourseId(courseId);
    window.setTimeout(() => {
      setHighlightedCourseId((current) => (current === courseId ? null : current));
    }, 2200);
    window.requestAnimationFrame(() => {
      const courseElement = document.getElementById(`course-${courseId}`);
      if (courseElement) {
        courseElement.scrollIntoView({ behavior: "smooth", block: "center" });
        courseElement.focus({ preventScroll: true });
      }
    });
  }

  function goBackToList() {
    setFeedback(null);
    updateSelection(coachId, null, true);
  }

  const selectedCoach = coaches?.find((coach) => coach.id === coachId) ?? null;
  const listError = currentStudentsError ?? (!coachId ? coachesError : null);
  const listLoading =
    (coaches === null && coachesError === null) || currentStudentsLoading;
  const retryList = !coachId && coachesError
    ? () => setCoachesRetry((value) => value + 1)
    : retryStudents;

  return (
    <main className="min-h-screen">
      <header className="border-b border-line bg-white/90">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <BrandMark />
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-forest">
                Learning dashboard
              </p>
              <p className="text-xl font-semibold tracking-tight text-ink">Upskill</p>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto sm:justify-end">
            <label className="min-w-0 flex-1 sm:flex-none">
              <span className="sr-only">Choose coach and center</span>
              <select
                value={coachId ?? ""}
                disabled={coaches === null || coaches.length === 0}
                onChange={(event) =>
                  updateSelection(event.target.value || null, studentId)
                }
                className="min-h-11 w-full max-w-full rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink focus:border-forest sm:min-w-56"
              >
                {coaches === null && <option value="">Loading coaches…</option>}
                {coaches?.length === 0 && <option value="">No coaches found</option>}
                {coaches?.map((coach) => (
                  <option key={coach.id} value={coach.id}>
                    {coach.name} · {coach.center_name}
                  </option>
                ))}
              </select>
            </label>
            {currentDetail && (
              <p className="w-full text-xs text-muted sm:w-auto">
                Data as of{" "}
                <span className="font-semibold text-ink">
                  {currentDetail.as_of_date}
                </span>
              </p>
            )}
          </div>
        </div>
        {coachesError && (
          <div role="alert" className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 pb-3 text-sm text-rose-700 sm:px-6 lg:px-8">
            <span>Couldn’t load coaches: {coachesError}</span>
            <button
              type="button"
              className="min-h-10 rounded-lg border border-rose-200 bg-white px-3 font-semibold"
              onClick={() => setCoachesRetry((value) => value + 1)}
            >
              Retry
            </button>
          </div>
        )}
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-5 px-4 py-5 sm:px-6 sm:py-7 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-7 lg:px-8">
        <div className={studentId ? "hidden lg:block" : "block"}>
          <StudentList
            students={currentStudents}
            selectedId={studentId}
            loading={listLoading}
            error={listError}
            onRetry={retryList}
            onSelect={(nextStudentId) => updateSelection(coachId, nextStudentId)}
          />
        </div>

        <section className={studentId ? "block" : "hidden lg:block"} aria-label="Selected learner details">
          {studentId ? (
            <StudentDetail
              detail={currentDetail}
              loading={currentDetailLoading}
              error={currentDetailError?.message ?? null}
              notFound={currentDetailNotFound}
              pendingCourseId={pendingCourseId}
              highlightedCourseId={highlightedCourseId}
              feedback={feedback}
              onRetry={retryDetail}
              onBack={goBackToList}
              onEnroll={handleEnroll}
              onGoToCourse={goToCourse}
            />
          ) : (
            <div className="flex min-h-[440px] flex-col items-center justify-center rounded-3xl border border-dashed border-line bg-white/60 p-8 text-center">
              <span aria-hidden="true" className="flex h-14 w-14 items-center justify-center rounded-2xl bg-mint text-2xl text-forest">
                ↗
              </span>
              <h2 className="mt-4 text-lg font-semibold text-ink">Select a learner.</h2>
              <p className="mt-1 max-w-xs text-sm leading-6 text-muted">
                Choose someone from the list to see their goals, courses, and next step.
              </p>
            </div>
          )}
        </section>
      </div>

      <footer className="mx-auto max-w-[1440px] px-4 pb-6 text-center text-xs text-muted sm:px-6 lg:px-8">
        A clear view of learning progress, one next step at a time.
        {selectedCoach && <span className="sr-only">Current center: {selectedCoach.center_name}</span>}
      </footer>
    </main>
  );
}
