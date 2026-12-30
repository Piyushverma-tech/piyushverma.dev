import { useEffect } from "react";
import type Lenis from "lenis";

/** Only Home owns a wheel handler. Touch, keyboard and route changes stay native. */
export function useHomeInertia() {
  useEffect(() => {
    const desktop = matchMedia(
      "(min-width: 768px) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    let instance: Lenis | undefined;
    let disposed = false;

    async function sync() {
      if (!desktop.matches) {
        instance?.destroy();
        instance = undefined;
        return;
      }

      try {
        const { default: Lenis } = await import("lenis");
        if (disposed || !desktop.matches || instance) return;
        instance = new Lenis({
          // Lenis 1.3.32 wakes on input and stops its own RAF when inertia settles.
          autoRaf: true,
          lerp: 0.065,
          wheelMultiplier: 0.9,
          smoothWheel: true,
          syncTouch: false,
          allowNestedScroll: true,
          stopInertiaOnNavigate: true,
          prevent: (node) => node.matches("dialog, [role=dialog], cal-modal"),
        });
      } catch {
        // Native scrolling still works if the lazy chunk is unavailable.
      }
    }

    void sync();
    desktop.addEventListener("change", sync);
    return () => {
      disposed = true;
      desktop.removeEventListener("change", sync);
      instance?.destroy();
    };
  }, []);
}
