import Link from "next/link";

interface ProfileHeaderProps {
  centerName?: string;
  coachName?: string;
  asOfDate?: string;
}

export function ProfileHeader({ centerName, coachName, asOfDate }: ProfileHeaderProps) {
  return (
    <header className="border-b border-line bg-white/90">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex min-h-11 items-center gap-3 rounded-lg" aria-label="Upskill home">
          <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl bg-forest text-lg font-bold text-white">U</span>
          <span className="text-xl font-semibold text-ink">Upskill</span>
        </Link>
        <div className="flex flex-wrap items-center justify-end gap-3 text-sm">
          {centerName && (
            <div className="text-right">
              <p className="font-semibold text-ink">{centerName}</p>
              {coachName && <p className="text-xs text-muted">{coachName}</p>}
            </div>
          )}
          {asOfDate && <p className="text-xs text-muted">Data as of <span className="font-semibold text-ink">{asOfDate}</span></p>}
          <Link href="/" className="button-secondary">Switch profile</Link>
        </div>
      </div>
    </header>
  );
}
