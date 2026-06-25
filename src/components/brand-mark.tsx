// The My Frequency brand mark — half-filled gold disc, matching the prototype.
export function BrandMark({ size = 22 }: { size?: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: "inline-block",
        width: size,
        height: size,
        borderRadius: "50%",
        border: "1.5px solid var(--gold)",
        position: "relative",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          inset: 3,
          borderRadius: "50%",
          background: "var(--gold)",
          clipPath: "inset(0 50% 0 0)",
        }}
      />
    </span>
  );
}
