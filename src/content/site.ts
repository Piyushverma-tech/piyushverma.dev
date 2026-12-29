// Single source for site-wide copy and links. The owner edits this file when writing the final copy.
// Everything marked TODO(owner) is a placeholder.

export type NavItem = { label: string; href: string; external?: boolean };

type SiteConfig = {
  name: string;
  role: string;
  url: string;
  description: string;
  hero: { lead: string; emphasis: string; intro: string };
  email: string;
  calLink: string;
  socials: { github: string; linkedin: string };
  resumeUrl: string;
  nav: NavItem[];
  contact: { heading: string; body: string };
  workWithMe: { heading: string; offers: { title: string; body: string }[] };
};

export const site = {
  name: "Piyush Verma",
  role: "Product Engineer",
  url: "https://piyushverma.dev",
  description:
    "Piyush Verma is a product engineer who designs, builds and ships web products, from first sketch to production.",

  hero: {
    lead: "From problem,",
    emphasis: "to production.",

    intro:
      "I'm a product engineer. I frame the problem, design the experience, then build and ship the product, end to end.",
  },

  email: "contact@piyushverma.dev",
  calLink: "piyushverma.dev/15min",
  socials: {
    github: "https://github.com/piyushverma-tech",
    linkedin: "https://www.linkedin.com/in/piyush-verma-dev",
  },
  resumeUrl:
    "https://drive.google.com/uc?export=download&id=16gKX0nUbctmei8ikMcNqtohTqCclolUO",

  nav: [
    { label: "Work", href: "/#work" },
    { label: "About", href: "/about" },
    { label: "Blogs", href: "/blogs" },
    { label: "Contact", href: "/#contact" },
    {
      label: "Resume",
      href: "https://drive.google.com/uc?export=download&id=16gKX0nUbctmei8ikMcNqtohTqCclolUO",
      external: true,
    },
  ] satisfies NavItem[],

  // TODO(owner): rewrite the contact and work-with-me copy
  contact: {
    heading: "A signal is all it takes.",
    body: "Send over a messy problem, a half-formed idea, or an opportunity on your radar. Let's give it a trajectory.",
  },
  workWithMe: {
    heading: "Where I can help",
    offers: [
      {
        title: "Build products end-to-end",
        body: "Taking ideas from early sketches to production-ready software.",
      },
      {
        title: "Engineer data-heavy interfaces",
        body: "Fast, accessible interfaces for real-time and complex systems.",
      },
      {
        title: "Design and prototype",
        body: "Interactive prototypes and UI systems built with code in mind.",
      },
      {
        title: "Join your team",
        body: "Product engineering for teams solving hard technical problems.",
      },
    ],
  },
} satisfies SiteConfig;
