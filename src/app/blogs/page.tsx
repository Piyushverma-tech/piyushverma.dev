import { BlogGrid } from "@/components/blogs/blog-card";
import { Container } from "@/components/layout/container";
import { blogs } from "@/content/blogs";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "Blogs",
  path: "/blogs",
  description:
    "Piyush Verma writes about software architecture, satellite tracking, and the engineering decisions behind DRAKON.",
});

export default function BlogsPage() {
  return (
    <Container className="py-24 sm:py-32">
      <h1 className="mb-12 text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">
        Blogs
      </h1>
      <BlogGrid posts={blogs} heading="h2" />
    </Container>
  );
}
