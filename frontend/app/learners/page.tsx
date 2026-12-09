"use client";

// These profile pickers are demo stand-ins for login.
import Link from "next/link";
import { useEffect, useState } from "react";
import { ProfileHeader } from "@/components/ProfileHeader";
import { getLearners } from "@/lib/api";
import type { Learner } from "@/lib/types";

export default function LearnersPage() {
  const [learners, setLearners] = useState<Learner[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLearners(null);
    setError(null);
    getLearners(controller.signal)
      .then(setLearners)
      .catch((caught: unknown) => {
        if (!(caught instanceof Error && caught.name === "AbortError")) {
          setError(caught instanceof Error ? caught.message : "Couldn’t load learners.");
        }
      });
    return () => controller.abort();
  }, [retry]);

  return (
    <main className="min-h-screen">
      <ProfileHeader />
      <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-forest">Learner profile</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink">Choose a learner</h1>
        {error ? (
          <section className="mt-8 rounded-3xl border border-rose-200 bg-white p-8 text-center" role="alert">
            <p className="font-semibold text-ink">Couldn’t load learners</p>
            <p className="mt-2 text-sm text-muted">{error}</p>
            <button type="button" className="button-primary mt-5" onClick={() => setRetry((value) => value + 1)}>Retry</button>
          </section>
        ) : learners === null ? (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label="Loading learners">
            {[0, 1, 2, 3, 4].map((item) => <div key={item} className="skeleton h-56" />)}
          </div>
        ) : learners.length === 0 ? (
          <p className="mt-8 rounded-3xl border border-dashed border-line bg-white p-8 text-center text-muted">No learners yet.</p>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {learners.map((learner) => (
              <Link key={learner.id} href={`/learners/${encodeURIComponent(learner.id)}`} className="group flex min-h-56 flex-col items-center justify-center rounded-3xl border border-line bg-white p-6 text-center shadow-card transition hover:-translate-y-1 hover:border-forest">
                <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-amber-50 text-3xl font-bold text-forest" aria-hidden="true">{learner.name.charAt(0)}</span>
                <span className="mt-5 text-lg font-semibold text-ink">{learner.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
