export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  /** ISO calendar date, YYYY-MM-DD. */
  date: string;
  readTime: string;
  tags: string[];
  featured: boolean;
};

const posts: BlogPost[] = [
  {
    slug: "tracking-million-space-objects",
    title: "The Hidden Software Challenges of Tracking 1 Million Space Objects",
    description:
      "What breaks as an orbital catalog grows from 30,000 objects to a million? A look at spatial indexing, memory layout, and fault tolerance.",
    date: "2026-08-01",
    readTime: "12 min",
    tags: ["SSA", "Scalability", "Architecture"],
    featured: true,
  },
  {
    slug: "orbital-systems-temporal",
    title: "Why Orbital Systems Are Fundamentally Temporal Systems",
    description:
      "Building DRAKON taught me how a change in simulation time affects everything from satellite positions to collision risk and manoeuvre decisions.",
    date: "2026-06-04",
    readTime: "8 min",
    tags: ["Orbital Mechanics", "Architecture", "DRAKON"],
    featured: false,
  },
];

export const blogs = posts.sort((a, b) => b.date.localeCompare(a.date));
export const blogPath = (post: BlogPost) => `/blogs/${post.slug}` as const;
