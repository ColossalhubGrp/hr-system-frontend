"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, X } from "lucide-react";
import { BrandMark } from "@/components/layout/brand-mark";

/**
 * Marketing-site chrome for the public jobs pages. These pages live in the
 * app (smart_hr_web) but are the public face of Colossal Hub, so they wear
 * the same header + footer as colossalhub.com — same logo, nav, palette and
 * Inter type — so a visitor never feels they've crossed into a different
 * system. Content pages (Products / Why / Pricing / Blog / About / demo)
 * live on the marketing site, so those links point there; "Log in" stays on
 * the app.
 *
 * The app defaults to a dark theme (`.dark` on <html>), but the marketing
 * site is light — so this shell pins the public jobs pages to light with a
 * light-only palette and an explicit `color-scheme`, to match colossalhub.com.
 */

const MARKETING = "https://colossalhub.com";

const PRODUCTS = [
  { name: "People", href: `${MARKETING}/hr`, line: "Everyone you employ, in one place." },
  { name: "Payroll", href: `${MARKETING}/payroll`, line: "Wages and statutory returns, to the rules that apply to you." },
  { name: "Intelligence", href: `${MARKETING}/intelligence`, line: "Ask your business a question and get an answer." },
  { name: "Recruit", href: `${MARKETING}/recruit`, line: "Every application read and ranked, with the reasoning shown." },
  { name: "On WhatsApp", href: `${MARKETING}/whatsapp`, line: "Payslips, leave and approvals where your team already is." },
  { name: "Accounting", href: `${MARKETING}/accounting`, line: "Books that build themselves. Join the waiting list.", soon: true },
];

const NAV = [
  { label: "Why Colossal Hub", href: `${MARKETING}/why` },
  { label: "Partners", href: `${MARKETING}/partners` },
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
  const [barOpen, setBarOpen] = useState(true);
  const [productsOpen, setProductsOpen] = useState(false);

  return (
    <>
      {barOpen && (
        <div className="relative bg-slate-900 text-slate-200">
          <a
            href={`${MARKETING}/accounting#waiting-list`}
            className="mx-auto flex max-w-[1400px] items-center justify-center gap-2 px-10 py-2.5 text-center text-[13px]"
          >
            <span className="hidden rounded bg-primary px-1.5 py-px text-[11px] font-semibold text-primary-foreground sm:inline">New</span>
            <span>Accounting is next. Join the waiting list and help decide what gets built first.</span>
          </a>
          <button
            onClick={() => setBarOpen(false)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-slate-400 hover:text-white"
            aria-label="Dismiss announcement"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href={MARKETING} className="flex items-center gap-2" aria-label="Colossal Hub">
            <BrandMark className="h-8 w-8" />
            <span className="text-lg font-semibold text-slate-900">Colossal Hub</span>
          </a>

          <div className="hidden items-center lg:flex">
            <div
              className="relative"
              onMouseEnter={() => setProductsOpen(true)}
              onMouseLeave={() => setProductsOpen(false)}
            >
              <button
                className="flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
                aria-expanded={productsOpen}
              >
                Products
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${productsOpen ? "rotate-180" : ""}`} />
              </button>
              {productsOpen && (
                <div className="absolute left-0 top-full pt-2">
                  <div className="w-[34rem] rounded-lg border border-slate-200 bg-white p-2 shadow-lg shadow-slate-900/5">
                    <ul className="grid grid-cols-2">
                      {PRODUCTS.map((p) => (
                        <li key={p.href}>
                          <a href={p.href} className="block rounded-md px-3 py-3 hover:bg-slate-50">
                            <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                              {p.name}
                              {p.soon && (
                                <span className="rounded border border-slate-300 px-1.5 text-[10px] font-medium text-slate-500">
                                  Coming soon
                                </span>
                              )}
                            </span>
                            <span className="mt-0.5 block text-[13px] leading-5 text-slate-500">{p.line}</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {NAV.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900"
              >
                {l.label}
              </a>
            ))}
            <Link href="/recruitment/jobs" className="px-3 py-2 text-sm font-semibold text-slate-900">
              Jobs
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <Link href="/login" className="px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900">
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
    </>
  );
}

function MarketingFooter() {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-400">
      <div className="mx-auto max-w-[1400px] px-4 pb-10 pt-14 sm:px-6 lg:px-8">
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
  // Pin to light to match colossalhub.com, even though the app defaults to a
  // dark theme — `color-scheme: light` also fixes native control rendering.
  return (
    <div className="flex min-h-screen flex-col bg-white font-sans text-slate-900 [color-scheme:light]">
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
