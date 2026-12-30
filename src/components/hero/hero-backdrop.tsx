"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { HeroEarth } from "./earth/hero-earth";
import { backdropOpacity, fadeDistance } from "./scroll-fade";
import { useHomeInertia } from "./use-home-inertia";

const FADE_BOTTOM = "linear-gradient(to bottom, #000 62%, transparent 100%)";

export function HeroBackdrop() {
  const layer = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useHomeInertia();

  useLayoutEffect(() => {
    const backdrop = layer.current;
    const host = backdrop?.closest<HTMLElement>("[data-field-host]");
    const heading = document.getElementById("work-heading");
    if (!backdrop || !host || !heading) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const style = backdrop.style;
    let distance = 0;
    let frame = 0;
    let previous = -1;

    function paint() {
      frame = 0;
      const opacity = reduced.matches ? 1 : backdropOpacity(window.scrollY, distance);
      if (opacity === previous) return;
      style.opacity = String(opacity);
      if (previous < 0 || (opacity === 0) !== (previous === 0)) {
        style.visibility = opacity === 0 ? "hidden" : "";
        setVisible(opacity > 0);
      }
      previous = opacity;
    }

    function scroll() {
      if (!frame && !reduced.matches && (previous !== 0 || window.scrollY < distance))
        frame = requestAnimationFrame(paint);
    }

    const measure = () => {
      cancelAnimationFrame(frame);
      const box = host.getBoundingClientRect();
      const headingY = heading.getBoundingClientRect().top + window.scrollY;
      distance = fadeDistance(headingY, window.innerHeight, box.height);
      // Pin only after measuring the server-rendered scene, preserving its aspect ratio.
      style.position = reduced.matches ? "" : "fixed";
      style.top = reduced.matches ? "0px" : `${box.top + window.scrollY}px`;
      style.height = reduced.matches ? "" : `${box.height}px`;
      paint();
    };

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(host);
    resize.observe(heading);
    const header = document.querySelector("header");
    if (header) resize.observe(header);
    window.addEventListener("scroll", scroll, { passive: true });
    window.addEventListener("resize", measure);
    window.addEventListener("pageshow", measure);
    reduced.addEventListener("change", measure);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener("scroll", scroll);
      window.removeEventListener("resize", measure);
      window.removeEventListener("pageshow", measure);
      reduced.removeEventListener("change", measure);
    };
  }, []);

  return (
    <div
      ref={layer}
      className="pointer-events-none absolute inset-0 -z-10"
      style={{ maskImage: FADE_BOTTOM, WebkitMaskImage: FADE_BOTTOM }}
    >
      <HeroEarth visible={visible} />
    </div>
  );
}
