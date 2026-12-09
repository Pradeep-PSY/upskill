"use client";

import { useState } from "react";
import type { Student } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

type Filter = "all" | "at_risk" | "former";

interface StudentListProps {
  students: Student[] | null;
  selectedId: string | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onSelect: (studentId: string) => void;
}

function StudentSkeleton() {
  return (
    <div className="animate-pulse rounded-2xl border border-line bg-white p-4">
      <div className="mb-3 h-4 w-32 rounded bg-slate-100" />
      <div className="h-3 w-48 rounded bg-slate-100" />
      <div className="mt-4 h-3 w-28 rounded bg-slate-100" />
    </div>
  );
}

function getReason(student: Student): string {
  if (student.status === "former_member") {
    return student.left_at
      ? `No longer a member · left ${formatDate(student.left_at)}`
      : "No longer a member";
  }
  if (student.inactive_days === null) {
    return "No courses started";
  }

  function formatDate(date: string): string {
    const parsed = new Date(date);
    return new Intl.DateTimeFormat("en", { day: "numeric", month: "short", year: "numeric" }).format(parsed);
  }
  const activity =
    student.inactive_days === 0
      ? "Active today"
      : `Inactive ${student.inactive_days} ${student.inactive_days === 1 ? "day" : "days"}`;
  if (!student.stuck_course) {
    return activity;
  }
  return `${activity} · ${student.stuck_course.title} ${student.stuck_course.percent}%`;
}

export function StudentList({
  students,
  selectedId,
  loading,
  error,
  onRetry,
  onSelect,
}: StudentListProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const rows = students ?? [];
  const counts = {
    at_risk: rows.filter((student) => student.status === "at_risk").length,
    not_started: rows.filter((student) => student.status === "not_started").length,
    on_track: rows.filter((student) => student.status === "on_track").length,
    completed: rows.filter((student) => student.status === "completed").length,
    former: rows.filter((student) => student.status === "former_member").length,
  };
  const visibleRows =
    filter === "at_risk"
      ? rows.filter((student) => student.status === "at_risk")
      : filter === "former"
        ? rows.filter((student) => student.status === "former_member")
        : rows;

  return (
    <aside className="min-w-0">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">
            Coach overview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-ink">
            Learners
          </h1>
        </div>
        <span className="rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-muted shadow-sm">
          {students === null ? "—" : rows.length}
        </span>
      </div>

      <section aria-label="Learner status summary" className="mb-5 grid grid-cols-2 gap-2">
        {(
          [
            ["At risk", counts.at_risk, "text-amber-800"],
            ["Not started", counts.not_started, "text-slate-600"],
            ["On track", counts.on_track, "text-emerald-800"],
            ["Completed", counts.completed, "text-teal-800"],
            ["Former members", counts.former, "text-slate-600"],
          ] as const
        ).map(([label, count, color]) => (
          <div key={label} className="rounded-xl border border-line bg-white px-3 py-2.5">
            <p className={`text-lg font-semibold leading-5 ${color}`}>{students ? count : "—"}</p>
            <p className="mt-1 text-xs text-muted">{label}</p>
          </div>
        ))}
      </section>

      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-ink">Student list</h2>
        <div aria-label="Filter learners" className="flex rounded-full border border-line bg-white p-1">
          <button
            type="button"
            aria-pressed={filter === "all"}
            onClick={() => setFilter("all")}
            className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
              filter === "all" ? "bg-ink text-white" : "text-muted hover:text-ink"
            }`}
          >
            All
          </button>
          <button
            type="button"
            aria-pressed={filter === "former"}
            onClick={() => setFilter("former")}
            className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${filter === "former" ? "bg-ink text-white" : "text-muted hover:text-ink"}`}
          >
            Former
          </button>
          <button
            type="button"
            aria-pressed={filter === "at_risk"}
            onClick={() => setFilter("at_risk")}
            className={`min-h-9 rounded-full px-3 text-xs font-semibold transition ${
              filter === "at_risk" ? "bg-ink text-white" : "text-muted hover:text-ink"
            }`}
          >
            At risk
          </button>
        </div>
      </div>

      <div className="space-y-2.5" aria-live="polite">
        {loading &&
          [0, 1, 2, 3].map((item) => <StudentSkeleton key={item} />)}

        {!loading && error && (
          <div className="rounded-2xl border border-rose-200 bg-white p-5">
            <p className="text-sm font-semibold text-rose-800">Couldn’t load learners</p>
            <p className="mt-1 text-sm leading-6 text-muted">{error}</p>
            <button type="button" className="button-secondary mt-4" onClick={onRetry}>
              Retry
            </button>
          </div>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-white/70 px-5 py-8 text-center">
            <p className="text-sm font-semibold text-ink">No learners in this center yet.</p>
            <p className="mt-1 text-xs text-muted">Learners will appear here when they join.</p>
          </div>
        )}

        {!loading && !error && rows.length > 0 && visibleRows.length === 0 && (
          <div className="rounded-2xl border border-dashed border-line bg-white/70 px-5 py-8 text-center">
            <p className="text-sm font-semibold text-ink">
              {filter === "former" ? "No former members." : "No learners at risk right now."}
            </p>
            <p className="mt-1 text-xs text-muted">
              {filter === "former" ? "Everyone is currently a member of this center." : "Everyone is making progress."}
            </p>
          </div>
        )}

        {!loading &&
          !error &&
          visibleRows.map((student) => (
            <button
              type="button"
              key={student.id}
              onClick={() => onSelect(student.id)}
              aria-current={selectedId === student.id ? "true" : undefined}
              className={`w-full rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-card ${
                selectedId === student.id
                  ? "border-forest ring-2 ring-forest/10"
                  : "border-line"
              }`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="min-w-0 truncate text-sm font-semibold text-ink">
                  {student.name}
                </span>
                <StatusBadge status={student.status} />
              </span>
              <span className="mt-2 block truncate text-xs text-muted">{getReason(student)}</span>
              <span className="mt-3 flex items-center justify-between gap-2 text-xs">
                <span className="text-muted">
                  <span className="font-semibold text-ink">{student.active_days_7} / 7</span>
                  {" "}active days
                </span>
                <span className="font-medium text-forest">View learner <span aria-hidden="true">→</span></span>
              </span>
            </button>
          ))}
      </div>
    </aside>
  );
}
