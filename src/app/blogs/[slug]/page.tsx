import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { PostMeta } from "@/components/blogs/blog-card";
import { Container } from "@/components/layout/container";
import { JsonLd } from "@/components/seo/json-ld";
import { blogPath, blogs } from "@/content/blogs";
import { site } from "@/content/site";
import { absoluteUrl, buildMetadata } from "@/lib/seo";

export const dynamicParams = false;
type Props = PageProps<"/blogs/[slug]">;

export function generateStaticParams() {
  return blogs.map(({ slug }) => ({ slug }));
}

async function getPost({ params }: Props) {
  const { slug } = await params;
  return blogs.find((post) => post.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const post = await getPost(props);
  const metadata = buildMetadata({
    title: post.title,
    description: post.description,
    path: blogPath(post),
  });
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      type: "article",
      publishedTime: post.date,
      authors: [site.name],
      tags: post.tags,
    },
  };
}

export default async function BlogPage(props: Props) {
  const post = await getPost(props);
  const next = blogs[(blogs.indexOf(post) + 1) % blogs.length];
  const { default: Content } = await import(`@/content/blogs/${post.slug}.mdx`);
  return (
    <Container className="py-16">
      <article className="mx-auto max-w-[44rem]">
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.description,
            datePublished: post.date,
            mainEntityOfPage: absoluteUrl(blogPath(post)),
            author: {
              "@id": absoluteUrl("/#person"),
              name: site.name,
              "@type": "Person",
            },
            keywords: post.tags,
          }}
        />
        <Link
          href="/blogs"
          className="text-fg-muted hover:text-fg inline-flex items-center gap-2 text-sm"
        >
          <ArrowLeft aria-hidden className="size-4" /> All blogs
        </Link>
        <header className="border-line my-10 border-b pb-10">
          <PostMeta post={post} />
          <h1 className="mt-5 text-4xl leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
            {post.title}
          </h1>
          <p className="text-fg-muted mt-5 text-sm">By {site.name}</p>
        </header>
        <div className="prose prose-invert prose-headings:text-fg prose-headings:tracking-tight prose-strong:text-fg prose-blockquote:border-accent prose-blockquote:not-italic prose-code:text-accent prose-pre:bg-surface prose-pre:whitespace-pre-wrap prose-table:text-sm max-w-none wrap-anywhere [&_blockquote_p]:before:content-none [&_blockquote_p]:after:content-none">
          <Content />
        </div>
        {next !== post && (
          <footer className="border-line mt-16 border-t pt-8">
            <Link href={blogPath(next)} className="hover:text-accent block">
              <span className="text-fg-muted flex items-center gap-2 text-sm">
                Next post <ArrowRight aria-hidden className="size-4" />
              </span>
              <span className="mt-3 block text-xl font-semibold tracking-tight">
                {next.title}
              </span>
            </Link>
          </footer>
        )}
      </article>
    </Container>
  );
}
