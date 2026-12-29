import { site } from "@/content/site";
import { cn } from "@/lib/cn";

const linkClass =
  "inline-flex items-center gap-1 text-fg-muted underline decoration-line underline-offset-4 transition-colors hover:text-fg hover:decoration-fg-muted";

export function ProfileLinks({ className }: { className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-6 gap-y-2 text-sm", className)}>
      <li>
        <a
          href={site.socials.github}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          GitHub<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </li>
      <li>
        <a
          href={site.socials.linkedin}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          LinkedIn<span className="sr-only"> (opens in a new tab)</span>
        </a>
      </li>
      <li>
        <a
          href={site.resumeUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={linkClass}
        >
          Resume<span className="sr-only"> (PDF, opens in a new tab)</span>
        </a>
      </li>
    </ul>
  );
}
