import type { Discipline } from "@/content/projects";

const key = "selected-work";
const listeners = new Set<() => void>();
let fallback: Discipline = "development";

export function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getView(): Discipline {
  try {
    const saved = sessionStorage.getItem(key);
    if (saved === "design" || saved === "development") return saved;
  } catch {
    // Private browsing can disable storage.
  }
  return fallback;
}

export function setView(view: Discipline) {
  fallback = view;
  try {
    sessionStorage.setItem(key, view);
  } catch {
    // In-memory selection still survives client-side navigation.
  }
  listeners.forEach((listener) => listener());
}
