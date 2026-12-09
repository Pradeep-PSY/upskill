import type { CourseStatus, LearnerStatus } from "@/lib/types";

type Status = LearnerStatus | CourseStatus;

const LABELS: Record<Status, string> = {
  at_risk: "At risk",
  not_started: "Not started",
  on_track: "On track",
  completed: "Completed",
  former_member: "Former member",
  incomplete: "Incomplete",
};

const STYLES: Record<Status, string> = {
  at_risk: "border-amber-200 bg-amber-50 text-amber-800",
  not_started: "border-slate-200 bg-slate-100 text-slate-700",
  on_track: "border-emerald-200 bg-emerald-50 text-emerald-800",
  completed: "border-teal-200 bg-teal-50 text-teal-800",
  former_member: "border-slate-300 bg-slate-100 text-slate-700",
  incomplete: "border-slate-200 bg-slate-50 text-slate-600",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span
      className={`inline-flex min-h-7 items-center rounded-full border px-2.5 text-xs font-semibold ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
