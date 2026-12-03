import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { fetchCategories, fetchPublishedPosts } from "@/lib/blog/public";
import { PostCard } from "@/components/blog/post-card";
import { cn } from "@/lib/cn";

export const metadata: Metadata = {
  title: "Colossal Hub Blog — news, guides & tips",
  description: "Product news, how-to guides and tips for getting the most out of Colossal Hub.",
  openGraph: {
    title: "Colossal Hub Blog",
    description: "Product news, how-to guides and tips for getting the most out of Colossal Hub.",
    type: "website",
  },
};

const PAGE_SIZE = 12;

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const start = (page - 1) * PAGE_SIZE;

  const [{ posts, total }, categories] = await Promise.all([
    fetchPublishedPosts({ category: sp.category, q: sp.q, limit: PAGE_SIZE, start }),
    fetchCategories(),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const buildHref = (patch: Record<string, string | number | undefined>) => {
    const params = new URLSearchParams();
    const merged = { category: sp.category, q: sp.q, page: undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
    }
    const qs = params.toString();
    return qs ? `/blog?${qs}` : "/blog";
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-foreground text-balance sm:text-4xl">
          The Colossal Hub blog
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">
          Product news, how-to guides and tips to help your team get more done.
        </p>
      </section>

      <section className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <nav className="flex flex-wrap gap-2">
          <CategoryPill href={buildHref({ category: undefined })} active={!sp.category}>
            All posts
          </CategoryPill>
          {categories.map((c) => (
            <CategoryPill key={c.name} href={buildHref({ category: c.slug })} active={sp.category === c.slug}>
              {c.category_name}
            </CategoryPill>
          ))}
        </nav>
        <form method="GET" action="/blog" className="relative w-full sm:w-64">
          {sp.category && <input type="hidden" name="category" value={sp.category} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={sp.q || ""}
            placeholder="Search the blog…"
            className="w-full rounded-chip border border-border bg-card py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted-foreground focus-ring"
          />
        </form>
      </section>

      {posts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-12 text-center">
          <p className="text-base font-medium text-foreground">Nothing here yet</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {sp.q || sp.category ? "Try a different search or category." : "Check back soon — posts are on the way."}
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <PostCard key={p.name} post={p} href={`/blog/${p.slug}`} />
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <nav className="flex items-center justify-center gap-2 pt-2">
          <PageLink href={buildHref({ page: page - 1 })} disabled={page <= 1}>
            Previous
          </PageLink>
          <span className="px-3 text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <PageLink href={buildHref({ page: page + 1 })} disabled={page >= totalPages}>
            Next
          </PageLink>
        </nav>
      )}
    </div>
  );
}

function CategoryPill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "rounded-chip px-3.5 py-1.5 text-sm font-medium transition focus-ring",
        active ? "bg-ink-800 text-white" : "border border-border bg-card text-muted-foreground hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}

function PageLink({ href, disabled, children }: { href: string; disabled: boolean; children: React.ReactNode }) {
  if (disabled) {
    return (
      <span className="cursor-not-allowed rounded-chip border border-border bg-muted px-3.5 py-1.5 text-sm text-muted-foreground">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="rounded-chip border border-border bg-card px-3.5 py-1.5 text-sm font-medium text-foreground transition hover:bg-muted focus-ring"
    >
      {children}
    </Link>
  );
}
