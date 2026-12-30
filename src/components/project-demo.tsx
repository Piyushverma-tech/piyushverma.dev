"use client";

import { useEffect, useRef } from "react";

export function ProjectDemo({
  src,
  title,
  poster,
}: {
  src: string;
  title: string;
  poster?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function updatePlayback() {
      if (!video) return;
      if (motion.matches) {
        video.pause();
      } else {
        // Playback may be blocked by browser settings. Native controls stay available.
        video.play().catch(() => {});
      }
    }
    updatePlayback();
    motion.addEventListener("change", updatePlayback);
    return () => {
      motion.removeEventListener("change", updatePlayback);
      video.pause();
    };
  }, []);

  return (
    <video
      ref={ref}
      src={src}
      poster={poster}
      aria-label={title}
      muted
      playsInline
      loop
      preload="metadata"
      className="bg-surface my-8 w-full rounded-xl"
    >
      <a href={src}>{title}</a>
    </video>
  );
}
