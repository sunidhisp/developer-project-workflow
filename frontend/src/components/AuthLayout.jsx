import { BugIcon, SparkIcon } from './ui/Icons';

// Two-column frame for login/register. The left side shows what DevFlow does:
// a bug card with the AI's pencilled-in suggestion next to it.
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(420px,520px)]">
      <section className="relative hidden overflow-hidden bg-cobalt-tint px-12 py-14 text-ink lg:flex lg:flex-col lg:justify-between">
        <p className="font-display text-2xl font-extrabold">DevFlow</p>
        <div className="max-w-md">
          <h1 className="font-display text-4xl font-extrabold leading-tight text-ink">
            Plan the work, report the bugs, let the AI do the first read.
          </h1>
          <div className="mt-10 space-y-3" aria-hidden="true">
            <div className="rounded-2xl bg-sheet p-4 text-ink shadow-card">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-bug"><BugIcon /></span>
                <span className="font-medium">Checkout button does nothing on Safari</span>
              </div>
              <div className="mt-3 flex gap-2 text-xs">
                <span className="chip bg-info-tint text-info-ink ring-info/40">Medium</span>
                <span className="chip bg-neutral-tint text-neutral-ink ring-neutral/30">sev Low</span>
              </div>
            </div>
            <div className="suggestion ml-8 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-marker-ink"><SparkIcon /> Suggested</p>
              <p className="mt-1 text-ink">Severity High, priority High. Add label <em>payments</em>. Ask for the Safari version.</p>
            </div>
          </div>
        </div>
        <p className="text-sm text-ink-soft">Suggestions stay suggestions until a manager approves them.</p>
      </section>

      <section className="flex items-center justify-center bg-paper px-4 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <p className="mb-8 font-display text-2xl font-bold lg:hidden">DevFlow</p>
          <h2 className="text-3xl font-bold">{title}</h2>
          {subtitle && <p className="mt-1 text-ink-soft">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </section>
    </div>
  );
}
