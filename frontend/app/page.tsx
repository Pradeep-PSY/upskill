import Link from "next/link";

export default function HomePage() {
  return (
    <main className="min-h-screen bg-paper">
      <header className="border-b border-line bg-white/90 px-4 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <Link href="/" className="flex items-center gap-3 rounded-lg" aria-label="Upskill home">
            <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest text-lg font-bold text-white">U</span>
            <span className="text-xl font-semibold text-ink">Upskill</span>
          </Link>
        </div>
      </header>
      <div className="mx-auto max-w-5xl px-4 py-16 sm:py-24">
        <p className="text-center text-xs font-bold uppercase tracking-[0.18em] text-forest">Who is using Upskill?</p>
        <h1 className="mt-3 text-center text-3xl font-semibold text-ink">Choose a profile</h1>
        <div className="mx-auto mt-10 grid max-w-2xl grid-cols-1 gap-5 sm:grid-cols-2">
          {[
            { href: "/centers", label: "Center", initial: "C", tone: "bg-mint" },
            { href: "/learners", label: "Learner", initial: "L", tone: "bg-amber-50" },
          ].map((tile) => (
            <Link
              key={tile.href}
              href={tile.href}
              className="group flex min-h-56 flex-col items-center justify-center rounded-3xl border border-line bg-white p-6 shadow-card transition hover:-translate-y-1 hover:border-forest focus-visible:outline"
            >
              <span className={`flex h-24 w-24 items-center justify-center rounded-3xl ${tile.tone} text-4xl font-bold text-forest`}>
                {tile.initial}
              </span>
              <span className="mt-5 text-lg font-semibold text-ink">{tile.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
