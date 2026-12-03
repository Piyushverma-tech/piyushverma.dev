interface Props {
  id: string;
  auroraEnabled: boolean;
}

/** Visually hidden usage hint, read out when the canvas is focused. */
export function EarthBlazeInstructions({ id, auroraEnabled }: Props) {
  return (
    <span id={id} className="sr-only">
      Move your pointer or drag horizontally to guide the light. Use arrow keys when
      focused. Hold Space to reveal Europe.
      {auroraEnabled && " Hold the pointer or Enter, then release for an aurora."} Press
      Escape or Home to reset. Reduced motion uses still illumination.
    </span>
  );
}
