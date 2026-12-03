import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, Clock } from "lucide-react";
import { fetchPost } from "@/lib/blog/public";
import { resolveImage } from "@/lib/blog/image";
import { proseDate, readingLabel } from "@/lib/blog/format";
import { PostContent } from "@/components/blog/post-content";
import { TagRow } from "@/components/blog/post-card";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await fetchPost(slug);
  if (!post) return { title: "Post not found — Colossal Hub Blog" };
  const description = post.meta_description || post.excerpt || undefined;
  const cover = resolveImage(post.cover_image) || undefined;
  return {
    title: `${post.title} — Colossal Hub Blog`,
    description,
    openGraph: {
      title: post.title,
      description,
      type: "article",
      images: cover ? [{ url: cover }] : undefined,
      publishedTime: post.published_on || undefined,
    },
    // Internal posts shouldn't be indexed even if the URL leaks.
    robots: post.visibility === "Internal" ? { index: false, follow: false } : undefined,
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await fetchPost(slug);
  if (!post) notFound();

  const cover = resolveImage(post.cover_image);
  const date = post.published_on || post.scheduled_for;

  return (
    <article className="mx-auto flex max-w-3xl flex-col gap-6">
      <Link
        href="/blog"
        className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-muted-foreground transition hover:text-foreground focus-ring rounded-lg"
      >
        <ArrowLeft className="h-4 w-4" />
        All posts
      </Link>

      <header className="flex flex-col gap-4">
        {post.category_name && (
          <Link
            href={`/blog?category=${post.category_slug}`}
            className="w-fit rounded-chip bg-green-500/10 px-3 py-1 text-xs font-semibold text-green-700 transition hover:bg-green-500/20 dark:text-green-300"
          >
            {post.category_name}
          </Link>
        )}
        <h1 className="text-3xl font-bold leading-tight tracking-tight text-foreground text-balance sm:text-4xl">
          {post.title}
        </h1>
        {post.excerpt && <p className="text-lg text-muted-foreground">{post.excerpt}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {post.author_name && <span className="font-medium text-foreground">{post.author_name}</span>}
          {date && (
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-4 w-4" />
              {proseDate(date)}
            </span>
          )}
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {readingLabel(post.reading_minutes)}
          </span>
        </div>
      </header>

      {cover && (
        <div className="overflow-hidden rounded-2xl border border-border shadow-sm">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt="" className="aspect-[16/9] w-full object-cover" />
        </div>
      )}

      <PostContent html={post.content} />

      <TagRow tags={post.tags} className="pt-2" />
    </article>
  );
}
