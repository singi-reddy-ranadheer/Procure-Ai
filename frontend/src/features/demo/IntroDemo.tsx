import { FormEvent, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  FileCheck2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

type Role = 'government' | 'vendor';

const roleContent: Record<Role, {
  label: string;
  eyebrow: string;
  description: string;
  next: string;
  icon: typeof Building2;
}> = {
  government: {
    label: 'Government Employee',
    eyebrow: 'Tender oversight',
    description: 'Create tender workspaces, inspect evidence, and review deterministic compliance decisions.',
    next: 'Government Portal',
    icon: Building2,
  },
  vendor: {
    label: 'Vendor',
    eyebrow: 'Bid preparation',
    description: 'Organize reusable evidence, evaluate tender requirements, and prepare a compliant response.',
    next: 'Vendor Portal',
    icon: BriefcaseBusiness,
  },
};

export function IntroDemo() {
  const [role, setRole] = useState<Role | null>(null);
  const selected = role ? roleContent[role] : null;

  function enterPortal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const destination = role === 'vendor'
      ? import.meta.env.VITE_VENDOR_PORTAL_URL || 'http://localhost:4175'
      : '/processing';
    window.location.assign(destination);
  }

  return (
    <main className="min-h-screen overflow-auto bg-background text-on-surface">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-on-primary shadow-sm">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-page-title text-page-title tracking-tight">ProcureAI</div>
            <div className="font-label-caps text-label-caps text-on-surface-variant">Evidence-first procurement</div>
          </div>
        </div>
        <span className="hidden rounded-lg border border-primary/20 bg-primary/10 px-3 py-1.5 font-label-caps text-label-caps text-primary sm:inline-flex">
          Presentation mode · Local demo
        </span>
      </header>

      <section className="mx-auto grid w-full max-w-7xl gap-10 px-5 pb-12 pt-8 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16 lg:pb-20 lg:pt-16">
        <div>
          <div className="mb-5 inline-flex items-center gap-2 rounded-lg border border-border-subtle bg-surface-container-lowest px-3 py-1.5 font-label-caps text-label-caps text-on-surface-variant">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            One platform · two role-specific workspaces
          </div>
          <h1 className="max-w-3xl font-page-title text-4xl leading-tight tracking-tight text-on-surface sm:text-6xl">
            Make every procurement decision traceable.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-on-surface-variant sm:text-lg">
            ProcureAI connects tender oversight and bid preparation through source evidence, deterministic rules, and clear human review.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-3">
            {[
              ['01', 'Select a role'],
              ['02', 'Enter demo access'],
              ['03', 'Open the workspace'],
            ].map(([number, label]) => (
              <div key={number} className="border-l-2 border-primary/30 pl-3">
                <div className="font-code-evidence text-code-evidence text-primary">{number}</div>
                <div className="mt-1 text-sm font-semibold text-on-surface">{label}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border-subtle bg-surface-container-lowest p-4 shadow-sm sm:p-6">
          {!selected ? (
            <>
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <div className="font-label-caps text-label-caps text-primary">Start the walkthrough</div>
                  <h2 className="mt-2 font-section-title text-section-title text-on-surface">Who is entering ProcureAI?</h2>
                </div>
                <FileCheck2 className="h-6 w-6 text-primary" />
              </div>
              <div className="space-y-3">
                {(Object.keys(roleContent) as Role[]).map((option) => {
                  const content = roleContent[option];
                  const Icon = content.icon;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setRole(option)}
                      className="group flex w-full items-start gap-4 rounded-lg border border-border-subtle bg-surface-container-low p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary/10"
                    >
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary text-on-primary">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-label-caps text-label-caps text-primary">{content.eyebrow}</span>
                        <span className="mt-1 block text-base font-semibold text-on-surface">{content.label}</span>
                        <span className="mt-1 block text-sm leading-5 text-on-surface-variant">{content.description}</span>
                      </span>
                      <ArrowRight className="mt-2 h-4 w-4 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setRole(null)}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-surface-variant hover:text-primary"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to role selection
              </button>
              <div className="mt-6 flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-on-primary">
                  <selected.icon className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-label-caps text-label-caps text-primary">{selected.eyebrow}</div>
                  <h2 className="mt-1 font-section-title text-section-title text-on-surface">Enter {selected.next}</h2>
                </div>
              </div>
              <p className="mt-4 rounded-lg border border-status-info/20 bg-status-info/10 p-3 text-sm leading-5 text-on-surface-variant">
                This is a presentation login for the demo video. No credentials are validated and no authentication service is called.
              </p>
              <form onSubmit={enterPortal} className="mt-5 space-y-4">
                <label className="block font-label-caps text-label-caps text-on-surface-variant">
                  Demo email
                  <input
                    type="email"
                    defaultValue={role === 'vendor' ? 'vendor@procureai.local' : 'officer@procureai.local'}
                    className="mt-2 block w-full rounded-lg border border-border-subtle bg-surface-container px-3 py-3 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                </label>
                <label className="block font-label-caps text-label-caps text-on-surface-variant">
                  Demo password
                  <input
                    type="password"
                    defaultValue="presentation-demo"
                    className="mt-2 block w-full rounded-lg border border-border-subtle bg-surface-container px-3 py-3 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />
                </label>
                <button type="submit" className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary/90">
                  Enter {selected.next}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
              <div className="mt-5 flex items-start gap-2 border-t border-border-subtle pt-4 text-xs leading-5 text-on-surface-variant">
                <LockKeyhole className="mt-0.5 h-4 w-4 shrink-0 text-status-pass" />
                <span>Demo-only access. Existing portal routes and backend behavior remain unchanged.</span>
              </div>
            </>
          )}
        </div>
      </section>

      <footer className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3 border-t border-border-subtle px-5 py-5 text-xs text-on-surface-variant sm:px-8">
        <span>ProcureAI · procurement evidence and compliance preparation</span>
        <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-status-pass" /> Demo workflow ready</span>
      </footer>
    </main>
  );
}
