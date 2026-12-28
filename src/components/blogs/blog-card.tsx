import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Chip } from "@/components/ui/chip";
import { blogPath, type BlogPost } from "@/content/blogs";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeZone: "UTC",
});

export function PostMeta({ post }: { post: BlogPost }) {
  return (
    <div className="text-fg-muted flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs">
      <time dateTime={post.date}>{dateFormat.format(new Date(post.date))}</time>
      <span aria-hidden>·</span>
      <span>{post.readTime} read</span>
      {post.featured && (
        <span className="text-accent bg-accent/20 ml-2 rounded-2xl px-2 py-1">
          Featured
        </span>
      )}
    </div>
  );
}

export function BlogCard({
  post,
  heading: Heading,
}: {
  post: BlogPost;
  heading: "h2" | "h3";
}) {
  return (
    <Link
      href={blogPath(post)}
      className="group border-line bg-surface/20 hover:border-fg-muted/30 flex h-full flex-col rounded-2xl border p-6 sm:p-8"
    >
      <div className="flex items-start justify-between gap-3">
        <PostMeta post={post} />
        <ArrowUpRight
          aria-hidden
          className="text-fg-muted group-hover:text-accent group-focus-visible:text-accent size-5 shrink-0"
        />
      </div>
      <Heading className="mt-6 text-xl leading-tight font-semibold tracking-tight text-balance">
        {post.title}
      </Heading>
      <p className="text-fg-muted mt-4 mb-8 leading-relaxed">{post.description}</p>
      <div className="mt-auto flex flex-wrap gap-2">
        {post.tags.map((tag) => (
          <Chip key={tag}>{tag}</Chip>
        ))}
      </div>
    </Link>
  );
}

export function BlogGrid({
  posts,
  heading,
}: {
  posts: BlogPost[];
  heading: "h2" | "h3";
}) {
  return (
    <ul className="grid gap-6 md:grid-cols-2">
      {posts.map((post) => (
        <li key={post.slug}>
          <BlogCard post={post} heading={heading} />
        </li>
      ))}
    </ul>
  );
}
