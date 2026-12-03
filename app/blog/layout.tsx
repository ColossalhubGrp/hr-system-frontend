import Link from "next/link";
import { ThemeToggle } from "@/components/theme/theme-toggle";

export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-card/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/blog" className="flex items-center gap-2.5 focus-ring rounded-lg">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-ink-800 to-ink-600 text-sm font-bold text-white shadow-sm">
              C
            </span>
            <span className="text-base font-semibold tracking-tight text-foreground">
              Colossal Hub <span className="font-normal text-muted-foreground">· Blog</span>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/login"
              className="rounded-chip bg-ink-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink-700 focus-ring"
            >
              Open the app
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-12">{children}</main>

      <footer className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-1 px-4 py-8 text-center text-sm text-muted-foreground sm:px-6">
          <p className="font-medium text-foreground">Colossal Hub</p>
          <p>News, guides and tips for your team.</p>
        </div>
      </footer>
    </div>
  );
}
