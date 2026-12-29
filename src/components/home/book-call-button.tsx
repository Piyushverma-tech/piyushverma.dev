"use client";

import { useState, type MouseEvent } from "react";
import { ArrowUpRight } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";

const embedJsUrl = "https://app.cal.com/embed/embed.js";

async function initCalendar() {
  const { getCalApi } = await import("@calcom/embed-react");
  const cal = await getCalApi({ namespace: "15min", embedJsUrl });

  // getCalApi returns the command queue before the external script finishes loading.
  const script = document.querySelector<HTMLScriptElement>(`script[src="${embedJsUrl}"]`);
  if (script) {
    await new Promise<void>((resolve, reject) => {
      script.addEventListener("load", () => resolve(), { once: true });
      script.addEventListener("error", reject, { once: true });
    });
  }

  cal("ui", {
    theme: "dark",
    cssVarsPerTheme: {
      light: { "cal-brand": "#62b7c8" },
      dark: { "cal-brand": "#62b7c8" },
    },
    hideEventTypeDetails: false,
    layout: "month_view",
  });
  return cal;
}

let calendar: ReturnType<typeof initCalendar> | undefined;

export function BookCallButton({ calLink }: { calLink: string }) {
  const [loading, setLoading] = useState(false);

  async function book(event: MouseEvent<HTMLAnchorElement>) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (loading) return;
    const link = event.currentTarget;
    setLoading(true);
    try {
      calendar ??= initCalendar();
      const cal = await calendar;
      if (link.isConnected) {
        cal("modal", {
          calLink,
          config: {
            layout: "month_view",
            useSlotsViewOnSmallScreen: "true",
            theme: "dark",
          },
        });
      }
    } catch {
      if (link.isConnected) window.location.assign(link.href);
    } finally {
      setLoading(false);
    }
  }

  return (
    <a
      href={`https://cal.com/${calLink}`}
      onClick={book}
      aria-haspopup="dialog"
      aria-busy={loading}
      className={buttonVariants({ variant: "secondary" })}
    >
      {loading ? "Loading calendar…" : "Book a call"}
      <ArrowUpRight aria-hidden className="size-4" />
    </a>
  );
}
