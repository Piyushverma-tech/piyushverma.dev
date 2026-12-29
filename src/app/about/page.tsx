import Image from "next/image";
import { Contact } from "@/components/home/contact";
import { Container } from "@/components/layout/container";
import { ProfileLinks } from "@/components/layout/profile-links";
import Biography from "@/content/about/piyush.mdx";
import { site } from "@/content/site";
import { buildMetadata } from "@/lib/seo";

export const metadata = buildMetadata({
  title: "About",
  path: "/about",
  description:
    "How Piyush Verma approaches product design and engineering, from early sketches in Figma to software for SaaS and orbital decision support.",
});

export default function AboutPage() {
  return (
    <>
      <Container className="pt-16 sm:pt-24">
        <article className="mx-auto max-w-[44rem]">
          <header className="border-line flex flex-wrap items-center gap-6 border-b pb-10 sm:gap-8">
            <Image
              src="/Profile-photo.jpg"
              alt={`Portrait of ${site.name}`}
              width={140}
              height={140}
              className="border-line bg-surface size-24 rounded-xl border object-cover sm:size-30"
            />
            <div>
              <h1 className="text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
                {site.name}
              </h1>
              <p className="text-fg-muted mt-2">{site.role}</p>
            </div>
            <ProfileLinks className="ml-auto self-end" />
          </header>
          <div className="[&_p]:text-fg-muted [&_h2]:mt-12 [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:tracking-tight [&_p]:mt-4 [&_p]:leading-relaxed sm:[&_p]:text-lg">
            <Biography components={{ h3: "h2" }} />
          </div>
        </article>
      </Container>
      <Contact />
    </>
  );
}
