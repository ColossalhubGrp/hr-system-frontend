import { cn } from "@/lib/cn";

/**
 * Renders a post's rich-text body. Content is authored only by trusted staff
 * (HR admins) through the in-app editor, never by the public, so we render the
 * stored HTML directly inside a branded `prose` container.
 */
export function PostContent({ html, className }: { html: string | null | undefined; className?: string }) {
  return (
    <div
      className={cn(
        "prose max-w-none",
        "prose-headings:font-semibold prose-headings:text-ink-900 prose-headings:tracking-tight",
        "prose-p:text-ash-700 prose-li:text-ash-700 prose-strong:text-ink-900",
        "prose-a:text-green-700 prose-a:font-medium hover:prose-a:text-green-800",
        "prose-img:rounded-2xl prose-img:border prose-img:border-border prose-img:shadow-sm",
        "prose-blockquote:border-l-mint-400 prose-blockquote:text-ash-600 prose-blockquote:not-italic",
        "prose-code:text-ink-800 prose-pre:rounded-xl prose-pre:bg-ink-900",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html || "" }}
    />
  );
}
