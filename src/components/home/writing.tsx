import Link from "next/link";
import { BlogGrid } from "@/components/blogs/blog-card";
import { Container } from "@/components/layout/container";
import { buttonVariants } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { blogs } from "@/content/blogs";

export function Writing() {
  const recent = blogs.slice(0, 2);
  return (
    <section id="writing" aria-labelledby="writing-heading" className="py-12 sm:py-16">
      <Container>
        <SectionLabel
          id="writing-heading"
          aside={
            blogs.length > recent.length && (
              <Link href="/blogs" className={buttonVariants({ variant: "secondary" })}>
                See More
              </Link>
            )
          }
        >
          Writing
        </SectionLabel>
        <div className="mt-14">
          <BlogGrid posts={recent} heading="h3" />
        </div>
      </Container>
    </section>
  );
}
