import { useSyncExternalStore } from "react";

const COARSE = "(pointer: coarse)";
const NARROW = "(max-width: 767px)";

function subscribe(onChange: () => void) {
  const lists = [COARSE, NARROW].map((query) => window.matchMedia(query));
  lists.forEach((list) => list.addEventListener("change", onChange));
  return () => lists.forEach((list) => list.removeEventListener("change", onChange));
}

const getSnapshot = () =>
  window.matchMedia(COARSE).matches || window.matchMedia(NARROW).matches;

/** True on phones and touch-first devices. False on the server and during hydration. */
export function useLiteMode() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
