"use client";

import Link from "next/link";
import { BrandMark } from "@/components/layout/brand-mark";

/**
 * Marketing-site chrome for the public jobs pages. These pages live in the
 * app (smart_hr_web) but are the public face of Colossal Hub, so they wear
 * the same header + footer as colossalhub.com — same logo, nav, palette and
 * Inter type — so a visitor never feels they've crossed into a different
 * system. Content pages (Why / Pricing / Blog / About / demo) live on the
 * marketing site, so those links point there; "Log in" stays on the app.
 */

const MARKETING = "https://colossalhub.com";

const NAV = [
  { label: "Why Colossal Hub", href: `${MARKETING}/why` },
  { label: "Pricing", href: `${MARKETING}/pricing` },
  { label: "Blog", href: `${MARKETING}/blog` },
  { label: "About", href: `${MARKETING}/about` },
];

const FOOTER_COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "People", href: `${MARKETING}/hr` },
      { label: "Payroll", href: `${MARKETING}/payroll` },
      { label: "Intelligence", href: `${MARKETING}/intelligence` },
      { label: "Recruit", href: `${MARKETING}/recruit` },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About", href: `${MARKETING}/about` },
      { label: "Why Colossal Hub", href: `${MARKETING}/why` },
      { label: "Blog", href: `${MARKETING}/blog` },
      { label: "Jobs", href: "/recruitment/jobs" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy policy", href: `${MARKETING}/legal/privacy` },
      { label: "Terms of use", href: `${MARKETING}/legal/terms` },
      { label: "Security and data", href: `${MARKETING}/security` },
    ],
  },
];

function MarketingHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0a0a0f]/95">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <a href={MARKETING} className="flex items-center gap-2" aria-label="Colossal Hub">
          <BrandMark className="h-8 w-8" />
          <span className="text-lg font-semibold text-slate-900 dark:text-white">Colossal Hub</span>
        </a>

        <div className="hidden items-center lg:flex">
          {NAV.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              {l.label}
            </a>
          ))}
          <Link
            href="/recruitment/jobs"
            className="px-3 py-2 text-sm font-semibold text-slate-900 dark:text-white"
          >
            Jobs
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          >
            Log in
          </Link>
          <a
            href={`${MARKETING}/demo`}
            className="rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Book a demo
          </a>
        </div>
      </nav>
    </header>
  );
}

function MarketingFooter() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400">
      <div className="mx-auto max-w-6xl px-4 pb-10 pt-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div>
            <a href={MARKETING} className="flex items-center gap-2" aria-label="Colossal Hub">
              <BrandMark variant="inverse" className="h-8 w-8" />
              <span className="text-lg font-semibold text-white">Colossal Hub</span>
            </a>
            <p className="mt-4 max-w-xs text-sm leading-6">
              The operating system African businesses grow on.
            </p>
            <div className="mt-6 space-y-1 text-sm">
              <a href="mailto:info@colossalhub.com" className="block hover:text-white">
                info@colossalhub.com
              </a>
              <a
                href="https://wa.me/263712123039"
                target="_blank"
                rel="noopener noreferrer"
                className="block text-slate-200 hover:text-white"
              >
                WhatsApp +263 712 123 039
              </a>
            </div>
          </div>

          {FOOTER_COLUMNS.map((col) => (
            <div key={col.title}>
              <h3 className="text-sm font-semibold text-white">{col.title}</h3>
              <ul className="mt-4 space-y-2.5">
                {col.links.map((l) =>
                  l.href.startsWith("/") ? (
                    <li key={l.label}>
                      <Link href={l.href} className="text-sm transition-colors hover:text-white">
                        {l.label}
                      </Link>
                    </li>
                  ) : (
                    <li key={l.label}>
                      <a href={l.href} className="text-sm transition-colors hover:text-white">
                        {l.label}
                      </a>
                    </li>
                  ),
                )}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-slate-800 pt-6 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="leading-6">
            &copy; {new Date().getFullYear()} Colossal Hub (Private) Limited. Harare, Zimbabwe.
          </p>
          <p className="font-medium text-slate-300">Empowering Growth</p>
        </div>
      </div>
    </footer>
  );
}

export function MarketingShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans dark:bg-[#0a0a0f]">
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
