import { projectsByDiscipline } from "@/content/projects";
import { CaseStudyPage, caseStudyMetadata } from "../../case-study";

export const dynamicParams = false;

type Props = PageProps<"/work/design/[slug]">;

export function generateStaticParams() {
  return projectsByDiscipline("design").map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  return caseStudyMetadata("design", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <CaseStudyPage discipline="design" slug={(await params).slug} />;
}
