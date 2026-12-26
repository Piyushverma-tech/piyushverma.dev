// Project registry. Array order = display order on the home page.
// `draft: true` => the case study page is noindex and excluded from the sitemap.
// TODO(owner): replace placeholder titles, outcomes, periods and covers.

export type Discipline = "development" | "design";

export type Project = {
  slug: string;
  discipline: Discipline;
  title: string;
  /** One line, outcome-led. */
  outcome: string;
  /** Shown in the chip, e.g. "2026". */
  period: string;
  cover: string;
  draft: boolean;
  datePublished?: string;
  dateModified?: string;
  githubUrl?: string;
  liveUrl?: string;
  prototypeUrl?: string;
};

export const projects: Project[] = [
  // Development (home shows 4). DRAKON first.
  {
    slug: "drakon",
    discipline: "development",
    title: "DRAKON",
    outcome:
      "An orbital decision system: re-entry prediction, visualisation and the data infrastructure behind it.",
    period: "2026 - Present",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1771090178/SAVE_20251225_151000_ux6av4.jpg",
    draft: true,
    githubUrl: "https://github.com/Piyushverma-tech/drakon",
    liveUrl: "https://d3ek2lczi7hsuh.cloudfront.net/",
  },
  {
    slug: "salex",
    discipline: "development",
    title: "Salex",
    outcome: "Multi-tenant B2B SaaS for sales data & team management",
    period: "2025-2026",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1747671757/Mockup_Ribbon_10_1_wfbbzy.png",
    draft: true,
    githubUrl: "https://github.com/Piyushverma-tech/salex",
    liveUrl: "https://salex.example.com/",
  },
  {
    slug: "codebin",
    discipline: "development",
    title: "Codebin",
    outcome: "AI-powered developer productivity tool",
    period: "2025",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1746034309/Portfolio/jppxrchyxo3p8zgxmb4v.png",
    draft: true,
  },
  // {
  //   slug: "iWitness",
  //   discipline: "development",
  //   title: "iWitness",
  //   outcome: "One-line outcome goes here.",
  //   period: "2024",
  //   cover:
  //     "https://res.cloudinary.com/dsrmecb5y/image/upload/v1753613599/Mockup_Ribbon_2_1_cbbako.png",
  //   draft: true,
  // },

  // Design (home shows 3). DRAKON first.
  {
    slug: "drakon-design",
    discipline: "design",
    title: "DRAKON",
    outcome: "The UX case study and full Figma work behind the DRAKON interface.",
    period: "2026",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1771090178/SAVE_20251225_151000_ux6av4.jpg",
    draft: true,
  },
  {
    slug: "design-project-2",
    discipline: "design",
    title: "Design project 2",
    outcome: "One-line outcome goes here.",
    period: "Draft",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1771090178/SAVE_20251225_151000_ux6av4.jpg",
    draft: true,
  },
  {
    slug: "design-project-3",
    discipline: "design",
    title: "Design project 3",
    outcome: "One-line outcome goes here.",
    period: "Draft",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1771090178/SAVE_20251225_151000_ux6av4.jpg",
    draft: true,
  },
];

export const projectPath = ({ discipline, slug }: Project) =>
  `/work/${discipline}/${slug}` as const;

export const getProject = (discipline: Discipline, slug: string) =>
  projects.find((p) => p.discipline === discipline && p.slug === slug);

export const projectsByDiscipline = (discipline: Discipline) =>
  projects.filter((p) => p.discipline === discipline);
