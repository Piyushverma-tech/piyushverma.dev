import "./earth-blaze-fallback.css";

export function EarthBlazeFallback({ mirror }: { mirror: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
      style={{ containerType: "size", transform: mirror ? "scaleX(-1)" : undefined }}
    >
      <div className="earth-blaze-sky">
        <div className="earth-blaze-sun" />
        <div className="earth-blaze-planet" />
      </div>
    </div>
  );
}
