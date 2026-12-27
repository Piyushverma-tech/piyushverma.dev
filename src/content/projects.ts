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
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1798303053/Screenshot_2026-08-08_193641_lhsbft.png",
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
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1746034249/Portfolio/pfwd5nr9cxgahxpwzdpj.png",
    draft: true,
    githubUrl: "https://github.com/Piyushverma-tech/sales-management-app",
    liveUrl: "https://salex-deals.vercel.app/",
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
    githubUrl: "https://github.com/Piyushverma-tech/codebin",
    liveUrl: "https://codebin-alpha.vercel.app/",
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
    prototypeUrl:
      "https://www.figma.com/design/KCR1ef8XCh4QtScCj8aU8o/DRAKON-01A?node-id=0-1&t=fiaQWqt62TANRtoh-1",
    discipline: "design",
    title: "DRAKON",
    outcome: "The UX case study and full Figma work behind the DRAKON interface.",
    period: "2026",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1798303185/Desktop_-_1_2_sdfshj.png",
    draft: true,
  },
  {
    slug: "servease-design",
    prototypeUrl:
      "https://www.figma.com/design/XGmaUCjyyklBUF6JLkwR4y/ServEase?node-id=134-254&t=JEkqjYZiDf1wR5yE-1",
    discipline: "design",
    title: "ServEase",
    outcome:
      "Connecting local professionals with customers through seamless experiences.",
    period: "2025",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1798314053/Desktop_-_22_adbymi.png",
    draft: true,
  },
  {
    slug: "recipick-design",
    prototypeUrl:
      "https://www.figma.com/design/vRw65wD0ecZrSRIAvBT30d/ReciPick?node-id=50-521&t=zRtKTjJBREa4XctV-1",
    discipline: "design",
    title: "Recipick",
    outcome:
      "Empowering food lovers to discover, cook, and share with an engaging community-driven recipe app.",
    period: "2025",
    cover:
      "https://res.cloudinary.com/dsrmecb5y/image/upload/v1798369411/Frame_49_2_am8md4.png",
    draft: true,
  },
];

export const projectPath = ({ discipline, slug }: Project) =>
  `/work/${discipline}/${slug}` as const;

export const getProject = (discipline: Discipline, slug: string) =>
  projects.find((p) => p.discipline === discipline && p.slug === slug);

export const projectsByDiscipline = (discipline: Discipline) =>
  projects.filter((p) => p.discipline === discipline);
