import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Container } from "@/components/layout/container";
import { Chip } from "@/components/ui/chip";
import {
  getProject,
  projectPath,
  projectsByDiscipline,
  type Discipline,
} from "@/content/projects";
import { buildMetadata } from "@/lib/seo";
import { buttonVariants } from "@/components/ui/button";

export function caseStudyMetadata(discipline: Discipline, slug: string): Metadata {
  const project = getProject(discipline, slug);
  if (!project) return {};
  return buildMetadata({
    title: `${project.title}${project.discipline === "design" ? " (design)" : ""} case study`,
    description: project.outcome,
    path: projectPath(project),
    noindex: project.draft,
  });
}

function CaseStudyAction({ href, label }: { href?: string; label: string }) {
  const className = buttonVariants({ variant: "secondary" });
  const content = (
    <>
      {label} <ArrowUpRight aria-hidden className="size-3.5" />
    </>
  );
  return href ? (
    <Link href={href} className={className}>
      {content}
    </Link>
  ) : (
    <button type="button" disabled className={className}>
      {content}
    </button>
  );
}

export async function CaseStudyPage({
  discipline,
  slug,
}: {
  discipline: Discipline;
  slug: string;
}) {
  const project = getProject(discipline, slug);
  if (!project) notFound();

  const projects = projectsByDiscipline(discipline);
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const { default: Content } = await import(`@/content/case-studies/${slug}.mdx`);

  return (
    <Container className="py-16">
      <article className="mx-auto max-w-[44rem]">
        <Link
          href="/#work"
          className="text-fg-muted hover:text-fg inline-flex items-center gap-1.5 text-sm transition-colors"
        >
          <ArrowLeft aria-hidden className="size-4" />
          Selected work
        </Link>

        <header className="my-10">
          <div className="flex flex-wrap items-center gap-3">
            <Chip>{project.discipline === "design" ? "Design" : "Development"}</Chip>
            <Chip>{project.period}</Chip>
          </div>
          <h1 className="mt-5 text-4xl leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-5xl">
            {project.title}
          </h1>
          <p className="text-fg-muted mt-5 text-lg leading-relaxed">{project.outcome}</p>
        </header>
        <div className="flex flex-wrap gap-4">
          {discipline === "design" ? (
            <CaseStudyAction href={project.prototypeUrl} label="View Full Prototype" />
          ) : (
            <>
              <CaseStudyAction href={project.githubUrl} label="View source code" />
              <CaseStudyAction href={project.liveUrl} label="View live preview" />
            </>
          )}
        </div>

        <div className="prose prose-invert prose-headings:tracking-tight prose-headings:text-fg prose-strong:text-fg mt-16 max-w-none">
          <Content />
        </div>
        {next !== project && (
          <footer className="border-line mt-18 border-t pt-8">
            <Link href={projectPath(next)} className="block">
              <span className="text-fg-muted flex items-center gap-2 text-sm">
                Next Work <ArrowRight aria-hidden className="size-4" />
              </span>
              <div className="hover:text-accent mt-4 flex flex-wrap items-center gap-3 text-xl">
                <span className="font-semibold tracking-tight">
                  {next.title} — {next.outcome}
                </span>
              </div>
            </Link>
          </footer>
        )}
      </article>
    </Container>
  );
}
