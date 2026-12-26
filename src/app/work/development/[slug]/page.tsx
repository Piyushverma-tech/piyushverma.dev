import { projectsByDiscipline } from "@/content/projects";
import { CaseStudyPage, caseStudyMetadata } from "../../case-study";

export const dynamicParams = false;

type Props = PageProps<"/work/development/[slug]">;

export function generateStaticParams() {
  return projectsByDiscipline("development").map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  return caseStudyMetadata("development", (await params).slug);
}

export default async function Page({ params }: Props) {
  return <CaseStudyPage discipline="development" slug={(await params).slug} />;
}
