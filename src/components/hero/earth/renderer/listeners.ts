export interface Listeners {
  on<E extends Event>(
    target: EventTarget,
    type: string,
    handler: (event: E) => void,
  ): void;
  /** Remove every listener added through `on`. */
  clear(): void;
}

/** Tracks event listeners so one call removes them all on dispose. */
export function createListeners(): Listeners {
  const removers: Array<() => void> = [];
  return {
    on(target, type, handler) {
      const listener = handler as EventListener;
      target.addEventListener(type, listener);
      removers.push(() => target.removeEventListener(type, listener));
    },
    clear() {
      removers.splice(0).forEach((remove) => remove());
    },
  };
}
