import type { MetadataRoute } from "next";
import { blogPath, blogs } from "@/content/blogs";
import { projectPath, projects } from "@/content/projects";
import { absoluteUrl } from "@/lib/seo";

// Required for metadata routes under `output: "export"`.
export const dynamic = "force-static";

// Draft case studies stay out of the public sitemap.
export default function sitemap(): MetadataRoute.Sitemap {
  const published = projects.filter((p) => !p.draft);
  return [
    { url: absoluteUrl("/") },
    { url: absoluteUrl("/about") },
    { url: absoluteUrl("/blogs") },
    ...blogs.map((post) => ({ url: absoluteUrl(blogPath(post)) })),
    ...published.map((p) => ({
      url: absoluteUrl(projectPath(p)),
      ...(p.dateModified ? { lastModified: p.dateModified } : {}),
    })),
  ];
}
